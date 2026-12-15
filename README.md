<p align="center"><img src="assets/icon.png" alt="Snowfall icon" width="72" height="72"></p>
<h1 align="center">Snowfall</h1>
<p align="center"><em>Let Snow Fall on Your Desktop.</em></p>
<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="docs/PRODUCT.en-US.md">Full product overview</a></p>
<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-blue" alt="Windows 10/11 x64">
  <img src="https://img.shields.io/badge/docs-en%20%C2%B7%20zh-orange" alt="Chinese and English docs">
  <img src="https://img.shields.io/badge/privacy-no%20telemetry-green" alt="No telemetry">
</p>

<p align="center"><img src="docs/plows.webp" alt="A made-up desktop after a blizzard: deep drifts along the bottom, snow on every window, and four snowplows at work" width="880"></p>

## ⬇️ Download

Windows 10/11 x64. Pick one:

| Form | File | Notes | Where |
| --- | --- | --- | --- |
| Installer | `Snowfall-Windows-x64-Setup-v<version>.exe` | Installs for the current user; keeps itself up to date from GitHub Releases | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |
| Portable | `Snowfall-Windows-x64-Portable-v<version>.exe` | Runs without installing; new versions are downloaded manually | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |

`<version>` is the release number shown on the [Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) page. The installer is not Authenticode-signed, so Windows SmartScreen or antivirus software may warn; download only from the official Releases page.

Snowfall currently publishes an official build for Windows x64 only. macOS is supported by the upstream Frostline project; Snowfall keeps the macOS build configuration in source but does not publish an official macOS package yet.

## 🗄️ What it is

Snow piles up on your windows. A little red plow comes to clear it.

Snowfall (雪落) is a free, open-source desktop snow app for Windows: flakes land on the top edge of every open window and pile up into soft, lumpy drifts that hang over the edge. They slide off rounded corners, fly off when you fling a window and get brushed away by your cursor. Every so often a small red snowplow pops onto each ledge, shoves the snow along with its blade and dumps it over the side.

Snowfall is a downstream edition of [Frostline](https://github.com/Yvsleyen00941/Frostline), maintained and extended by ShiXiongZhiDao. Many thanks to **Yorben Vander Sleyen** for open-sourcing it! Full story: [product overview](docs/PRODUCT.en-US.md).

## ✨ What it does

- **Snow on every window.** Each window's top edge has its own snow, simulated column by column: it settles at a natural angle, rounds over the front edge in scalloped lobes, glints in the light and casts a soft shadow. Snow on a window behind another one stays hidden behind it, the way it would.
- **It gets deeper over time,** and faster while you're away. Frost creeps in from the screen corners when you've been gone a while.
- **The plow.** Every hour by default (15 minutes to 3 hours in the panel), or whenever you press *Send the plow*, a little red plow drives along every ledge. It pushes a real heap of snow, throws powder off the blade, puffs exhaust and shoves the pile over the end of the window, away from the windows below.
- **Bury my desktop.** A 20-second blizzard: the screen fills with snow, drifts pile up along the bottom and frost grows over the corners. Then the plows roll in, with a big one for the ground.
- **Play with it.** Swipe the cursor through the snow on a ledge and it flies off. Fling a window and its snow is thrown off. Flakes swirl around the cursor.
- **Clear and snooze.** Melt everything away, or pause the snow for 15 minutes, an hour or until tomorrow.
- **Christmas folders.** Give folders a winter icon in eight styles: snowcap, fairy lights, gift wrap, cabin, frost, evergreen, candy cane and gingerbread. One click puts the original back.
- **Every display.** One snow layer per screen, following displays as they're plugged in and out.
- **Three languages, switched on the spot.** 简体中文, 繁體中文 and English; *Settings → Language* changes the whole interface, tray menu and native dialogs without a restart.
- **Updates and an About tab.** The Windows installer checks GitHub Releases for signed updates, and downloads or installs only when you ask. The About tab holds the author's website, GitHub and Gitee links, the WeChat Official Account banner and a collapsed support block.

## 🖼️ Screenshots

A quarter of an hour of snow and the 20-second blizzard. The windows in these pictures are a made-up desktop; the snow, the plows and the folder icons are original artwork drawn by the app.

| A quarter of an hour of snow | Bury my desktop |
| --- | --- |
| ![Windows with snow along their top edges, frost in the corners](docs/cozy.webp) | ![Deep drifts along the bottom of the screen during the blizzard](docs/blizzard.webp) |

## 🚀 Quick start

1. **Install and launch.** Run `Snowfall-Windows-x64-Setup-v<version>.exe`, or start the portable `.exe` directly. Snow starts on every display and the app takes its place in the notification area.
2. **Open the panel.** Click the snowflake icon in the notification area. The switch at the top turns snow on or off.
3. **Try the weather controls.** *Bury my desktop* starts the blizzard, *Send the plow* clears every ledge, *Clear snow* melts it all, and *Snooze* pauses for 15 minutes, an hour or until tomorrow.
4. **Make it yours.** Decorate folders with eight winter styles, pick a quality level, switch the language, or turn *Launch at login* on or off under *Settings*.

Full steps: [English user guide](docs/USER_GUIDE.en-US.md) · [简体中文用户教程](docs/USER_GUIDE.zh-CN.md) · [繁體中文使用手冊](docs/USER_GUIDE.zh-TW.md).

## ⚡ Speed and rendering

Everything is drawn by WebGL2 in one transparent, click-through layer per display.

- The windows on screen are drawn into the depth buffer first, so snow behind a window is hidden with no per-pixel work.
- Snow drifts are triangle strips with their own shader: anti-aliased crust, blue shading toward the ledge, powdery grain, glints and a contact shadow.
- Flakes, clumps, powder, exhaust and the plows are instanced sprites from one texture atlas that the app paints itself at start-up. There are no image files to scale.
- Three layers of flakes: far ones fall behind your windows, the middle layer lands and builds the drifts, big soft near flakes only come out in a blizzard.

It runs at your display's full refresh rate and goes to sleep when there is nothing left to draw. *Settings → Quality* has *Ultra* (full refresh rate), *Balanced* (60 fps) and *Battery* (30 fps, lighter snow).

Snowfall reads the position and size of open windows only so the snow knows where to land; it does not read window contents.

## ⚠️ What you should know

- **Windows x64 is the current official release.** macOS is supported by the upstream Frostline project, but Snowfall does not publish a macOS package yet. Windows 10, mixed display scaling and multi-monitor setups are still being verified more broadly; if something looks off, tell us through the project pages below.
- **The installer is not Authenticode-signed.** SmartScreen or antivirus software may warn; download only from the official Releases page. Update manifests are signed separately and checked by the app before an update is downloaded.
- **In-app updates belong to the installed Windows build.** Portable builds do not update themselves; they offer a button to open the Releases page so you can download a new version manually.
- **Privacy is simple.** No account, no telemetry, no file uploads.
- **Snowfall is independent of Frostline.** It uses its own application identity and does not read or migrate old Frostline settings. Only the attribution on the About tab and in this documentation names Frostline.

## 🔧 Build from source

Needs Node.js 22.12 or later.

```bash
npm install
npm start                # run the app
npm run dev              # with dev logging; the panel stays open
npm run check:snowfall   # boundary, i18n and upstream checks
npm test                 # unit tests
npm run dist:win         # Windows installer + portable .exe, written to dist/
```

`npm run dist:win` expects a Windows host. The macOS build configuration is kept in `package.json` for upstream parity, but no official macOS package is published.

Visual development helpers live in `dev/`: run `python3 dev/serve.py 5318` and open `http://localhost:5318/dev/harness.html` for the snow layer over draggable fake windows, or `dev/panel.html` for the panel preview. More details are in the [product overview](docs/PRODUCT.en-US.md).

## 📄 License

**MIT**. The full terms are in [LICENSE](LICENSE). Snowfall is based on [Frostline](https://github.com/Yvsleyen00941/Frostline) by Yorben Vander Sleyen and is maintained and extended by ShiXiongZhiDao; the upstream copyright and permission notice is retained in `LICENSE`.

## ☕ Support the author

It does not affect any feature. The QR codes below load from a public image repository and are not bundled with the installer.

| Alipay | WeChat Pay |
| --- | --- |
| <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/alipay.png" width="150" alt="Alipay QR code"> | <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-pay.png" width="150" alt="WeChat Pay QR code"> |

## 📮 Contact

- Website: [shixiongzhidao.cn](https://shixiongzhidao.cn)
- GitHub: [github.com/ShiXiongZhiDao/Snowfall](https://github.com/ShiXiongZhiDao/Snowfall)
- Gitee: [gitee.com/ShiXiongZhiDao/snowfall](https://gitee.com/ShiXiongZhiDao/snowfall)
- WeChat Official Account: **ShiXiongZhiDao** — the same one shown on the app's About tab.

<img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-official.png" width="560" alt="WeChat Official Account QR code banner">
