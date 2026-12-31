"""Portable, loopback-only read-only Steam dashboard. No remote server."""
import argparse
import json
import secrets
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from steam_sync import accounts, api_achievements, api_snapshot, local_snapshot, steam_root, SyncError

ASSETS = {"steam.html":"text/html; charset=utf-8", "steam.css":"text/css; charset=utf-8",
          "steam.js":"text/javascript; charset=utf-8","icon.svg":"image/svg+xml"}
MAX_BODY = 1024

def make_server(root, assets, port=0):
    token = secrets.token_urlsafe(32)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def setup(self):
            super().setup()
            self.connection.settimeout(20)
        def allowed_host(self):
            return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"
        def send_data(self, code, payload, ctype):
            self.send_response(code)
            self.send_header("Content-Type",ctype)
            self.send_header("Content-Length",str(len(payload)))
            self.send_header("Cache-Control","no-store")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("X-Frame-Options","DENY")
            self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
            self.send_header("Cross-Origin-Resource-Policy","same-origin")
            self.end_headers()
            self.wfile.write(payload)
        def send_json(self, code, data):
            self.send_data(code,json.dumps(data,ensure_ascii=False).encode("utf-8"),"application/json; charset=utf-8")
        def route(self):
            prefix = "/" + token + "/"
            if not self.allowed_host() or not self.path.startswith(prefix):
                return None
            return self.path[len(prefix):]
        def do_GET(self):
            route = self.route()
            if route in ASSETS:
                self.send_data(200,(assets/route).read_bytes(),ASSETS[route])
            else:
                self.send_json(404,{"error":"Недоступно."})
        def do_POST(self):
            route = self.route()
            origin = f"http://127.0.0.1:{self.server.server_port}"
            if route not in ("accounts","local","api","achievements","stop") or self.headers.get("Origin") != origin or self.headers.get("Content-Type") != "application/json":
                self.send_json(403,{"error":"Недоступно."})
                return
            try:
                size = int(self.headers.get("Content-Length","0"))
                if not 1<=size<=MAX_BODY or self.headers.get("Transfer-Encoding"):
                    raise ValueError()
                body = json.loads(self.rfile.read(size))
                if not isinstance(body,dict):
                    raise ValueError()
                account = body.get("account")
                key = body.get("key")
                if route == "accounts":
                    data = {"accounts":accounts(root), "found":root is not None}
                elif route=="local":
                    data = local_snapshot(root,account)
                elif route=="api":
                    if not isinstance(key,str):
                        raise ValueError()
                    data = api_snapshot(root,account,key)
                elif route=="achievements":
                    if not isinstance(key,str):
                        raise ValueError()
                    data = api_achievements(root,account,key,body.get("appid"))
                else:
                    data = {"stopped":True}
                self.send_json(200,data)
                if route == "stop":
                    threading.Thread(target=self.server.shutdown, daemon=True).start()
            except SyncError as e:
                self.send_json(400,{"error":str(e)})
            except (ValueError,TypeError):
                self.send_json(400,{"error":"Некорректный запрос."})
            except Exception:
                self.send_json(500,{"error":"Не удалось получить данные. Повтори позже."})
    server = ThreadingHTTPServer(("127.0.0.1",port),Handler)
    return server, f"http://127.0.0.1:{server.server_port}/{token}/steam.html"

def main():
    parser = argparse.ArgumentParser(description="SAM Gaming Studio read-only local dashboard")
    parser.add_argument("--steam-root",type=Path,help="Custom Steam installation (optional)")
    parser.add_argument("--no-browser",action="store_true",help="Print local URL, do not open a browser")
    args = parser.parse_args()
    assets = Path(sys.executable).parent if getattr(sys,"frozen",False) else Path(__file__).resolve().parent
    server, url = make_server(args.steam_root or steam_root(), assets)
    print("SAM Gaming Studio · keep this window open while using the dashboard.",flush=True)
    print(url,flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__=="__main__":
    main()
