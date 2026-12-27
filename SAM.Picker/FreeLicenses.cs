using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using SteamKit2;
using SteamKit2.Authentication;

namespace SAM.Picker
{
    internal enum LoginResult { Cancelled, Connected, WrongAccount, Failed }
    internal enum GrantResult { Granted, CheckLibrary, Denied, WrongAccount, Unconfirmed }

    internal interface IFreeLicenses
    {
        ulong User { get; }
        LoginResult SignIn(IWin32Window parent, ulong expectedUser, string gameName);
        Task<GrantResult> Request(uint appId, ulong expectedUser, CancellationToken token);
        void Disconnect();
    }

    // The local Steamworks interface can read subscriptions but cannot request a new one.
    // Keep a separate, non-persistent client for user-initiated free grants only.
    internal sealed class FreeLicenses : IFreeLicenses
    {
        private SteamClient _client;

        public ulong User
        {
            get
            {
                if (_client == null) return 0;
                // SteamKit completes jobs on the network thread. Drain notifications while signed in.
                while (_client.GetCallback(true) is { } message)
                {
                    if (message is SteamClient.DisconnectedCallback or SteamUser.LoggedOffCallback)
                    {
                        Disconnect();
                        return 0;
                    }
                }
                if (_client.IsConnected) return _client.SteamID?.ConvertToUInt64() ?? 0;
                Disconnect();
                return 0;
            }
        }

        public LoginResult SignIn(IWin32Window parent, ulong expectedUser, string gameName)
        {
            if (expectedUser == 0) return LoginResult.WrongAccount;
            if (User == expectedUser) return LoginResult.Connected;
            Disconnect();
            var client = new SteamClient();
            try
            {
                using var dialog = new SteamGuardDialog(gameName, (qr, cancel) => Connect(client, qr, cancel));
                if (dialog.ShowDialog(parent) != DialogResult.OK) return dialog.Result;
                if (client.SteamID?.ConvertToUInt64() != expectedUser) return LoginResult.WrongAccount;
                _client = client;
                return LoginResult.Connected;
            }
            finally
            {
                if (_client != client) client.Disconnect();
            }
        }

        private static async Task Connect(SteamClient client, IProgress<string> qr, CancellationToken token)
        {
            client.Connect();
            await Next<SteamClient.ConnectedCallback>(client, token);
            var auth = await client.Authentication.BeginAuthSessionViaQRAsync(new AuthSessionDetails
            {
                DeviceFriendlyName = "SAM · Free games",
                IsPersistentSession = false
            });
            token.ThrowIfCancellationRequested();
            auth.ChallengeURLChanged = () => qr.Report(auth.ChallengeURL);
            qr.Report(auth.ChallengeURL);
            var result = await auth.PollingWaitForResultAsync(token);
            token.ThrowIfCancellationRequested();
            // A distinct LoginID keeps this session separate from the desktop client.
            client.GetHandler<SteamUser>().LogOn(new SteamUser.LogOnDetails
            {
                Username = result.AccountName, AccessToken = result.RefreshToken,
                LoginID = BitConverter.ToUInt32(Guid.NewGuid().ToByteArray(), 0),
                ShouldRememberPassword = false
            });
            var login = await Next<SteamUser.LoggedOnCallback>(client, token);
            if (login.Result != EResult.OK) throw new InvalidOperationException();
        }

        private static async Task<T> Next<T>(SteamClient client, CancellationToken token) where T : class
        {
            while (true)
            {
                token.ThrowIfCancellationRequested();
                while (client.GetCallback(true) is { } message)
                {
                    if (message is T found) return found;
                    if (message is SteamClient.DisconnectedCallback or SteamUser.LoggedOffCallback)
                        throw new IOException();
                }
                await Task.Delay(75, token);
            }
        }

        public async Task<GrantResult> Request(uint appId, ulong expectedUser, CancellationToken token)
        {
            if (appId == 0 || expectedUser == 0 || User != expectedUser) return GrantResult.WrongAccount;
            token.ThrowIfCancellationRequested();
            var client = _client;
            // RequestFreeLicense has no payment, cart, installation or game-launch path.
            var job = client.GetHandler<SteamApps>().RequestFreeLicense(appId).ToTask();
            if (await Task.WhenAny(job, Task.Delay(TimeSpan.FromSeconds(25), token)) != job)
            {
                token.ThrowIfCancellationRequested();
                return GrantResult.Unconfirmed;
            }
            SteamApps.FreeLicenseCallback reply;
            try { reply = await job; }
            catch (OperationCanceledException) when (!token.IsCancellationRequested)
            {
                return GrantResult.Unconfirmed;
            }
            token.ThrowIfCancellationRequested();
            if (_client != client || User != expectedUser) return GrantResult.WrongAccount;
            if (reply.Result != EResult.OK) return GrantResult.Denied;
            if (reply.GrantedApps?.Contains(appId) == true) return GrantResult.Granted;
            // A package-only reply needs a new check against the desktop client's subscriptions.
            return reply.GrantedPackages?.Count > 0 ? GrantResult.CheckLibrary : GrantResult.Denied;
        }

        public void Disconnect()
        {
            var client = _client;
            _client = null;
            client?.Disconnect();
        }
    }
}
