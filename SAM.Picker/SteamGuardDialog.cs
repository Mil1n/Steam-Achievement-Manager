using System;
using System.Drawing;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using QRCoder;
using SAM.Shared;
using static SAM.Shared.Preferences;
using static SAM.Shared.Ui;

namespace SAM.Picker
{
    internal sealed class SteamGuardDialog : Form
    {
        private readonly CancellationTokenSource _stop = new();
        private readonly PictureBox _code = new() { SizeMode = PictureBoxSizeMode.Zoom, BackColor = Color.White };
        private readonly Label _status;
        public LoginResult Result { get; private set; } = LoginResult.Cancelled;

        public SteamGuardDialog(string name, Func<IProgress<string>, CancellationToken, Task> connect)
        {
            Text = L("Steam Guard · Free games", "Steam Guard · Бесплатные игры");
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterParent;
            ShowInTaskbar = false;
            MinimizeBox = MaximizeBox = false;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            Font = Body;
            BackColor = Page;
            ForeColor = Ink;
            ClientSize = new Size(Px(544), Px(524));
            var title = new Label { Font = Heading, Text = name, UseMnemonic = false, AutoEllipsis = true,
                TextAlign = ContentAlignment.MiddleCenter };
            var instructions = new Label { TextAlign = ContentAlignment.MiddleCenter, ForeColor = Muted,
                Text = L("Scan with Steam Guard on your phone. Confirm the SAM sign-in for the same account as your desktop Steam client.",
                    "Отсканируйте код в Steam Guard на телефоне. Подтвердите вход в SAM для того же аккаунта, что и в клиенте Steam.") };
            _status = new Label { Text = L("Connecting to Steam…", "Подключение к Steam…"),
                TextAlign = ContentAlignment.MiddleCenter, ForeColor = Accent, Font = Strong };
            var note = new Label { TextAlign = ContentAlignment.MiddleCenter, ForeColor = Muted,
                Text = L("This requests a free license for the game above. Sign-in lasts until you disconnect or close SAM. Never share the QR code.",
                    "После входа SAM запросит бесплатную лицензию для этой игры. Сеанс действует до отключения или закрытия SAM. Не передавайте код другим.") };
            var cancel = new ActionButton(L("Cancel", "Отмена"), Close);
            Place(title, 24, 18, 496, 29);
            Place(instructions, 24, 51, 496, 56);
            Place(_code, 148, 116, 248, 248);
            Place(_status, 20, 369, 504, 27);
            Place(note, 20, 397, 504, 62);
            Place(cancel, 200, 470, 144, 36);
            Controls.AddRange(new Control[] { title, instructions, _code, _status, note, cancel });
            CancelButton = cancel;
            Shown += async (_, __) =>
            {
                var token = _stop.Token;
                var progress = new Progress<string>(value =>
                {
                    if (token.IsCancellationRequested || IsDisposed) return;
                    try
                    {
                        var image = Render(value);
                        _code.Image?.Dispose();
                        _code.Image = image;
                        _status.Text = L("Waiting for Steam Guard", "Ожидание подтверждения Steam Guard");
                    }
                    catch (Exception) { Fail(); }
                });
                try
                {
                    var login = connect(progress, token);
                    if (await Task.WhenAny(login, Task.Delay(TimeSpan.FromMinutes(2), token)) != login)
                    {
                        if (!token.IsCancellationRequested) Fail();
                        return;
                    }
                    await login;
                    if (!token.IsCancellationRequested)
                    {
                        Result = LoginResult.Connected;
                        DialogResult = DialogResult.OK;
                    }
                }
                catch (Exception) { if (!token.IsCancellationRequested) Fail(); }
            };
        }

        private void Fail()
        {
            Result = LoginResult.Failed;
            DialogResult = DialogResult.Abort;
        }

        internal static Bitmap Render(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
                uri.Host != "s.team" || !uri.IsDefaultPort || uri.UserInfo.Length != 0 ||
                !uri.AbsolutePath.StartsWith("/q/", StringComparison.Ordinal)) throw new ArgumentException();
            using var data = QRCodeGenerator.GenerateQrCode(url, QRCodeGenerator.ECCLevel.M);
            using var code = new QRCode(data);
            return code.GetGraphic(8);
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            _stop.Cancel();
            base.OnFormClosing(e);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing && !IsDisposed)
            {
                _stop.Cancel();
                _stop.Dispose();
                _code.Image?.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
