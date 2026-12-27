using System;
using System.Collections.Generic;
using System.Linq;
using static SAM.Shared.Preferences;

namespace SAM.Picker
{
    partial class GamePicker
    {
        private readonly IFreeLicenses _licenses;
        private readonly Dictionary<uint, (GameInfo Offer, DateTime Until)> _syncing = new();
        private DateTime _nextOwnershipCheck;
        private ulong _storeUser;
        private uint _requestId;
        private bool _signedIn;

        private void DisconnectLicenses()
        {
            _licenses.Disconnect();
            _notice = L("QR session ended", "Сеанс SAM завершён");
            RefreshAccess();
            Filter(false);
        }

        private LibraryAccess AccessFor(uint id)
        {
            if (_storeUser == 0 || _owner != _storeUser) return LibraryAccess.Unknown;
            if (_library.Owns(id)) return LibraryAccess.Owned;
            if (_requestId == id) return LibraryAccess.Requesting;
            return _syncing.ContainsKey(id) ? LibraryAccess.Syncing : LibraryAccess.Missing;
        }

        private void PollLicenses()
        {
            if ((!InStore && !_signedIn && _syncing.Count == 0) || DateTime.UtcNow < _nextOwnershipCheck) return;
            _nextOwnershipCheck = DateTime.UtcNow.AddSeconds(2);
            if (RefreshAccess()) Filter(false);
        }

        private bool RefreshAccess()
        {
            bool changed = false;
            ulong desktop = _library.User;
            if (_storeUser != desktop)
            {
                if (_storeUser != 0)
                {
                    _licenses.Disconnect();
                    _syncing.Clear();
                    _notice = L("Steam account changed · Refresh with F5", "Аккаунт Steam сменился · Нажмите F5");
                }
                _storeUser = desktop;
                changed = true;
            }
            bool connected = desktop != 0 && _licenses.User == desktop;
            if (_signedIn != connected)
            {
                _signedIn = connected;
                LayoutPicker();
                changed = true;
            }
            foreach (var pair in _syncing.ToArray())
            {
                uint id = pair.Key;
                if (AccessFor(id) == LibraryAccess.Owned)
                {
                    _claimed.Add(id);
                    if (!_games.ContainsKey(id))
                    {
                        var game = new GameInfo(id, "normal") { Favorite = _favoritesIds.Contains(id) };
                        _library.ReadDetails(game);
                        if (game.Name == "App " + game.AppId) game.Name = pair.Value.Offer.Name;
                        _games[id] = game;
                    }
                    _notice = L("In library", "В библиотеке") + " · " + pair.Value.Offer.Name;
                }
                else if (DateTime.UtcNow < pair.Value.Until) continue;
                else _notice = L("License unconfirmed · Refresh with F5", "Лицензия не подтверждена · Нажмите F5");
                _syncing.Remove(id);
                changed = true;
            }
            foreach (var game in _offers.Values)
            {
                var access = AccessFor(game.Id);
                if (game.Access == access) continue;
                game.Access = access;
                changed = true;
            }
            return changed;
        }

        private async void Claim(uint id, bool manual)
        {
            if (!InStore || _checking || id == 0) return;
            var token = _stop.Token;
            var user = _library.User;
            bool SameUser() => user != 0 && user == _owner && user == _library.User;
            string wrongAccount = L("Check the Steam account · Refresh with F5", "Проверьте аккаунт Steam · Нажмите F5");
            _checking = true;
            _notice = L("Checking free license…", "Проверка бесплатной лицензии…");
            try
            {
                RefreshAccess();
                if (!SameUser()) { _notice = wrongAccount; return; }
                if (!_offers.TryGetValue(id, out var game))
                {
                    if (!manual) return;
                    Filter(false);
                    game = await _store.Lookup(id, token);
                    token.ThrowIfCancellationRequested();
                    if (!InStore || !StoreOffers.TryAppId(_search.Input.Text, out uint current) || current != id)
                    {
                        _notice = null;
                        return;
                    }
                    if (game == null || game.Id != id || game.Offer == OfferKind.None || game.Type != "normal")
                    {
                        _notice = L("No free offer confirmed for this AppID", "Бесплатное предложение не найдено");
                        return;
                    }
                    _offers[id] = game;
                    Track(game, true);
                }
                if (!SameUser()) { _notice = wrongAccount; return; }
                var access = AccessFor(id);
                if (access != LibraryAccess.Missing)
                {
                    _notice = access == LibraryAccess.Owned ?
                        L("Already in library", "Уже в библиотеке") : L("Waiting for Steam", "Ожидание Steam");
                    return;
                }
                _requestId = id;
                game.Access = LibraryAccess.Requesting;
                Filter(false);
                var login = _licenses.User == user ? LoginResult.Connected : _licenses.SignIn(this, user, game.Name);
                token.ThrowIfCancellationRequested();
                if (login != LoginResult.Connected)
                {
                    _notice = login switch
                    {
                        LoginResult.Cancelled => L("Cancelled", "Добавление отменено"),
                        LoginResult.WrongAccount => L("Use the same Steam account", "Войдите в тот же аккаунт Steam"),
                        _ => L("Steam Guard sign-in failed", "Не удалось войти через Steam Guard")
                    };
                    return;
                }
                // The modal sign-in may have taken minutes. Check both accounts again before submitting.
                if (!SameUser() || _licenses.User != user)
                {
                    _licenses.Disconnect();
                    _notice = wrongAccount;
                    return;
                }
                if (_library.Owns(id)) { _notice = L("Already in library", "Уже в библиотеке"); return; }
                _notice = L("Requesting a free license…", "Запрос бесплатной лицензии…");
                Filter(false);
                var result = await _licenses.Request(id, user, token);
                token.ThrowIfCancellationRequested();
                if (!SameUser() || result == GrantResult.WrongAccount)
                {
                    _licenses.Disconnect();
                    _notice = wrongAccount;
                    return;
                }
                if (result == GrantResult.Denied)
                {
                    _notice = L("Steam declined the free license", "Steam не выдал бесплатную лицензию");
                    return;
                }
                // Never infer ownership from a package grant or retry after an ambiguous reply.
                _syncing[id] = (game, DateTime.UtcNow.AddSeconds(45));
                _notice = result == GrantResult.Unconfirmed ?
                    L("No reply · Checking library…", "Нет ответа · Проверка библиотеки…") :
                    L("Syncing with Steam…", "Синхронизация со Steam…");
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested) { }
            catch (Exception)
            {
                _notice = L("Steam unavailable · Refresh with F5", "Steam недоступен · Нажмите F5");
            }
            finally
            {
                _checking = false;
                _requestId = 0;
                if (!token.IsCancellationRequested)
                {
                    RefreshAccess();
                    Filter(false);
                }
            }
        }
    }
}
