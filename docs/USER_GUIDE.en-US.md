# Snowfall User Guide

Snowfall (雪落) puts real snow on top of your open windows and a little red snowplow at every ledge. Switch on the optional Christmas mode and the same drifts become a local playground (section 7). This guide covers the current Windows 10/11 x64 release (the 0.2.x series). The interface is available in English, 简体中文 and 繁體中文; this guide is also available in [简体中文](USER_GUIDE.zh-CN.md) and [繁體中文](USER_GUIDE.zh-TW.md).

## 1. Install and launch

1. Download from [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest):
   - **Installer** — `Snowfall-Windows-x64-Setup-v<version>.exe`. Run it to install for the current user. This build supports in-app updates.
   - **Portable** — `Snowfall-Windows-x64-Portable-v<version>.exe`. Run it directly without installing; new versions are downloaded manually.
2. If Windows SmartScreen or antivirus software warns, confirm that the file came from the official Releases page; the installer is not Authenticode-signed.
3. Launch Snowfall. Snow begins on every display. On first run the panel opens once; afterwards the app lives in the notification area (system tray) with no taskbar button.
4. *Launch at login* is on by default; turn it off under *Settings → Launch at login* if you prefer to start the app yourself.

## 2. The panel at a glance

Click the snowflake icon in the notification area to open or hide the panel. Clicking outside the panel or pressing Esc hides it; the snow keeps running. Clicking the tray icon again — or launching Snowfall a second time — brings the panel back.

- **Header:** the app name, a live status line and the snow on/off switch; the live readings now sit in the board tiles below.
- **Bento board:** a weather spotlight plus tiles for the plow, clear, snooze, Christmas, folder styles and garland colours. The bottom dock gives one tap to *Bury*, *Send the plow* and *Settings & updates*.
- **Views:** *Weather*, *Folders*, *Christmas*, *Settings* and *About* open in a sliding sheet with a title and close button; tap a tile or dock item to open one. The app mark opens *About*.
- **Christmas at a glance:** the *Christmas* tile opens the master switch plus *Make a snowball*, *Hang a garland*, *Place a tree*, *Send Santa* and *Clear decorations*; the tray menu mirrors the switch and *Send Santa*. The whole mode is optional, off by default, and described in section 7.
- **Footer:** the author's name and *About*. Quit from *Quit Snowfall* in the tray menu.

The tray icon's right-click menu mirrors the common actions: *Open Snowfall…*, an update item when a new version is available, *Bury my desktop*, *Trigger plow now*, *Clear snow now*, *Snooze* (15 minutes / 1 hour / Until tomorrow) or *Wake up (stop snoozing)*, a *Snow enabled* checkbox, a *Christmas mode* checkbox, *Send Santa*, and *Quit Snowfall*.

## 3. Weather tab: snow, the plow and snooze

- **Master switch:** use the switch at the top of the panel (or *Snow enabled* in the tray menu) to turn snow on or off.
- ***Bury my desktop*** — starts a 20-second blizzard: the screen fills with snow, drifts pile up along the bottom and frost grows in the corners. Trigger it again to stack another blizzard onto the existing drift; a few storms in a row can bury the whole screen, and *Clear snow* resets the stack. The drifts stay until you send the plow or the regular interval arrives. If the snow was snoozed, it wakes first.
- ***Send the plow*** — sends the plow across every ledge immediately. If the snow was snoozed, it wakes first.
- ***Clear snow*** — melts the snow currently on every display; also removes snowballs and snowmen, while garlands, trees and gifts stay.
- ***Snooze*** — opens a sheet with *15 min*, *1 hour* and *Until tomorrow* (next morning). While snoozing, the sheet shows when the snow will return and offers *Wake up now*. Snoozing also hides Christmas decorations as described in section 7.
- **Sliders** — *Snowfall* (Off, Flurries, Steady, Heavy, Whiteout), *Pile-up speed* (Slow, Natural, Fast, Avalanche), *Wind* (Calm, Breezy, Gusty, Stormy) and *The plow comes every* (15 minutes, 30 minutes, 45 minutes, 1 hour, 90 minutes, 2 hours or 3 hours; default 1 hour).

## 4. Settings tab

### Language

Choose *System*, *简体中文*, *繁體中文* or *English*. Changes apply immediately and are saved separately from the snow settings (see section 5).

### Snow behaviour

- ***Snow harder while I'm away*** (on by default) — snow builds faster the longer you have been away.
- ***Only snow while I'm away*** (off by default) — stays quiet while you are using the computer and snows while you are away.
- ***Snow behind windows*** (on by default) — adds the far layer of flakes falling on the wallpaper behind your windows.
- ***Frost in the corners*** (on by default) — frost creeps into the corners while you have been away.
- ***Cursor plays with snow*** (on by default) — the cursor swirls flakes and brushes snow off ledges.
- ***Shake windows to drop snow*** (on by default) — fling a window and its snow is thrown off.
- ***"Away" after*** — 1, 2 (default), 5 or 10 minutes.
- ***Quality*** — *Ultra* (full refresh rate), *Balanced* (60 fps; default on Windows) or *Battery* (30 fps, lighter snow).
- ***Launch at login*** (on by default) — starts Snowfall when you sign in.

### Keyboard shortcuts

*Settings → Keyboard shortcuts* binds seven actions to system-wide shortcuts that work while Snowfall sits in the tray:

- **Open / close panel** (`Ctrl+Alt+Shift+P`, `Cmd` on macOS)
- **Snow on / off** (`Ctrl+Alt+Shift+O`) — same as the top switch in the panel.
- **Blizzard** (`Ctrl+Alt+Shift+B`)
- **Send the plow** (`Ctrl+Alt+Shift+L`)
- **Clear snow** (`Ctrl+Alt+Shift+C`)
- **Pause / resume snow** (`Ctrl+Alt+Shift+S`) — pauses for one hour while snow is running, resumes immediately when already paused; does nothing while the master snow switch is off.
- **Send Santa** (`Ctrl+Alt+Shift+G`) — subject to Christmas mode; a denied press is shown as a toast only while the panel is open.

Click **Record** on a row and press a combination with Ctrl/Cmd, Alt or Shift plus another key (`Esc` cancels). Recording temporarily lifts every global shortcut so a new combination never triggers the old action. A combination already assigned to another action is rejected and names the owner; a combination held by the system or another app stays saved and is marked *In use by another app*. **Clear** unbinds one row; **Restore defaults** returns all seven.

## 5. Language switching

- Snowfall ships with three complete interfaces: 简体中文 (`zh-CN`), 繁體中文 (`zh-TW`) and English (`en-US`).
- With the preference on *System*, the first launch follows the Windows display language: Traditional Chinese system locales (`zh-Hant`, `zh-TW`, `zh-HK`, `zh-MO`) map to 繁體中文, Simplified Chinese locales (`zh-Hans`, `zh-CN`, `zh-SG` and Chinese tags without a script or region) map to 简体中文, and any other language maps to English.
- Picking a language under *Settings → Language* stores a manual preference that takes priority over the system language. It is kept separately from the snow settings and survives restarts.
- Switching applies at once: the panel, the tray menu, the tray tooltip and native folder dialogs use the new language without restarting the app.
- If the preference cannot be saved, the previous language stays in use and a toast says *Could not save the language setting*.

## 6. Folders tab: decorate folders

1. Pick one of the eight styles: *Snowcap*, *Fairy lights*, *Gift wrap*, *Cabin*, *Frost*, *Evergreen*, *Candy cane* or *Gingerbread*.
2. Drop folders into *Drop folders here*, or click *or choose folders…* and pick one or more folders.
3. Each successful folder is listed under *Decorated* with its path, and a toast reports how many folders were decorated. Items that are not folders are skipped and reported.
4. To undo one folder, click *Restore* next to it; to undo everything, click *Restore all*.

Snowfall backs up each folder's original icon before changing it. On Windows, the new look is stored through `desktop.ini` and a hidden icon file inside the folder, and the folder's read-only attribute is set so Explorer picks up the icon; restoring puts the original look back and removes Snowfall's files. If a decorated folder has been moved or deleted, the list marks it as missing — *Restore* clears the record.

## 7. Christmas tab: snowballs, garlands, trees and Santa

Christmas mode is off by default. Open the *Christmas* tab and switch on *Christmas mode* — or tick *Christmas mode* in the tray menu. Turning it on does not change the snow; turning it off removes every decoration on every display and ends any Santa flight. Snow continues to fall as before. The mode, garland colours, custom colour, bulb size and twinkle setting are saved in `snowfall-christmas.json`; the decorations themselves are not saved and start fresh after a restart.

**Why turn it on?** It makes the snow already on your windows something to play with, without changing how snow falls. The steps below cover every action.

<p align="center"><a href="christmas-mode.mp4"><img src="christmas-mode.webp" alt="Animated preview of Snowfall's Christmas mode: snow falls behind two lit Christmas trees and strings of garlands while Santa and his reindeer fly past with gifts, the blizzard buries the desktop and a red plow clears the drift" width="720"></a></p>
<p align="center"><em>▶ Looping preview — click to play the 30-second demo with sound (MP4). Real app capture; the interface is shown in Simplified Chinese.</em></p>

### Before you start

- The action tiles (*Make a snowball*, *Hang a garland*, *Place a tree*, *Send Santa*) and *Clear decorations* are disabled while the mode is off or the snow is paused; *Send Santa* is also disabled while a flight is in progress.
- The snow and Christmas layers remain click-through. While you point at a decoration, drag one or place a garland, that display briefly captures the mouse so clicks reach the decoration instead of the window below. Capture is released on mouse-up, right-click, mode off, snow pause, display change, system sleep or renderer loss, with hard limits of 10 seconds for an interaction and 25 seconds for a placement session.
- Each screen has its own scene and caps: 48 snowballs (including balls stacked into snowmen), 8 snowmen, 24 garlands with up to 8 anchors each, 12 trees, 24 gifts, and one Santa flight at a time dropping 6 gifts. When a cap is reached a toast tells you.

### Snowballs and snowmen

- Click *Make a snowball* to scoop snow from the snowiest visible drift and launch a ball in a small arc. If there is not enough snow, a toast says so.
- Or hold the pointer on real snow on a ledge or the ground and drag to roll a new snowball. Rolling through snow eats that drift's snow and grows the ball. Release normally to leave it on the surface, or release quickly to throw it.
- Snowballs collide like billiard balls, with mass following snow mass; struck balls slide along a surface until they stop or fall off an edge. A thrown ball that hits a window or ground surface hard enough shatters and returns its snow to that drift.
- Three aligned, supported snowballs that settle for a moment stack into a snowman. No particular sizes are required; the snowman keeps their combined mass and still counts toward the snowball cap.
- *Clear snow* on the Weather tab (or *Clear snow now* in the tray) removes snowballs and snowmen with the snow; garlands, trees and gifts stay.

### Garlands

1. Click *Hang a garland*. The panel hides so it does not cover the spot, and a hint asks you to pick the first anchor. The session lasts 25 seconds and shows the anchor count and a countdown, with *Cancel*.
2. Click a window ledge, the bottom ground edge or the desktop for the first anchor, then Ctrl+click to add more anchors (up to 8 in total), and plain-click once to finish. A garland needs at least two anchors; finishing with fewer shows a notice.
3. Right-click cancels the session. Garlands sway gently, stay on the display where they were placed, follow their host window and hide when the window is minimised.
4. Under *Garland colours*, choose one of four presets (*Warm white*, *Colourful*, *Red & gold* or *Ice blue*) or use *Custom colour* with the colour picker. Each new garland keeps the colours it was created with; changing the preset applies to later garlands.
5. Under *Bulb size*, choose *Small*, *Medium* (default), *Large* or *Extra large*; this applies to every garland, including existing ones. *Twinkle* (on by default) lets each bulb blink in its own rhythm and also applies to every garland.

### Christmas trees

1. Click *Place a tree*, then click once on a window ledge, the ground edge or the desktop to plant it. The panel hides while you choose the spot.
2. Drag a tree to move it; scroll while hovering over it to resize it (0.6× to 10× in 1.1× steps). The scale is not saved. Brushing the crown with the pointer makes the tree sway.

### Santa and gifts

- Click *Send Santa* (or *Send Santa* in the tray menu). Each display gets one sleigh flight (about 10.5 seconds) that drops six gifts; only one flight can be active per screen. While Santa is flying the button is disabled and the status line says *Santa is flying*.
- Gifts fall and land; click a landed gift to open it. Gifts stay anchored until opened, cleared or the mode is turned off.

### Status, clearing and pausing

- The status card lists live counts of snowballs, snowmen, garlands, trees and gifts, and shows whether the mode is off, the snow is paused or Santa is flying.
- *Clear decorations* removes every decoration on every display, including gifts, and ends any Santa flight. Cleared snow is discarded and is not returned to drifts.
- If the snow is paused (snooze or the snow switch turned off), all decorations hide; snowballs and snowmen are discarded, while garlands, trees and gifts come back when the snow resumes. Any Santa flight ends.
- Turning *Christmas mode* off clears every decoration on every display and ends any Santa flight.
- If a window closes, decorations attached to it are removed (a garland anchored to it disappears as a whole); if a display is unplugged, its scene goes away.

## 8. About tab and support

- **About the Author** — three buttons open the author's *Official Website* (shixiongzhidao.cn), *GitHub* and *Gitee* pages in your default browser. The app only knows these three destinations; the page cannot open an arbitrary link.
- **Follow WeChat Official Account** — opening the tab loads the Official Account banner for "ShiXiongZhiDao" from the public BrandAssets image repository. If the image cannot load (for example offline), the card shows a hint to search for "ShiXiongZhiDao" in WeChat instead.
- **Support the Author** — collapsed by default. Expanding it loads the Alipay and WeChat Pay QR codes from the same public repository. Supporting the author does not affect any feature. If an image fails to load, a short text note replaces it.
- At the bottom of the tab: *Snowfall is based on Frostline and is maintained and extended by ShiXiongZhiDao.* This is the only place in the interface that names Frostline.

## 9. Software updates

In-app updates apply to the **Windows installed build** only. The portable build and macOS do not update themselves.

1. Open *Settings → Software Update*. The card shows the current version.
2. The installed build checks automatically about 10 seconds after launch, then at most once every 24 hours. Turn off *Check for updates automatically* to stop the scheduled checks; use *Check for updates* to check manually. The setting is remembered.
3. When a new stable version is found, the status reads *Version X is available.*, the tray menu shows *Update available: vX*, and the Settings tab gets a dot. Click the tray item to jump to the card.
4. Click *Download update*, then *Restart and install* after the download finishes. Downloads and installs never happen on their own, and each step needs its own click. The app restarts to finish installing. *View release notes* opens that version's GitHub release page.
5. Update manifests are signed and verified by the updater before anything is downloaded. The installer itself is not Authenticode-signed; see section 15.
6. **If the GitHub check fails**, Snowfall may read a signed version marker from its Gitee mirror. If that marker reports a newer version, the card shows *Version X is available. Download it manually from Gitee.* together with the installer file name, size and SHA-512, and offers *Open Gitee download page*. You download and run the installer yourself; Snowfall never downloads or installs anything from Gitee.
7. **Portable build:** the card explains that portable builds do not update themselves and offers *Open releases page*. Download the new version from GitHub Releases and replace the old `.exe`.
8. **macOS:** the update card does not appear.

## 10. Tray and background behaviour

- Closing the panel (clicking outside or pressing Esc) only hides it; the snow keeps running. Quit the app from *Quit Snowfall* in the tray menu.
- Clicking the tray icon opens or hides the panel. Right-clicking opens the menu described in section 2.
- Snowfall runs once per user session: starting it again opens the existing panel instead of launching a second copy.
- The app has no taskbar button; it stays in the notification area for as long as it runs.

## 11. Displays and windows

- Snowfall draws one transparent snow layer per display. When a display is plugged in or removed, or its resolution or scaling changes, the layers follow.
- Snow sits on the top edge of each open window and stays behind any window placed in front of it. When a window is minimized or hidden, its snow is hidden with it; flinging a window drops its snow if *Shake windows to drop snow* is on.
- The snow is click-through: you work with the windows and desktop as usual. Cursor interaction only affects snow.

## 12. Network and privacy

- No account, no telemetry, no uploads, no cloud sync. Snowfall reads only the position and size of open windows so the snow knows where to land; it does not read window contents.
- The only network requests the app makes:
  - update checks and update downloads from GitHub Releases (Windows installed build only);
  - a signed version-marker request to the Gitee mirror when the GitHub check fails (version information only; manual download);
  - the WeChat Official Account banner and the Alipay / WeChat Pay QR images on the About tab, from GitHub or Gitee raw image URLs.
- Settings, language, update and Christmas preferences and folder-icon backups live in Snowfall's own per-user application data folder. Snowfall does not read or migrate old Frostline data.
- See section 9 for update details and [the product overview](PRODUCT.en-US.md) for the full privacy statement.

## 13. Run from source

Needs Node.js 22.12 or later on Windows.

```bash
npm install
npm start
npm run dev              # with dev logging; the panel stays open
npm run check:snowfall   # boundary, i18n and upstream checks
npm test                 # unit tests
npm run dist:win         # Windows installer + portable build into dist/
```

For visual work, `python3 dev/serve.py 5318` serves `http://localhost:5318/dev/harness.html` (snow over draggable fake windows) and `dev/panel.html` (panel preview).

## 14. Troubleshooting

- **SmartScreen warns when I run the installer:** confirm the file came from the official GitHub Releases page. Do not disable system protection; run it only after checking the source.
- **No snow on screen:** check the switch at the top of the panel or *Snow enabled* in the tray menu; check whether the status line says snoozing; use *Wake up now* or *Snow enabled* to resume.
- **The panel is gone:** click the snowflake icon in the notification area. Starting Snowfall again also reopens it.
- **Changing language does nothing:** a toast *Could not save the language setting* means the preference could not be written; the previous language stays active — try again.
- **A folder cannot be restored:** the folder may have been moved or deleted; Snowfall shows *Could not restore: …*. Restore the folder first if it still matters, or clear the record with *Restore*.
- **Update check fails:** check the connection and try *Check for updates* again. If GitHub is unreachable, Snowfall may show the Gitee manual-download path instead. *The update could not be verified. Please try again later.* means the signature check failed; do not try to bypass it.
- **Portable build never updates by itself:** that is expected; use *Open releases page* and replace the `.exe` manually.
- **QR images on the About tab do not load:** the image repository may be unreachable; the card shows a text hint (search for "ShiXiongZhiDao" in WeChat for the Official Account).

## 15. Limits and things still being verified

- The current official release is Windows 10/11 x64. macOS is supported by the upstream Frostline project; Snowfall keeps the macOS build configuration in source but publishes no macOS package yet.
- The installer and executable are not Authenticode-signed. Update manifests are Ed25519-signed and checked by the app before download, but that is not the same as a Windows publisher signature.
- Some environments — Windows 10, mixed display scaling and multi-monitor setups — are still being verified more broadly. If something looks wrong there, tell us through the project pages in section 16.
- The app makes no claim of an independent third-party audit. It is a free, open-source desktop app; this guide describes what the shipped build does.
- Snowfall does not read or migrate Frostline settings; its own settings live in its own per-user data folder.

## 16. License and credits

Snowfall is released under the **MIT** license; the full text is in [LICENSE](../LICENSE). It is based on [Frostline](https://github.com/Yvsleyen00941/Frostline) by Yorben Vander Sleyen; the upstream copyright and permission notice are retained. Snowfall is maintained and extended by ShiXiongZhiDao.

- Website: <https://shixiongzhidao.cn>
- GitHub: <https://github.com/ShiXiongZhiDao/Snowfall>
- Gitee: <https://gitee.com/ShiXiongZhiDao/snowfall>
- WeChat Official Account: **ShiXiongZhiDao**

More open-source projects: [FlipClock](https://github.com/ShiXiongZhiDao/FlipClock) · [PrivateVault](https://github.com/ShiXiongZhiDao/PrivateVault) · [ShiTab](https://github.com/ShiXiongZhiDao/ShiTab).
