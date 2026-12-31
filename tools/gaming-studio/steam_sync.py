"""Read-only Steam cache / documented Web API adapter. Never writes Steam files."""
from __future__ import annotations
import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import build_opener, ProxyHandler, HTTPRedirectHandler, Request

MAX_FILE = 16 * 1024 * 1024
MAX_ROWS = 10000
STEAM_BASE = 76561197960265728
NUMBER = re.compile(r"[0-9]{1,10}\Z")
TOKEN = re.compile(r'\s+|//[^\r\n]*|"(?:\\.|[^"\\])*"|[{}]|[^\s{}"]+')

class SyncError(Exception):
    pass

def number(value, maximum=2**32-1):
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value if 0 <= value <= maximum else None
    if isinstance(value, str) and NUMBER.fullmatch(value):
        n = int(value)
        return n if n <= maximum else None
    return None

def parse_vdf(text):
    """Text KeyValues cache only. Preserve unrecognised escape sequences."""
    stack, pending, position = [{}], None, 0
    for m in TOKEN.finditer(text):
        if m.start() != position:
            raise SyncError("Некорректный файл Steam.")
        position = m.end()
        raw = m.group()
        if raw.isspace() or raw.startswith("//"):
            continue
        if raw == "}":
            if pending is not None or len(stack) < 2:
                raise SyncError("Неполный файл Steam.")
            stack.pop()
        elif raw == "{":
            if pending is None or len(stack) >= 64:
                raise SyncError("Некорректная структура Steam.")
            item = {}
            stack[-1][pending] = item
            pending = None
            stack.append(item)
        else:
            if raw.startswith('"'):
                raw = re.sub(r'\\(["\\])', r'\1', raw[1:-1])
            if pending is None:
                pending = raw.casefold()
            else:
                stack[-1][pending] = raw
                pending = None
    if position != len(text) or len(stack) != 1 or pending is not None:
        raise SyncError("Файл Steam ещё не готов. Повтори позже.")
    return stack[0]

def read_vdf(path):
    try:
        with path.open("rb") as f:
            raw = f.read(MAX_FILE + 1)
        if len(raw) > MAX_FILE:
            raise SyncError("Кэш Steam слишком большой.")
        return parse_vdf(raw.decode("utf-8-sig"))
    except (OSError, UnicodeError):
        raise SyncError("Не удалось прочитать локальный кэш Steam.") from None

def child(item, *keys):
    for key in keys:
        item = item.get(key, {}) if isinstance(item, dict) else {}
    return item if isinstance(item, dict) else {}

def steam_root():
    if sys.platform == "win32":
        import winreg
        for hive, key, value in [(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath"),
                                  (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath"),
                                  (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Valve\Steam", "InstallPath")]:
            try:
                with winreg.OpenKey(hive, key) as handle:
                    path = Path(winreg.QueryValueEx(handle, value)[0])
                    if (path / "userdata").is_dir():
                        return path
            except OSError:
                continue
        for key in ("ProgramFiles(x86)", "ProgramFiles"):
            if os.environ.get(key):
                path = Path(os.environ[key]) / "Steam"
                if (path / "userdata").is_dir():
                    return path
    else:
        for path in (Path.home()/".steam/steam", Path.home()/".local/share/Steam",
                     Path.home()/".var/app/com.valvesoftware.Steam/.local/share/Steam"):
            if (path / "userdata").is_dir():
                return path
    return None

def accounts(root):
    if root is None:
        return []
    try:
        return sorted([p.name for p in (root/"userdata").iterdir()
                       if number(p.name) not in (None, 0) and str(int(p.name)) == p.name
                       and (p/"config/localconfig.vdf").is_file()], key=int)[:100]
    except OSError:
        return []

def title(value, appid):
    if isinstance(value, str):
        safe = ''.join(c for c in value if c >= ' ' and c != '\x7f').strip()[:180]
        if safe:
            return safe
    return "App " + str(appid)

def manifests(root):
    dirs = [root]
    try:
        folders = child(read_vdf(root/"steamapps/libraryfolders.vdf"), "libraryfolders")
        for value in folders.values():
            path = value.get("path") if isinstance(value, dict) else value
            if isinstance(path, str) and Path(path).is_absolute():
                dirs.append(Path(path))
    except SyncError:
        pass
    installed = {}
    for folder in dict.fromkeys(dirs[:64]):
        try:
            for path in (folder/"steamapps").glob("appmanifest_*.acf"):
                if len(installed) >= MAX_ROWS:
                    break
                match = re.fullmatch(r"appmanifest_([0-9]{1,10})\.acf", path.name)
                if not match:
                    continue
                try:
                    state = child(read_vdf(path), "appstate")
                    appid = number(state.get("appid"))
                    if appid and appid == int(match[1]):
                        installed[appid] = title(state.get("name"), appid)
                except SyncError:
                    continue
        except OSError:
            continue
    return installed

def local_snapshot(root, account):
    if account not in accounts(root):
        raise SyncError("Выбери свой локальный аккаунт Steam.")
    path = root/"userdata"/account/"config/localconfig.vdf"
    cache = read_vdf(path)
    steam = child(cache, "userlocalconfigstore", "software", "valve", "steam")
    if not isinstance(steam.get("apps"), dict):
        raise SyncError("Steam не записал список приложений для этого аккаунта.")
    installed = manifests(root)
    rows = []
    for app, value in steam["apps"].items():
        appid = number(app)
        if not appid or not isinstance(value, dict):
            continue
        minutes = number(value.get("playtime"), 2**31-1)
        recent = number(value.get("playtime2wks", value.get("playtime2weeks")), 20160)
        last = number(value.get("lastplayed"))
        if minutes is None and recent is None and not last and appid not in installed:
            continue
        rows.append({"id":appid,"name":installed.get(appid, title(value.get("name"), appid)),
                     "minutes":minutes,"recent":recent,"last":last or None,"installed":appid in installed})
        if len(rows) > MAX_ROWS:
            raise SyncError("Слишком много приложений Steam.")
    return {"source":"local","rows":rows,"at":int(time.time()),"cacheAt":int(path.stat().st_mtime)}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def official_request(method, key, account, **parameters):
    if not re.fullmatch(r"[a-fA-F0-9]{32}", key or ""):
        raise SyncError("Введи корректный ключ Steam Web API (32 символа).")
    if not isinstance(account, str) or number(account) in (None, 0):
        raise SyncError("Некорректный локальный аккаунт.")
    if method not in ("IPlayerService/GetOwnedGames", "ISteamUserStats/GetPlayerAchievements"):
        raise SyncError("Недопустимый метод.")
    url = "https://api.steampowered.com/" + method + "/v1/?" + urlencode(
        {"key":key, "steamid":STEAM_BASE+int(account), **parameters})
    try:
        with build_opener(ProxyHandler({}), NoRedirect()).open(Request(url, headers={"Accept":"application/json"}), timeout=12) as res:
            raw = res.read(MAX_FILE + 1)
        if len(raw) > MAX_FILE:
            raise ValueError()
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError()
        return data
    except Exception:
        # Never log or return the underlying URL, response body or key.
        raise SyncError("Steam Web API недоступен. Проверь ключ, сеть и настройки видимости игровых данных.") from None

def api_snapshot(root, account, key, request=official_request):
    if account not in accounts(root):
        raise SyncError("Выбери свой локальный аккаунт Steam.")
    response = request("IPlayerService/GetOwnedGames", key, account, include_appinfo=1, include_played_free_games=1).get("response")
    if not isinstance(response, dict) or not isinstance(response.get("games"), list):
        raise SyncError("Steam не вернул библиотеку. Возможно, игровые данные закрыты или аккаунт пуст.")
    games = response["games"]
    if len(games) > MAX_ROWS:
        raise SyncError("Слишком много приложений в ответе Steam.")
    installed = manifests(root)
    rows, seen = [], set()
    for game in games:
        if not isinstance(game, dict):
            raise SyncError("Некорректный ответ Steam.")
        appid = number(game.get("appid"))
        if not appid or appid in seen:
            raise SyncError("Некорректные AppID в ответе Steam.")
        seen.add(appid)
        rows.append({"id":appid,"name":title(game.get("name"),appid),
                     "minutes":number(game.get("playtime_forever"),2**31-1),
                     "recent":number(game.get("playtime_2weeks"),20160),
                     "last":number(game.get("rtime_last_played")) or None,"installed":appid in installed})
    return {"source":"api","rows":rows,"at":int(time.time()),"cacheAt":None}

def api_achievements(root, account, key, appid, request=official_request):
    if account not in accounts(root) or not number(appid):
        raise SyncError("Некорректная игра или аккаунт.")
    stats = request("ISteamUserStats/GetPlayerAchievements",key,account,appid=appid,l="russian").get("playerstats")
    if not isinstance(stats, dict) or stats.get("success") is not True:
        raise SyncError("Steam не предоставил достижения этой игры.")
    raw = stats.get("achievements")
    if not isinstance(raw, list) or len(raw)>MAX_ROWS:
        raise SyncError("Список достижений недоступен.")
    result = []
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("achieved") not in (0,1):
            raise SyncError("Некорректный список достижений.")
        result.append({"name":title(entry.get("name") or entry.get("apiname"),appid),
                       "earned":entry["achieved"]==1,"at":number(entry.get("unlocktime")) or None})
    return {"rows":result}
