using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using static SAM.Shared.Preferences;

namespace SAM.Picker
{
    partial class GamePicker
    {
        private readonly IOfferSource _store;
        private readonly Dictionary<uint, GameInfo> _offers = new();
        private readonly HashSet<uint> _tracked = new();
        private readonly HashSet<uint> _claimed = new();
        private bool InStore => _view == LibraryView.Free;
        private bool _fetching, _checking, _storeError, _hideOwned;
        private string _notice;
        private DateTime _nextRefresh;
        private string _otherQuery = "";

        private void FilterOffers(string query, bool reset)
        {
            bool add = StoreOffers.TryAppId(query, out uint id);
            _visible = _offers.Values.Where(g => add ? g.Id == id :
                (!_hideOwned || g.Access != LibraryAccess.Owned) && g.Matches(query))
                .OrderByDescending(g => g.Favorite).ThenByDescending(g => g.Offer)
                .ThenBy(g => g.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
            _grid.EmptyText = add ? L("Add to library to check the free license.", "Нажмите «В библиотеку» для проверки бесплатной лицензии.") :
                _fetching ? L("Checking Steam Store…", "Загрузка предложений Steam…") :
                _storeError && _offers.Count == 0 ? L("Store unavailable. Try a Steam link or refresh with F5.",
                    "Магазин недоступен. Вставьте ссылку Steam или нажмите F5.") :
                L("No matches. Paste a Steam store link or AppID.", "Нет совпадений. Введите ссылку Steam или AppID.");
            _grid.ShowGames(_visible, reset);
            OfferButton();
            _count.Text = L($"Offers  ·  {_visible.Count}", $"Предложений  ·  {_visible.Count}");
            _status.Text = _notice ?? (_fetching ? L("Updating offers…", "Обновление предложений…") :
                _storeError ? L("Some offers unavailable · F5 to refresh", "Часть данных недоступна · F5 для обновления") :
                L("Click to add a free game   ·   ★  Pin", "Нажмите на игру, чтобы получить её   ·   ★  Закрепить"));
        }

        private void OfferButton()
        {
            var current = _grid.Current < 0 ? null : _visible[_grid.Current];
            bool manual = StoreOffers.TryAppId(_search.Input.Text, out _);
            bool ready = current == null ? manual : current.Access == LibraryAccess.Missing;
            _open.Text = _checking ? L("Checking…", "Проверка…") :
                current != null && !ready ? current.AccessLabel : L("+ Add to library", "+ В библиотеку");
            _open.Enabled = ready && !_checking;
        }

        private void Track(GameInfo game, bool track)
        {
            game.Favorite = track;
            if (track) _tracked.Add(game.Id);
            else _tracked.Remove(game.Id);
            Remember("offers", string.Join(",", _tracked.OrderBy(id => id)));
        }

        private async void LoadOffers()
        {
            if (_fetching || _checking) return;
            _fetching = true;
            _storeError = false;
            _notice = null;
            _offers.Clear();
            Filter(true);
            var token = _stop.Token;
            var pinned = _tracked.ToArray();
            try
            {
                await Task.WhenAll(Search(true), Search(false));
                foreach (uint id in pinned)
                {
                    token.ThrowIfCancellationRequested();
                    if (_offers.ContainsKey(id) || !_tracked.Contains(id)) continue;
                    try
                    {
                        var game = await _store.Lookup(id, token);
                        token.ThrowIfCancellationRequested();
                        if (game != null) Add(game);
                        else if (_tracked.Remove(id)) Remember("offers", string.Join(",", _tracked));
                    }
                    catch (Exception)
                    {
                        token.ThrowIfCancellationRequested();
                        _storeError = true;
                        break; // Keep pins on connection failure and avoid repeating a timeout per game.
                    }
                }
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested) { }
            finally
            {
                _fetching = false;
                _nextRefresh = DateTime.UtcNow.AddMinutes(_storeError ? 1 : 10);
                if (!token.IsCancellationRequested && InStore) Filter(false);
            }

            async Task Search(bool specials)
            {
                try
                {
                    var games = await _store.Search(specials, token);
                    token.ThrowIfCancellationRequested();
                    foreach (var game in games)
                        if (!_offers.TryGetValue(game.Id, out var current) || game.Offer > current.Offer) Add(game);
                    if (InStore) Filter(false);
                }
                catch (Exception) { token.ThrowIfCancellationRequested(); _storeError = true; }
            }

            void Add(GameInfo game)
            {
                game.Favorite = _tracked.Contains(game.Id);
                game.Access = AccessFor(game.Id);
                _offers[game.Id] = game;
            }
        }
    }
}
