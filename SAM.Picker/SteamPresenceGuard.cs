using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Windows.Forms;
using static SAM.Shared.Preferences;

namespace SAM.Picker
{
    // Social presence only. Ask the installed Steam client to set the user's
    // own Friends & Chat status; there is no public Steamworks API setter or
    // trusted read-back here. Shell dispatch is not confirmation of success.
    // Never use credentials, modify presence packets, game IDs or statistics.
    internal static class SteamPresenceGuard
    {
        internal const string PreferenceName = "presence-invisible";
        internal const string InvisibleRequest = "steam://friends/status/invisible";

        internal static bool ConfirmBeforeLaunch(bool enabled, Func<string, bool> sendRequest, Func<bool, bool> confirm)
        {
            if (!enabled) return true;
            bool requested = false;
            try { requested = sendRequest(InvisibleRequest); }
            catch (Exception ex) when (ex is Win32Exception || ex is InvalidOperationException || ex is NotSupportedException)
            {
                // Steam may not be installed or its URL handler may be absent.
                // Manual confirmation is still possible, but never silently launch.
            }
            return confirm(requested);
        }

        internal static bool RequestThroughSteam(string target)
        {
            if (!string.Equals(target, InvisibleRequest, StringComparison.Ordinal))
                throw new ArgumentException("Only the fixed social presence request is supported.", nameof(target));
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true })?.Dispose();
            return true;
        }

        internal static bool ConfirmWithUser(IWin32Window owner, bool requested)
        {
            string note = requested
                ? L("SAM passed a presence request to the registered Steam URL handler. SAM cannot verify its result.",
                    "SAM передал запрос смены статуса обработчику ссылок Steam. Результат не проверен.")
                : L("The Steam request could not be dispatched. Open Friends & Chat in Steam yourself.",
                    "Не удалось отправить запрос Steam. Откройте «Друзья и чат» в Steam самостоятельно.");
            string question = L(
                "\n\nIn Steam Friends & Chat, select or verify the Invisible status next to your avatar. This affects how friends see your online presence; it does not hide game details on your profile or activity from Steam.\n\nIs your status Invisible? Continue only if you have checked it.",
                "\n\nВ «Друзья и чат» Steam выберите или проверьте статус «Невидимка» рядом с аватаром. Он скрывает онлайн-статус от друзей, но не скрывает историю игр в профиле или действия от Steam.\n\nВы проверили, что статус — «Невидимка»?");
            return MessageBox.Show(owner, note + question, L("Invisible · Steam status", "Невидимка · Статус Steam"),
                MessageBoxButtons.YesNo, MessageBoxIcon.Information, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
        }
    }
}
