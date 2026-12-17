<p align="center"><img src="../assets/icon.png" alt="Snowfall icon" width="64" height="64"></p>
<h1 align="center">Snowfall</h1>
<p align="center"><em>Let Snow Fall on Your Desktop.</em></p>
<p align="center">Real snow on every window. A little red plow comes to clear it.<br>An optional Christmas mode adds snowballs, snowmen, garlands, Christmas trees, Santa and clickable gifts.</p>
<p align="center">Free and open source · Runs on your machine · No account</p>

<p align="center"><img src="plows.webp" alt="A made-up desktop after a blizzard: deep drifts along the bottom, snow on every window, and four snowplows at work" width="880"></p>

## 1. What Snowfall is

Snowfall (雪落) is a free, open-source desktop snow app for Windows: snow lands on the top edge of every open window, piles into soft drifts that hang over the edge, and is cleared by a little red plow that drives along each ledge. It is not a looping video or a layer of stickers. The snow is simulated column by column against the outline of the windows on your screen, grows deeper over time, slides off rounded corners, gets flung away when you shake a window and can be brushed aside with the cursor. An optional **Christmas mode** — off by default, switched on in one click — adds a local playground on top of that real snow; see section 6.

It comes as one application — a quiet companion in the notification area with a panel and a snow layer on every display — and is distributed in two forms:

- **Installer** — `Snowfall-Windows-x64-Setup-v<version>.exe`. Installs for the current user and can update itself from GitHub Releases.
- **Portable** — `Snowfall-Windows-x64-Portable-v<version>.exe`. Runs without installing; new versions are downloaded manually.

Everything runs on your machine: no account, no uploads, no telemetry. Snowfall is a downstream edition of [Frostline](https://github.com/Yvsleyen00941/Frostline): the snow engine comes from upstream, while the language system, About tab, update flow, brand, installer identity and documentation belong to Snowfall.

## 2. Why it exists

The desktop is where you spend the day looking at windows. Most "snow on your screen" effects are a video loop, a screensaver or a widget that ignores what is actually on the screen — flakes fall over everything in one flat layer, never meeting a window edge.

Frostline took the harder route: it reads the geometry of your open windows and simulates snow that really sits on them, with a red plow clearing each ledge. What it did not offer was a complete Chinese interface, a choice of Simplified or Traditional Chinese with instant switching, an author profile page, or an update path designed for the way Windows users download and install software.

Snowfall exists to carry that snow engine forward as a maintained edition for Chinese- and English-speaking users, with its own name and identity, without pulling the snow physics away from upstream. The snow is still the product; the localization, update flow and public pages make it usable as a complete Windows application. Snowfall also extends the core snow with its own optional, local Christmas mode, described in section 6.

## 3. Principles

**Real snow on real windows.** Every flake and drift follows the windows on your screen. Snow behind a window is hidden behind it; snow on a window that disappears is hidden with it. There is no second, independent snow layer that ignores what you are doing.

**Smooth on purpose.** One transparent, click-through WebGL2 layer per display, a depth buffer for window occlusion, procedural textures painted at start-up, and a sleep state when there is nothing to draw. The visuals are designed to stay light on the GPU so the app remains something you leave running.

**Quiet by default.** Snowfall lives in the notification area, has no taskbar button, needs no account and collects no telemetry. Its panel opens when you click the snowflake and hides when you click away.

**Three languages, one interface.** All interface text goes through Snowfall's own translation layer with complete `zh-CN`, `zh-TW` and `en-US` message bundles. A language change applies immediately to the panel, tray menu and native dialogs without restarting.

**Upstream-friendly, independently maintained.** The snow engine, renderer and window detection are kept as upstream code. Snowfall's additions live in its own layer, with explicit seams in upstream files, so Frostline updates can still be merged. Snowfall's application identity, configuration folder and installer are its own and are not shared with Frostline.

## 4. The app

Snowfall is a tray-resident application with one overlay per display and a single panel.

| Part | Behaviour |
| --- | --- |
| Overlay | A transparent, click-through layer on every display draws the snow, plows and frost. It follows displays when they are plugged in, removed or resized. Open windows decide where snow settles. |
| Tray icon | Click to open or hide the panel. The right-click menu holds *Open Snowfall…*, an update item when one is ready, *Bury my desktop*, *Trigger plow now*, *Clear snow now*, a *Snooze* submenu (15 minutes / 1 hour / Until tomorrow) or *Wake up (stop snoozing)*, a *Snow enabled* checkbox, a *Christmas mode* checkbox, *Send Santa* and *Quit Snowfall*. |
| Panel board | The panel opens on a light bento board: a weather spotlight with a live snow line, then tiles for *Plow* (next run or *Plowing*), *Clear*, *Snooze*, *Christmas* (on/off), *Folders* (count dressed) and *Garland colours* (preset, size, twinkle and hung count). The snow on/off switch stays in the header. |
| Views | *Weather*, *Folders*, *Christmas*, *Settings* and *About* open in a sliding bottom sheet with a title and close button. Tapping a tile or dock item opens the matching view; the dock holds *Bury*, *Send the plow* and *Settings & updates*, and the app mark opens *About*. |
| Footer | The author's name and *About*; *Quit Snowfall* lives in the tray menu. |
| Launch behaviour | On first run the panel opens once. After that the app starts quietly in the notification area. Launch at login is on by default and can be turned off. |
| Single instance | Starting Snowfall again brings the existing panel forward instead of launching a second copy. |

By default snow is **on**, launch at login is **on**, the plow interval is **60 minutes**, and the Windows quality level is **Balanced**. Christmas mode is **off** by default and has its own switch in the panel and tray menu. These can all be changed in the panel.

## 5. Snow, the plow and weather controls

**Snow on every window.** Each window's top edge has its own snow, simulated column by column: it settles at a natural angle, rounds over the front edge in scalloped lobes, glints in the light and casts a soft shadow. Snow on a window behind another stays hidden behind it.

**Depth and time.** Snow gets deeper over time and builds faster while you are away. Frost creeps in from the screen corners after a while. Both the "away" boost and the frost can be switched off, and *"Away" after* decides how long "away" takes (1, 2, 5 or 10 minutes; 2 by default).

**The plow.** A little red snowplow drives along every ledge on a schedule — every hour by default, adjustable from 15 minutes to 3 hours in the panel — or immediately when you press *Send the plow*. It pushes a real heap of snow, throws powder off the blade, puffs exhaust and shoves the pile over the end of the window, away from the windows below. Deep banks are shaped into a smooth ramp ahead of the blade instead of being sliced flat.

**Bury my desktop.** A 20-second blizzard: the screen fills with snow, drifts pile up along the bottom and frost grows over the corners. Trigger it again to stack another storm onto the existing drift; a few storms in a row can bury the whole screen, and *Clear snow* resets the stack. The drifts stay until you send the plow or the regular interval arrives.

**Play with it.** Swiping the cursor through snow on a ledge sends it flying, flinging a window throws its snow off, and flakes swirl around the cursor. Both interactions have their own switches in Settings.

**Clear and snooze.** *Clear snow* melts everything on every display. *Snooze* pauses the snow for 15 minutes, 1 hour or until tomorrow morning; while snoozing the panel shows the return time and offers *Wake up now*. *Bury my desktop* and *Send the plow* wake the snow first if it was snoozed.

### Weather tab controls

| Control | What it does |
| --- | --- |
| *Snowfall* | Overall falling-snow intensity. The labels shown are Off, Flurries, Steady, Heavy and Whiteout. |
| *Pile-up speed* | How fast snow settles on ledges: Slow, Natural, Fast or Avalanche. |
| *Wind* | Calm, Breezy, Gusty or Stormy. |
| *The plow comes every* | 15 minutes, 30 minutes, 45 minutes, 1 hour (default), 90 minutes, 2 hours or 3 hours. |
| *Bury my desktop* | Starts the 20-second blizzard; wakes the snow first if it was snoozed. |
| *Send the plow* | Sends a plow across every ledge now; wakes the snow first if it was snoozed. |
| *Clear snow* | Melts the snow currently on every display; also removes snowballs and snowmen, while garlands, trees and gifts stay. |
| *Snooze* | Opens the pause sheet: *15 min*, *1 hour*, *Until tomorrow*, or *Wake up now* while paused. |

### Settings tab switches

| Setting | Default | Effect |
| --- | --- | --- |
| *Snow harder while I'm away* | On | Snow builds faster the longer you have been away. |
| *Only snow while I'm away* | Off | Stays quiet while you are at the computer and snows while you are away. |
| *Snow behind windows* | On | Adds the far layer of flakes falling on the wallpaper behind your windows. |
| *Frost in the corners* | On | Frost creeps into the corners while you have been away. |
| *Cursor plays with snow* | On | The cursor swirls flakes and brushes snow off ledges. |
| *Shake windows to drop snow* | On | Fling a window and its snow is thrown off. |
| *"Away" after* | 2 minutes | How long without input counts as away: 1, 2, 5 or 10 minutes. |
| *Quality* | Balanced (Windows) | *Ultra* (full refresh rate), *Balanced* (60 fps) or *Battery* (30 fps, lighter snow). |
| *Launch at login* | On | Starts Snowfall when you sign in. |

### Rendering

Everything is drawn by WebGL2 in one transparent, click-through layer per display. Windows on screen are drawn into the depth buffer first, so snow behind a window is hidden with no per-pixel work. Snow drifts are triangle strips with their own shader (anti-aliased crust, blue shading toward the ledge, powdery grain, glints and a contact shadow). Flakes, clumps, powder, exhaust and plows are instanced sprites from one texture atlas the app paints at start-up. Three flake layers separate the far background snow, the middle layer that lands on ledges and the big soft flakes that appear in a blizzard.

It runs at the display's refresh rate and goes to sleep when nothing needs drawing. The quality level trades detail for frame rate on slower machines. To place the snow, Snowfall reads only the position and size of open windows; it does not read their contents.

## 6. Christmas mode

Christmas mode is Snowfall's own optional festive layer on top of the real snow — a single switch that turns the desktop you already have into a playground. Roll snowballs out of real drifts and throw them, stack three into a snowman, string lights along your windows, plant and scale Christmas trees, and send Santa across every display to drop gifts you can click open. It is **off by default**, never turns itself on by date, and is switched on or off from the *Christmas* tab or the *Christmas mode* checkbox in the tray menu. Turning it on does not change how snow falls or piles up; snowballs, snowmen, garlands, trees and gifts read and return real snow only through the existing window-ledge and ground surfaces.

<p align="center"><a href="christmas-mode.mp4"><img src="christmas-mode.webp" alt="Animated preview of Snowfall's Christmas mode: snow falls behind two lit Christmas trees and strings of garlands while Santa and his reindeer fly past with gifts, the blizzard buries the desktop and a red plow clears the drift" width="720"></a></p>
<p align="center"><em>▶ Looping preview — click to play the 30-second demo with sound (MP4). Real app capture; the interface is shown in Simplified Chinese.</em></p>

<p align="center"><em>Real app captures — the interface is in Simplified Chinese.</em></p>

| Santa over the snowy desktop | Plows clearing the drifts |
| --- | --- |
| ![Santa and his reindeer flying past twinkling garlands and Christmas trees above snow-covered windows, with the Snowfall README open in Simplified Chinese](screenshot-snow.webp) | ![Red snowplows clearing deep drifts along window ledges and the screen bottom under Christmas garlands, with the Snowfall README open in Simplified Chinese](screenshot-plows.webp) |

Each display owns its own scene of decorations. The input capture lease, one app-wide placement session and the preference file `snowfall-christmas.json` are the only Christmas state shared between displays. Scene objects are not saved: restarting the app starts with empty screens, while the mode switch, garland palette, custom colour, bulb size and twinkle setting are restored.

### What you can do

| Activity | Behaviour |
| --- | --- |
| *Make a snowball* | Scoops snow from the snowiest visible drift (a window ledge is preferred when it holds enough snow) and launches a snowball with a small arc. If the visible drifts do not hold enough snow, a notice says so. You can also hold on a real drift and drag to roll a snowball; rolling over snow eats real snow mass from that drift and grows the ball. Release normally to leave it on the surface, or release quickly to throw it. |
| Snowball physics | Snowballs and snowmen collide like billiard balls: mass follows snow mass, so a big ball shoves a smaller one, and struck balls slide along their surface with friction until they stop or roll off an edge. A thrown snowball that hits a window or ground surface hard enough shatters; only a thrown object returns its snow mass to a real drift that way. |
| Snowmen | Three aligned, supported snowballs that stay put for a moment stack into a snowman. There is no minimum size requirement; the snowman keeps the combined mass and counts toward the snowball cap. |
| *Hang a garland* | Click the first anchor on a window ledge, the bottom ground edge or the desktop, Ctrl+click to add more anchors, then a plain click to finish. A garland needs at least two anchors and can hold up to eight; a placement session shows its anchor count and a 25-second countdown, and *Cancel* or right-click cancels it. Garlands sway gently, follow their host window, hide when it is minimised, and stay on the display where they were placed. |
| *Place a tree* | Click once to plant a potted Christmas tree at a window, ground or desktop anchor. Drag a tree to move it; scroll while hovering over it to resize it (0.6× to 10×, in 1.1× steps; the scale is not saved). Brushing its crown with the cursor makes it sway. |
| *Send Santa* | Sends one sleigh flight per display (one flight at a time per screen, about 10.5 seconds). Each flight drops six gifts spread across the flight. Gifts fall and land, then stay anchored until clicked; click a landed gift to open it. |
| *Clear decorations* | Removes every decoration on every display (snowballs, snowmen, garlands, trees and gifts) and ends any Santa flight. The snow mass in cleared objects is discarded and is not returned to the drifts. |

### Christmas tab controls

| Control | Default | Effect |
| --- | --- | --- |
| *Christmas mode* | Off | The single switch for the whole mode. Turning it off clears every decoration on every display and ends any Santa flight. |
| *Make a snowball*, *Hang a garland*, *Place a tree*, *Send Santa* | — | Start the activity. They are disabled while the mode is off or the snow is paused; *Send Santa* is also disabled while a flight is in progress. |
| Garland colours | Colourful | Four presets — *Warm white*, *Colourful*, *Red & gold* and *Ice blue* — plus *Custom colour*. Each new garland keeps the colours it was created with; changing the preset affects later garlands. |
| *Custom colour* | `#ffd9a3` | The single colour used by the *Custom* preset. |
| *Bulb size* | Extra large | *Small*, *Medium*, *Large* or *Extra large*; applies to every garland, including existing ones. Bigger bulbs also get wider spacing so a string never turns into a solid band of light. |
| *Twinkle* | On | Each bulb blinks in its own rhythm; applies to every garland. |
| Status readout | — | Live counts of snowballs, snowmen, garlands, trees and gifts, plus the state of the mode (off, snow paused, or Santa flying). |
| *Clear decorations* | — | Same as the activity above. |

### Per-screen limits

Every display has its own scene and its own caps. When an action would exceed a cap, a localized notice explains why instead of silently ignoring the click.

| Object | Cap per screen |
| --- | --- |
| Snowballs | 48 (snowballs stacked into snowmen still count) |
| Snowmen | 8 |
| Garlands | 24, up to 8 anchors each |
| Trees | 12 |
| Gifts | 24 |
| Santa flights | 1 at a time, 6 gifts per flight |

### Cleaning up and pausing

| Event | What happens to Christmas decorations |
| --- | --- |
| Snow paused (snooze or the snow switch turned off) | All decorations hide. Snowballs and snowmen are discarded; garlands, trees and gifts stay and reappear when the snow resumes. Any Santa flight ends. |
| *Clear snow* | Snowballs and snowmen are removed with the snow; garlands, trees and gifts stay. |
| *Clear decorations* or Christmas mode switched off | Every decoration on every display is removed and any Santa flight ends; snow mass in removed objects is discarded, not returned to drifts. |
| Host window minimised or hidden | Decorations anchored to that window hide with it and return when it shows again. |
| Host window closed | Objects attached to that window are removed; a garland anchored to it disappears as a whole. |
| Display unplugged, machine suspended or resumed | Input capture and any active placement session are released; a removed display's scene goes away. |
| App restart | Decorations are not saved; the mode switch, palette, custom colour, bulb size and twinkle setting are restored. |

### Input and interaction boundary

The snow and Christmas layers stay click-through for normal work. While the pointer is over an interactive decoration, while dragging, or during a garland placement session, the main process briefly lets that display capture mouse input so clicks and drags reach the decoration instead of the window underneath; only one display can capture at a time. Every capture has a hard timeout (10 seconds for an interaction, 25 seconds for a placement session) and is released on mouse-up, right-click, mode off, snow pause, display change, suspend or renderer loss. Christmas mode adds no account, no telemetry and no network requests.

## 7. Christmas folders

The *Folders* tab gives ordinary folders a winter icon. Pick one of eight styles, then drop folders into the area or choose them with the folder picker:

| Style | Style |
| --- | --- |
| Snowcap | Fairy lights |
| Gift wrap | Cabin |
| Frost | Evergreen |
| Candy cane | Gingerbread |

Snowfall backs up each folder's existing icon before changing it. The decorated folder appears under *Decorated* with its path; *Restore* puts one folder's original icon back and *Restore all* restores every decorated folder. On Windows the new look is applied through `desktop.ini` and a hidden icon file inside the folder, and the folder is marked read-only so Explorer picks up the icon; restoring removes Snowfall's files and returns the original look. Items that are not folders are skipped and reported. Snowfall refreshes the Explorer view right after applying or restoring a style so the new icon does not stay stuck behind Explorer's cache. If a decorated folder was moved or deleted, the list marks it as missing, and *Restore* clears the record.

## 8. Languages, About and support

### Languages

Snowfall ships three complete interfaces:

| Locale | Language | Chosen by default when the system locale is… |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `zh-Hans`, `zh-CN`, `zh-SG`, or a Chinese tag without script or region |
| `zh-TW` | 繁體中文 | `zh-Hant`, `zh-TW`, `zh-HK`, `zh-MO` |
| `en-US` | English | Any other language |

With the preference on *System*, the first launch resolves the interface language from the Windows display language using that mapping. Choosing a language under *Settings → Language* or *Settings → 语言* stores a manual preference that takes priority over the system language. The preference lives in its own file (`snowfall-locale.json`) and does not alter snow settings. A change applies at once: panel text, the tray menu and tooltip, and native folder dialogs all use the new language without a restart. If the preference cannot be saved, the previous language stays active and the panel shows a localized toast.

Missing translation keys fall back through the `en-US` message bundle and finally to the key name, so the interface always has a string to show.

### About tab

The fifth panel tab is the public face of the project:

- **About the Author** — three fixed links opened in the system browser: *Official Website* (<https://shixiongzhidao.cn>), *GitHub* (<https://github.com/ShiXiongZhiDao/Snowfall>) and *Gitee* (<https://gitee.com/ShiXiongZhiDao/snowfall>). The renderer only sends a key; the main process owns the fixed destinations and rejects anything else.
- **Follow WeChat Official Account** — opening the tab loads the Official Account banner for "ShiXiongZhiDao" from the public BrandAssets repository (GitHub raw image URL, with a Gitee raw fallback). If it cannot load, the card shows a hint to search for "ShiXiongZhiDao" in WeChat.
- **Support the Author** — collapsed by default. Expanding it loads the Alipay and WeChat Pay QR codes from the same public repository. Supporting the author does not affect any feature. Each image has a short text fallback if it cannot load.
- At the bottom: *Snowfall is based on Frostline and is maintained and extended by ShiXiongZhiDao.* This is the only place in the interface that names Frostline.

## 9. Software updates

In-app updates belong to the **Windows installed build**. Releases are stable versions (`vX.Y.Z`) only; there are no beta channels and no downgrades. Download and install always take separate, explicit clicks.

| Topic | Behaviour |
| --- | --- |
| Where it appears | *Settings → Software Update* card. Portable builds see a short note and *Open releases page*; macOS shows no card. |
| Automatic checks | On by default. The installed build checks about 10 seconds after launch, then at most once every 24 hours. *Check for updates automatically* turns this off; *Check for updates* runs a manual check from the idle, up-to-date or error state. |
| Source | GitHub Releases of `ShiXiongZhiDao/Snowfall`. |
| Verification | Update manifests are signed (Ed25519) by electron-builder v27's native signed update manifests and verified by the bundled updater before a download is accepted. The installer itself is not Authenticode-signed. |
| Download and install | *Download update* appears when a version is available; *Restart and install* appears after the download finishes. Nothing is downloaded or installed automatically or on quit. |
| Release notes | *View release notes* opens the GitHub release page for the available version. |
| Notifications | The tray menu gains an update item (*Update available: vX* or *Update ready: vX*); the Settings tab shows a dot; clicking either opens the card. |
| Gitee fallback | If the GitHub check fails, Snowfall may read a signed version marker from the Gitee mirror (`update-feed`). If it reports a newer version, the card shows the version, installer file name, size and SHA-512 and offers *Open Gitee download page*. You download and install manually. Snowfall never downloads or installs from Gitee. |
| Portable build | Does not update itself. The card explains this and offers *Open releases page*. |

The update preference (automatic checks on or off, last check time) is stored in its own file, `snowfall-update.json`.

## 10. Privacy and network

Snowfall needs no account and runs without a network connection. It does not send telemetry and does not upload files.

**What it reads.** To place snow, Snowfall reads the position and size of open windows (the Win32 window list and DWM on Windows; CoreGraphics on macOS in the source build). It does not read window contents, and it does not require Screen Recording or Accessibility permission.

**What touches the network.** These are the only requests the app makes:

| When | Destination | What happens |
| --- | --- | --- |
| The Windows installed build checks for updates (about 10 seconds after launch, at most once a day, or by manual check) | GitHub Releases | Requests the update manifest. No account, identity, filenames or usage data are sent. |
| The GitHub check fails | Gitee mirror, signed `latest.yml` marker | Reads the version marker only. If it reports a newer version, the card shows version, installer name, size and SHA-512; *Open Gitee download page* opens the Gitee repository in the browser only when you click it. |
| You click *Download update* | GitHub Releases | Downloads the installer for the new version. |
| You open the About tab | GitHub raw; Gitee raw as fallback | Loads the WeChat Official Account banner from the public BrandAssets repository. |
| You expand Support the Author on the About tab | GitHub raw; Gitee raw as fallback | Loads the Alipay and WeChat Pay QR images from the same repository. |

No other feature uses the network. The About images are not bundled with the installer; if they cannot be loaded, text fallbacks are shown.

**Local data.** Snowfall keeps its settings, UI state, language preference, update preference and folder-icon backups in its own per-user application data folder. It uses its own identity and does not read or migrate old Frostline settings.

## 11. Boundaries and disclaimers

**Platform.** The current official release is Windows 10/11 x64. The source retains macOS build configuration and macOS support comes from upstream Frostline, but Snowfall does not publish an official macOS package and does not claim an equivalent macOS release today.

**Signatures.** The installer and executable are not Authenticode-signed, so SmartScreen or antivirus software may warn; only download from the official Releases page. Update manifests are signed and verified by the updater, but that is not the same as a Windows publisher signature.

**Verification still in progress.** Windows 10, mixed display scaling and multi-monitor setups are still being verified more broadly across real machines. If something looks wrong in those environments, report it through the project pages in section 12.

**Updates.** Automatic checks and in-app installs apply only to the Windows installed build. Portable builds update manually; macOS has no update entry. Only stable releases are offered.

**Network dependency for the About tab.** The WeChat banner and the support QR codes load from public image repositories and need a network connection; offline they show text fallbacks. They do not affect any feature.

**Independent identity.** Snowfall does not read or migrate Frostline configuration. Only the attribution sentence on the About tab and the attribution in this documentation name Frostline.

**No third-party audit.** Snowfall makes no claim of an independent security audit. These pages describe the behaviour of the shipped application, which is provided under the MIT license without warranty.

## 12. Where to find it

Snowfall is released under the **MIT** license; the full text is in [LICENSE](../LICENSE). It is based on [Frostline](https://github.com/Yvsleyen00941/Frostline) by Yorben Vander Sleyen; the upstream copyright and permission notice are retained. Snowfall is maintained and extended by ShiXiongZhiDao.

- GitHub: <https://github.com/ShiXiongZhiDao/Snowfall>
- Gitee: <https://gitee.com/ShiXiongZhiDao/snowfall>
- Website: <https://shixiongzhidao.cn>
- Releases: <https://github.com/ShiXiongZhiDao/Snowfall/releases>

Further reading: [README](../README.md) · [user guide](USER_GUIDE.en-US.md) · [简体中文产品介绍](PRODUCT.zh-CN.md) · [繁體中文產品介紹](PRODUCT.zh-TW.md)

## 13. More from the author

| Project | What it is |
| --- | --- |
| [FlipClock](https://github.com/ShiXiongZhiDao/FlipClock) | A mechanical split-flap clock for Windows that is also a real `.scr` screen saver, with custom themes, fonts and a tray-resident setup window. |
| [PrivateVault](https://github.com/ShiXiongZhiDao/PrivateVault) | A local-first encrypted vault for files, photos and videos, with in-place previews and a portable single-file `.pvault` container. |
| [ShiTab](https://github.com/ShiXiongZhiDao/ShiTab) | A privacy-first browser tab manager: stash a window's tabs into local groups, restore them in one click, and optionally sync through your own WebDAV folder. |

---

**Snowfall · 雪落**

Let Snow Fall on Your Desktop.
