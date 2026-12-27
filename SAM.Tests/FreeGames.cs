extern alias Picker;

using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Picker::SAM.Picker;
using Picker::SAM.Shared;

namespace SAM.Tests
{
    internal static partial class Program
    {
        private static void FreeSession()
        {
            using var sample = SteamGuardDialog.Render("https://s.team/q/1/1234");
            Check(sample.Width == sample.Height && sample.Width > 100);
            foreach (string url in new[] { "https://s.team.invalid/q/1/1", "http://s.team/q/1/1",
                "https://s.team:123/q/1/1", "https://s.team/store", "https://other@s.team/q/1/1" })
                Throws<ArgumentException>(() => SteamGuardDialog.Render(url));
            // Exercise the real .NET Framework dependency set without opening a network connection.
            var client = new SteamKit2.SteamClient();
            Check(!client.IsConnected && client.Authentication != null &&
                client.GetHandler<SteamKit2.SteamApps>() != null && client.GetHandler<SteamKit2.SteamUser>() != null);
            client.Disconnect();
            var service = new FreeLicenses();
            Check(service.User == 0 && service.SignIn(null, 0, "Test") == LoginResult.WrongAccount);
            Check(service.Request(42, 17, CancellationToken.None).GetAwaiter().GetResult() == GrantResult.WrongAccount);
            service.Disconnect();
        }

        private static void GuardWindow()
        {
            Preferences.Russian = false;
            CancellationToken stop = default;
            using var dialog = new SteamGuardDialog("Example", (qr, token) =>
            {
                stop = token;
                qr.Report("https://s.team/q/1/1234");
                return Task.Delay(Timeout.Infinite, token);
            });
            dialog.Show();
            PumpUntil(() => dialog.Controls.OfType<PictureBox>().Single().Image != null);
            Button(dialog, "Cancel").PerformClick();
            PumpUntil(() => !dialog.Visible);
            Check(stop.IsCancellationRequested && dialog.Result == LoginResult.Cancelled);

            using var success = new SteamGuardDialog("Example", (_, __) => Task.CompletedTask);
            Check(success.ShowDialog() == DialogResult.OK && success.Result == LoginResult.Connected);
            using var failure = new SteamGuardDialog("Example", (_, __) => Task.FromException(new InvalidOperationException()));
            Check(failure.ShowDialog() == DialogResult.Abort && failure.Result == LoginResult.Failed);
        }

        private sealed class LicenseStub : IFreeLicenses
        {
            public ulong User { get; set; }
            public int Logins;
            public LoginResult Login = LoginResult.Connected;
            public Action OnLogin;
            public List<uint> Calls { get; } = new();
            public TaskCompletionSource<GrantResult> Pending;

            public LoginResult SignIn(IWin32Window parent, ulong expectedUser, string gameName)
            {
                Logins++;
                if (Login == LoginResult.Connected) User = expectedUser;
                OnLogin?.Invoke();
                return Login;
            }

            public Task<GrantResult> Request(uint id, ulong expectedUser, CancellationToken token)
            {
                Calls.Add(id);
                return Pending?.Task ?? Task.FromResult(GrantResult.Denied);
            }

            public void Disconnect() => User = 0;
        }

        private static GamePicker ShowFree(Library library, StoreStub store, LicenseStub service)
        {
            Preferences.Russian = false;
            Preferences.Write("offers", "");
            var form = new GamePicker(library, store, service);
            form.Show();
            PumpUntil(() => Button(form, "Refresh").Enabled);
            Button(form, "Free games").PerformClick();
            return form;
        }

        private static void FreeWindow()
        {
            var library = new Library { Missing = { 120 } };
            var service = new LicenseStub { Pending = new() };
            using var form = ShowFree(library, new StoreStub(), service);
            var grid = form.Controls.OfType<GameGrid>().Single();
            Check(grid.AccessibleName == "Winter · In library" && !Button(form, "In library").Enabled);
            Key(grid, Keys.Enter);
            Check(service.Logins == 0 && service.Calls.Count == 0);
            Key(grid, Keys.Right);
            Check(grid.AccessibleName == "Autumn · Not in library" && Button(form, "+ Add to library").Enabled);
            Button(form, "Hide owned").PerformClick();
            Check(grid.Current == 0 && grid.AccessibleName.StartsWith("Autumn"));
            Key(grid, Keys.Enter);
            Key(grid, Keys.Enter);
            Check(service.Logins == 1 && service.Calls.SequenceEqual(new uint[] { 120 }));
            Check(grid.AccessibleName == "Autumn · Adding…" && !Button(form, "Checking").Enabled);
            service.Pending.SetResult(GrantResult.CheckLibrary);
            PumpUntil(() => grid.AccessibleName == "Autumn · Syncing…");
            Key(grid, Keys.Enter);
            Check(service.Calls.Count == 1 && !Button(form, "Syncing").Enabled);
            library.Missing.Clear();
            Button(form, "Refresh").PerformClick();
            Check(grid.Current == -1);
            Button(form, "Hide owned").PerformClick();
            Key(grid, Keys.Right);
            Check(grid.AccessibleName == "Autumn · In library");
            Button(form, "End QR session").PerformClick();
            Check(service.User == 0 && !Button(form, "End QR session").Visible);
            Button(form, "All games").PerformClick();
            form.Controls.OfType<SearchBox>().Single().Input.Text = "120";
            Check(grid.AccessibleName == "Voyage 120");
            form.Close();
        }

        private static void FreeFailures()
        {
            var library = new Library { Missing = { 110, 120 } };
            var service = new LicenseStub { Login = LoginResult.Cancelled };
            using var form = ShowFree(library, new StoreStub(), service);
            var grid = form.Controls.OfType<GameGrid>().Single();
            Key(grid, Keys.Enter);
            service.Login = LoginResult.WrongAccount;
            Key(grid, Keys.Enter);
            Check(service.Logins == 2 && service.Calls.Count == 0);
            service.Login = LoginResult.Connected;
            service.OnLogin = () => service.User = 99;
            Key(grid, Keys.Enter);
            Check(service.Calls.Count == 0 && service.User == 0);
            service.OnLogin = () => library.User++;
            Key(grid, Keys.Enter);
            Check(service.Calls.Count == 0 && service.User == 0 && grid.AccessibleName.EndsWith("Status unavailable"));
            service.OnLogin = null;
            Button(form, "Refresh").PerformClick();
            PumpUntil(() => grid.AccessibleName.EndsWith("Not in library"));
            Button(form, "+ Add to library").PerformClick();
            Check(form.Controls.OfType<Label>().Any(l => l.Text.Contains("declined")));
            Key(grid, Keys.Right);
            Key(grid, Keys.Enter);
            Check(service.Logins == 5 && service.Calls.SequenceEqual(new uint[] { 110, 120 }));
            Check(grid.AccessibleName == "Autumn · Not in library");
            form.Close();
            Check(service.User == 0);
        }

        private static void FreeLookup()
        {
            var library = new Library { Missing = { 321 } };
            var store = new StoreStub { Expired = true };
            var service = new LicenseStub { Pending = new() };
            using var form = ShowFree(library, store, service);
            var query = form.Controls.OfType<SearchBox>().Single().Input;
            var grid = form.Controls.OfType<GameGrid>().Single();
            query.Text = "321";
            Button(form, "+ Add to library").PerformClick();
            Check(service.Logins == 0 && grid.Current == -1);
            store.Expired = false;
            store.Delayed = new();
            Button(form, "+ Add to library").PerformClick();
            query.Text = "120";
            store.Delayed.SetResult(new GameInfo(321, "normal") { Offer = OfferKind.Free });
            PumpUntil(() => Button(form, "Refresh").Enabled);
            Check(service.Logins == 0);
            store.Delayed = null;
            query.Text = "https://store.steampowered.com/app/321/Game/";
            Button(form, "+ Add to library").PerformClick();
            Check(service.Calls.Single() == 321 && grid.AccessibleName == "Summer · Adding…");
            library.Missing.Clear();
            service.Pending.SetResult(GrantResult.Granted);
            PumpUntil(() => grid.AccessibleName == "Summer · In library");
            Check(Preferences.Read("offers") == "321");
            form.Close();
            Preferences.Write("offers", "");
        }
    }
}
