<h1 align="center">
  <img src="docs/images/sam.svg" width="100%" alt="Steam Achievement Manager">
</h1>

<p align="center">
  <strong>Manage Steam achievements, track trading cards and discover free games on Windows.</strong>
</p>

<p align="center">
  <a href="README.ru.md"><strong>По-русски</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/Mil1n/Steam-Achievement-Manager/releases/download/10.0.0/SteamAchievementManager-10.0.0.zip"><strong>↓ Download 10.0.0 · Windows ZIP</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/Mil1n/Steam-Achievement-Manager/releases/tag/10.0.0">Release and SHA-256</a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#steam-trading-cards">Cards</a> &nbsp;·&nbsp;
  <a href="#free-games-and-giveaways">Giveaways</a> &nbsp;·&nbsp;
  <a href="#library-wide-unlocks">All games</a> &nbsp;·&nbsp;
  <a href="#build">Build</a> &nbsp;·&nbsp;
  <a href="#help">Help</a>
</p>

<p align="center">
  <samp>Windows x86 &nbsp; / &nbsp; .NET Framework 4.8 &nbsp; / &nbsp; English + Русский &nbsp; / &nbsp; zlib</samp>
</p>

> [!TIP]
> **New in [SAM 10.0.0](docs/changes/10.0.0.md)** · Open [Free games](#free-games-and-giveaways), choose **Hide owned** and select a game. Confirm your first request with Steam Guard on your phone. Further requests take one click in SAM.

| Library · Dark theme | Achievements · Light theme |
| :--- | :--- |
| [![Eight game cards with installed badges and favorite stars](docs/images/library-en.png)](docs/images/library-en.png) | [![Blue Horizon with two of four achievements unlocked and one pending unlock](docs/images/editor-en.png)](docs/images/editor-en.png) |

<p align="center"><em>SAM 10.0.0 · All screenshots use fictional games and sample data. Select an image to enlarge it.</em></p>

### Features

| Task | Where to go | What to expect |
| --- | --- | --- |
| Get Steam trading cards | **Cards → Trading cards** | Check the game badge, choose a mode and track inventory changes. |
| Unlock achievements in a game | **Achievements → Unlock all** | The button shows the number of eligible changes. Filtering limits the action to visible rows. |
| Claim a free game | **Free games → + Add to library** | Choose **Hide owned**, click a game or paste a Steam link. |
| Process your library | **Unlock across all games (Warning)** | Review the list of games first. SAM starts sending changes to Steam after confirmation. |

> [!IMPORTANT]
> Review [account protection and privacy](SECURITY.md) before use. This is not an official Steam application.

## SAM Gaming Studio

A separate **local gaming journal** for personal library tracking, real achievement checklists, game goals, playtime charts, calendars, progress snapshots, JSON backups and PNG player cards. It also imports the existing diary CSV format.

[Download the standalone Gaming Studio ZIP](https://github.com/Mil1n/Steam-Achievement-Manager/releases/tag/gaming-studio-v1.0.0) · [Documentation](tools/gaming-studio/README.md)

Open `index.html` (or `start_studio.bat` on Windows). No Steam client, login, account writes, network requests or .NET installation are needed. All information is entered by the user; the companion does not modify Steam. The main Windows SAM release is unchanged.

<p align="center"><img src="docs/images/sam-dashboard.webp" width="100%" alt="Gaming Studio dashboard with fictional demo games" /></p>
<p align="center"><img src="docs/images/sam-diary.webp" width="49%" alt="Gaming diary and calendar" /> <img src="docs/images/sam-card.webp" width="49%" alt="Local PNG player card" /></p>

## Quick start

1. **Install or upgrade SAM.** Download the [Windows ZIP](https://github.com/Mil1n/Steam-Achievement-Manager/releases/download/10.0.0/SteamAchievementManager-10.0.0.zip) or [build the solution](#build). Version 10 includes new DLLs. Extract the entire package into a new folder outside the Steam installation and run SAM from there.
2. **Check the account.** Start the Steam desktop client and sign in. Launch **`SAM.Picker.exe`**. SAM reads your library through the desktop client. To request a free license, you also need Steam Guard on your phone.
3. **Choose a game.** Search by title, click a card, or type the numeric AppID and press **Enter**. In a Steam store URL such as `/app/440/`, the AppID is `440`.
4. **Explore.** Star a game to keep it in Favorites. Use the theme and language buttons in the library before opening a game. Steam supplies the language of achievement descriptions.

> [!WARNING]
> Changes affect the signed-in Steam account. Some edits are irreversible and some games prohibit external changes. Check the rules for your game. **Reset stats** on the **Statistics** tab is a separate operation that can reset all statistics and optionally all achievements.

## How edits work

**1 · Stage** &nbsp; Select an achievement or choose **Unlock all** at the top right. A search or filter changes the button to **Unlock visible**. The count excludes protected and already selected rows. Use **More** to lock visible achievements or invert the selection. The progress bar shows the last state read from Steam.

**2 · Review** &nbsp; Search by name, description or internal ID. Filters preserve your draft. Select **Edited** to see staged achievements or **Review changes** to see all edits across both tabs, including hidden rows.

**3 · Verify** &nbsp; Choose **Apply to Steam** to send the draft. SAM waits for Steam to respond, then reads the changed values back and compares them with the draft.

<details>
<summary><strong>Example · One achievement and one statistic</strong></summary>

In the screenshots, two of four achievements are already unlocked. Selecting **Open water** [stages an unlock](docs/images/editor-en.png). Changing **Voyages** from 5 to 6 on the Statistics tab adds a second entry. Both appear in the same review, even if a search hides the achievement.

<p align="center"><img src="docs/images/review-en.png" width="660" alt="Review showing the pending Open water unlock and the Voyages change from 5 to 6"></p>

**Discard** clears the local draft. It cannot reverse a change Steam already accepted.

</details>

<details>
<summary><strong>Statistic limits and protected values</strong></summary>

Enable editing on the **Statistics** tab and edit the **Value** column. Use your Windows decimal separator. The editor checks the game's declared range, maximum change and increase-only rules. Protected and trusted-server values stay read-only. Steam may apply additional restrictions.

</details>

## Steam Trading Cards

| Library · Card support | Game · Session and inventory |
| :--- | :--- |
| [![Cards tab with games that support Steam Trading Cards](docs/images/cards-en.png)](docs/images/cards-en.png) | [![Two launch options, session duration and inventory check](docs/images/session-en.png)](docs/images/session-en.png) |

1. Open **Cards**. SAM lists games with known card support first. Select **With cards** to hide games with missing support data.
2. Select a game and open **Badge** to check your remaining drops. A game can support cards even after you have used all your drops.
3. Select **Check inventory** to record the initial number of regular and foil cards for this window. Optionally enable automatic checks every three minutes.
4. Select **Play** to start the game through Steam. If the game is missing from your computer, **Launch in Steam** may prompt you to install it.

### Timed background session

Choose 30 minutes or 1, 2 or 4 hours. Acknowledge the risk and press **Start session**. SAM keeps the selected game active in Steam without launching the game itself. Press **Stop** or close the window to end the session. It also ends when time runs out, the account changes or access is lost. Closing SAM leaves separately launched games running.

> [!WARNING]
> A background session may increase playtime, affect refund eligibility and put your account at risk. Review the [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/). Steam controls the timing and number of drops. Existing drop limits still apply.

**Reading the counter.** At your request, SAM checks the public Steam Community inventory for the signed-in SteamID. Changes since the first check include purchases, trades and other item transfers. SAM needs no password or API key. If the inventory is private or unavailable, automatic checks pause. Use **Inventory** to check your items in the Steam client.

## Free games and giveaways

<p align="center"><img src="docs/images/free-en.png" width="840" alt="Free games with library status labels and the Hide owned filter"></p>

1. **Find a game.** Open **Free games** and check the library label on each card. Choose **Hide owned** to remove games you already have from the results. Star an offer to pin it to the top.
2. **Click the card** or choose **+ Add to library**. For a promotion you found elsewhere, paste an AppID or a link like `https://store.steampowered.com/app/440/` and press <kbd>Enter</kbd>. SAM checks new offers and pins eligible games.
3. **Scan the QR code on your first request** using Steam Guard on your phone. Confirm the SAM sign-in for the same account you use on your PC. SAM then requests the selected game. Additional requests take one click during the same session.
4. **Wait for the “In library” label.** While SAM waits for the Steam desktop client to confirm ownership, the card shows “Syncing…”. Once confirmed, the game also appears under **All games**. Press <kbd>F5</kbd> to check again.

> [!IMPORTANT]
> Scan only the code displayed in the SAM window you opened. Never share it. SAM never asks for your password or saves login tokens to disk. Select **End QR session** or close SAM to disconnect. Your Steam desktop client stays open.

**Which games qualify?** SAM requests free licenses only. It never initiates a purchase, installs a game or opens a browser from this tab. Steam decides eligibility based on your account, region and the terms of the offer. Some 100% discounts require store checkout. In that case SAM shows the refusal.

The open tab refreshes up to 50 free games and 50 special offers every ten minutes. The selection can be incomplete. Expired promotions drop out on refresh. If a card shows “Status unavailable”, check your desktop Steam sign-in and press <kbd>F5</kbd>.

## Library-wide unlocks

> [!WARNING]
> **Unlock across all games (Warning)** includes every game SAM found on your account, even when searching or viewing Favorites. Check the list carefully. Once you start, SAM sends changes without prompting for each game. Some changes may be irreversible.

Close individual editors. Select the orange button at the bottom of the library, then review the game count and AppIDs. Tick the confirmation box and choose **Start unlocking** to proceed. If the catalog is unavailable, the list only includes games discovered locally.

<details>
<summary><strong>Preview the confirmation window and read the report</strong></summary>

<p align="center"><img src="docs/images/batch-en.png" width="708" alt="Confirmation window listing eight games with a warning and an unchecked consent box"></p>

SAM processes games one at a time and checks the account and game access. The queue excludes demos, mods and store offers. SAM submits only eligible locked achievements. It skips protected entries and leaves statistic values alone.

| Result | Meaning |
| --- | --- |
| **Verified +N** | Steam acknowledged the write and N changes matched on read-back. |
| **Nothing to unlock** | There are no editable locked achievements. |
| **Unavailable** or **Error** | Check game access, the Steam client and the local statistics schema. |
| **Check in Steam** | The write could not be verified. Reload the game before retrying. |

**Stop** cancels the rest of the queue. An in-flight save can still complete. Use **Copy report** when the queue finishes to keep the results for each processed game.

</details>

## Keyboard shortcuts

| Key | In the library | In the game window |
| --- | --- | --- |
| <kbd>Ctrl</kbd> + <kbd>F</kbd> | Search by title or AppID | Search achievements |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> | Move between cards | Move between rows |
| <kbd>Space</kbd> | Toggle a favorite or pin an offer | Toggle an achievement |
| <kbd>Esc</kbd> | Clear the search | Clear the search or cancel a cell edit |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | — | Open the review dialog |
| <kbd>F5</kbd> | Reload the library or offers | Request fresh Steam data |

## Help

<details>
<summary><strong>How do I verify a download?</strong></summary>

The executables are unsigned. Before running SAM, compare the SHA-256 checksum with the one in the [release notes](https://github.com/Mil1n/Steam-Achievement-Manager/releases/tag/10.0.0). Run the following command in PowerShell from the folder containing the downloaded ZIP.

```powershell
Get-FileHash .\SteamAchievementManager-10.0.0.zip -Algorithm SHA256
```

</details>

<details>
<summary><strong>A game is missing or the catalog is unavailable</strong></summary>

Check **Game types** and clear the search. SAM combines the [public catalog](https://gib.me/sam/games.xml) with local library manifests, known game schemas, favorites and the last cached catalog. Steam checks ownership of each candidate. When the catalog is unavailable the list can be incomplete. Enter the AppID directly to open the game.

If the editor cannot load the game schema, try launching the game through Steam once, close it and refresh SAM.

</details>

<details>
<summary><strong>Steam timed out or returned different values</strong></summary>

Some changes may already have reached Steam. Review the draft, take note of any edits you want to keep, then refresh and compare the current state before retrying. Refreshing can discard the draft. Avoid using **Reset stats** to troubleshoot a failed save.

</details>

<details>
<summary><strong>Where are settings and images stored?</strong></summary>

SAM stores the language, theme, favorite AppIDs, pinned offer IDs, public catalog and cached artwork under `%LOCALAPPDATA%\Mil1n\SAM`. With both windows closed, removing the `artwork` subfolder clears downloaded images. Removing the whole SAM folder also clears preferences and favorites. Steam stores account data separately.

</details>

## Build

Use Visual Studio 2022 with **.NET desktop development**, the [.NET Framework 4.8 Developer Pack](https://dotnet.microsoft.com/download/dotnet-framework/net48) and NuGet CLI. Open Developer PowerShell in the repository root.

```powershell
nuget restore SAM.sln
msbuild SAM.sln /m /p:Configuration=Release /p:Platform=x86
.\upload\SAM.Picker.exe
```

The solution targets x86 for the native Steam client bindings. It also runs on 64-bit Windows with x86 support. Release builds go to `upload\`. Include [LICENSE.txt](LICENSE.txt) and [third-party notices](THIRD-PARTY-NOTICES.txt) when distributing a build.

<details>
<summary><strong>Run the tests without Steam</strong></summary>

```powershell
# 23 offline checks
.\SAM.Tests\bin\x86\Release\net48\SAM.Tests.exe

# The same checks plus eleven window tests in a graphical session
.\SAM.Tests\bin\x86\Release\net48\SAM.Tests.exe --ui
```

The tests use temporary settings and simulated Steam responses. They cover schema parsing, filters, statistic rules, failed saves, callback matching and read-back verification. Other checks cover declined licenses, cancelled sign-ins, library sync, sale prices, card counts, timers, account changes and worker communication. Live Steam Guard sign-in, license grants, card drops and Steam writes still require verification on Windows.

</details>

<details>
<summary><strong>Find your way around the code</strong></summary>

| Directory | Responsibility |
| --- | --- |
| [SAM.Picker](SAM.Picker/) | Library discovery, cards, inventory, store offers and the queue |
| [SAM.Game](SAM.Game/) | Achievements, statistics, schema parsing and background sessions |
| [SAM.API](SAM.API/) | Steam client bindings and callbacks |
| [SAM.Shared](SAM.Shared/) | Shared controls, preferences, downloads and artwork |
| [SAM.Tests](SAM.Tests/) | Offline tests and simulated window sessions |

</details>

## Contributing

[Report an issue](https://github.com/Mil1n/Steam-Achievement-Manager/issues) with your Windows version, SAM version, AppID, steps to reproduce and the exact message. Keep credentials, account identifiers and session tokens private. For a pull request, run the Release x86 tests and leave generated outputs out of the commit.

### Ideas for future work

- **Queue exclusions.** Let people deselect individual games during review to reduce the risk of unintended changes.
- **Change history.** A local snapshot taken before each write could help identify what Steam accepted after a disconnect.
- **Accessibility.** Expose achievement rows and progress values to screen readers.

## Credits and license

This fork modifies [Steam Achievement Manager 7.0.41](https://github.com/gibbed/SteamAchievementManager/tree/de8b71048a0cee3c3e97cd8535e0f55ca86513e4) by Rick Gibbed and [contributors](https://github.com/gibbed/SteamAchievementManager/graphs/contributors), including Pavel Djundik and Laurent B. Original interface assets include [Fugue Icons](https://p.yusukekamiyamane.com/).

Free license requests use [SteamKit2](https://github.com/SteamRE/SteamKit) and [QRCoder](https://github.com/Shane32/QRCoder).

Distributed under the [zlib license](LICENSE.txt). Preserve the original notices and identify modified versions. This project is independent of Valve Corporation.

## Mil1n contribution attribution

Modified version maintained by **Mil1n**. Copyright for Mil1n's original contributions: © 2026 Mil1n. The [original license](LICENSE.txt) remains in force. [Contribution attribution and license scope](LICENSE-MIL1N.md).
