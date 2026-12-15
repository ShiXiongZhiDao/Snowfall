# Frostline

[English](README.md) · 简体中文

[![Website](https://img.shields.io/badge/Website-yorben.me-08090d?style=flat-square&logo=safari)](https://yorben.me/frostline/)
[![Homebrew](https://img.shields.io/badge/Homebrew-cask-FBB040?style=flat-square&logo=homebrew)](https://github.com/Yvsleyen00941/homebrew-tap)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-macOS%20·%20Windows-lightgrey?style=flat-square)](https://yorben.me/frostline/)

雪落在你的窗口上，越积越厚。一辆红色的小铲雪车会开过来把它清掉。

<a href="https://apps.microsoft.com/detail/9nzhkqnk4cg5?referrer=appbadge&mode=direct"><img src="https://get.microsoft.com/images/zh-cn%20dark.svg" width="200" alt="从 Microsoft Store 获取"></a>

**下载 v0.1.1：** [Microsoft Store](https://apps.microsoft.com/detail/9nzhkqnk4cg5?referrer=appbadge&mode=direct) · [Windows 安装版](https://github.com/Yvsleyen00941/Frostline/releases/download/v0.1.1/Frostline-Windows-x64-Setup-v0.1.1.exe) · [Windows 便携版](https://github.com/Yvsleyen00941/Frostline/releases/download/v0.1.1/Frostline-Windows-x64-Portable-v0.1.1.exe) · [Mac（Apple 芯片）](https://github.com/Yvsleyen00941/Frostline/releases/download/v0.1.1/Frostline-macOS-arm64-v0.1.1.dmg) · [Mac（Intel）](https://github.com/Yvsleyen00941/Frostline/releases/download/v0.1.1/Frostline-macOS-x64-v0.1.1.dmg) · 免费，无需注册

Frostline 是一个免费、开源的桌面下雪应用，支持 Mac 和 Windows。它让你的桌面真的下雪：雪花落在每个打开的窗口顶部，
慢慢堆成松软、起伏的雪堆，从窗口边缘垂下来。雪会从圆角滑落，甩动窗口时会被甩飞，鼠标划过也会把雪扫开。
每隔一段时间，一辆红色的小铲雪车会出现在每个窗口顶上，用铲子把雪推走，从边上倒下去。

![暴风雪之后的 Mac 桌面：底部堆满起伏的积雪，每个窗口上都有雪，四辆铲雪车正在清雪](docs/plows.webp)

<sub>图中的窗口是虚构的桌面。雪、铲雪车和文件夹图标是 Frostline 自己画的。</sub>

这是 0.1 版，第一个公开版本，支持 macOS 和 Windows。

## 安装

- **Mac：** 从 [Releases](https://github.com/Yvsleyen00941/Frostline/releases/latest) 下载适合你的 Mac 的 `.dmg`：
  Apple 芯片选 `arm64`，Intel 选 `x64`。打开后把 Frostline 拖进“应用程序”。
- **Windows：** 从 [Microsoft Store](https://apps.microsoft.com/detail/9nzhkqnk4cg5?referrer=appbadge&mode=direct) 获取：安装时不会出现 SmartScreen 警告，
  而且会自动更新。也可以下载 `Frostline-Windows-x64-Setup-v0.1.1.exe`（按用户安装，不需要管理员权限），
  或者不用安装、直接运行的便携版 `.exe`。
- **Homebrew：** `brew install --cask Yvsleyen00941/tap/frostline`

`.dmg` 和 `.exe` 没有经过公证或代码签名。在 Mac 上第一次打开时，前往“系统设置 → 隐私与安全性”，点击“仍要打开”。
在 Windows 上，SmartScreen 可能会对 `.exe` 发出警告：点击“更多信息 → 仍要运行”。Microsoft Store 版本由微软签名，
所以不会有警告。Frostline 待在菜单栏（Mac）或通知区域（Windows），没有程序坞或任务栏图标。

图文教程：[如何让电脑桌面下雪（Mac 和 Windows）](https://yorben.me/guides/zhuomian-xiaxue/)。

需要 macOS 12 或更高版本，或 Windows 10/11（x64）。Windows 版是新的，测试得比 Mac 版少；
如果有什么不对劲，请[提交 issue](https://github.com/Yvsleyen00941/Frostline/issues)（中文也可以）。

## 功能

- **每个窗口都有自己的积雪。** 每个窗口顶部的雪都逐列模拟：以自然的坡度堆积，在前沿形成一团团圆润的雪檐，
  在光下闪烁，并投下柔和的阴影。被前面窗口挡住的雪也会被挡住，和真实世界一样。
- **雪会越积越厚，** 你离开电脑时积得更快。离开久了，霜会从屏幕四角慢慢爬进来。
- **铲雪车。** 每小时一次（可选 15 分钟到 3 小时），或者随时点“派铲雪车”，一辆红色小铲雪车会开过每个窗口顶部。
  它推着一大堆真实的雪，铲子扬起雪粉，排气管冒着烟，最后把雪堆推出窗口末端，避开下面的窗口。
- **埋掉我的桌面。** 20 秒的暴风雪：屏幕被雪填满，底部堆起厚厚的积雪，四角结满霜。然后铲雪车开进来，
  还有一辆大车负责清理地面。
- **可以玩。** 用鼠标划过窗口上的雪，雪会飞起来。甩动窗口，雪会被甩掉。雪花会绕着鼠标打转。
- **清除和暂停。** 让所有雪融化，或者暂停下雪 15 分钟、1 小时或到明天。
- **圣诞文件夹。** 给文件夹换上冬季图标，共八种风格：雪顶、彩灯、礼物包装、小木屋、霜花、常青树、拐杖糖和姜饼。
  一键就能恢复原来的图标。
- **每块屏幕。** 每块显示器一个雪层，插拔显示器时自动跟随。

| 下雪一刻钟之后 | 埋掉我的桌面 |
|---|---|
| ![窗口顶部积着雪，屏幕四角结了霜](docs/cozy.webp) | ![暴风雪中，屏幕底部堆起厚厚的积雪](docs/blizzard.webp) |

从菜单栏的雪花图标打开面板：天气、文件夹和设置。

![Frostline 面板：天气、文件夹和设置](docs/panel.webp)

## 刻意做得很流畅

所有画面都由 WebGL2 绘制在每块显示器上一个透明、鼠标可穿透的覆盖层里。

- 先把屏幕上的窗口画进深度缓冲区，所以窗口后面的雪会被自动遮住，不需要逐像素计算。
- 积雪是带有专用着色器的三角形带：抗锯齿的雪壳、靠近窗口边缘的蓝色阴影、粉状颗粒、闪光和接触阴影。
- 雪花、雪团、雪粉、尾气和铲雪车都是来自同一张纹理图集的实例化精灵，这张图集由 Frostline 在启动时自己绘制，
  没有需要缩放的图片文件。
- 三层雪花：远处的落在窗口后面，中间层落下并堆成积雪，大而柔软的近处雪花只在暴风雪时出现。

它以显示器的完整刷新率运行（MacBook Pro 上是 120 Hz，暴风雪时约 5,000 个粒子），没有东西要画时就会休眠。
*设置 → 画质* 里有“平衡”（60 fps）和“省电”（30 fps，半分辨率），适合较旧的电脑。

## 隐私

Snowfall 读取打开窗口的位置和大小（Mac 上用 CoreGraphics，Windows 上用 Win32 窗口列表和 DWM），这样雪才知道该落在哪里。
它不读取窗口内容，不需要“屏幕录制”或“辅助功能”权限，也不发送遥测数据。Windows 安装版会在启动后检查 GitHub Releases 是否有更新，最多每 24 小时一次；可在设置中关闭自动检查。只有在你确认后才会下载更新，并在再次确认后安装。便携版不会自动检查，只能手动打开发布页。如果 GitHub 检查失败，Snowfall 可能从公开的 Gitee 镜像读取签名版本标记；标记显示有更新时，应用会展示版本号和安装包 SHA-512，并打开 Gitee 仓库供你手动下载，但不会从 Gitee 自动下载或安装任何内容。Snowfall 的“关于”页是另一个明确的联网例外：打开该页时会从 GitHub/Gitee 加载微信公众号横幅，展开“支持作者”区域时会从同一公开图片仓库加载收款码图片。除此之外，Snowfall 没有其他联网功能。

## 更多免费应用

同一位作者的其他作品，全部免费、开源。

- **[Hup](https://github.com/Yvsleyen00941/Hup)**（Mac、Windows）：学习小伙伴。学习时打开 TikTok 或 YouTube Shorts，小人会爬上来把标签页敲碎关掉。[网站](https://yorben.me/hup/)
- **[网页下雪](https://github.com/Yvsleyen00941/frostline-snow)**：一行代码，让任何网站下起 Frostline 的雪。[网站](https://yorben.me/snow/)
- **[Veil](https://github.com/Yvsleyen00941/Veil)**（Mac）：专注工具。整个屏幕结冰，只留下你正在用的一两个应用。[网站](https://yorben.me/veil/)
- **[Rime](https://github.com/Yvsleyen00941/Rime)**（Mac）：PDF 阅读器。只留下页面，其余全部结冰。[网站](https://yorben.me/rime/)
- **[Tape](https://github.com/Yvsleyen00941/Tape)**（Mac）：股票行情，放在程序坞旁边的空角落。[网站](https://yorben.me/tape/)
- **[Needle](https://github.com/Yvsleyen00941/Needle)**（Mac）：正在播放的音乐，放在程序坞旁边的空角落。[网站](https://yorben.me/needle/)
- **[Cockpit](https://github.com/Yvsleyen00941/Cockpit)**（Mac、iPad）：一屏看完你的一天。[网站](https://yorben.me/cockpit/)
- **[Waybill](https://github.com/Yvsleyen00941/Waybill)**（iPad）：3D 送货游戏。[网站](https://yorben.me/waybill/)

## 自己构建

需要 Node.js 22.12 或更高版本。

```bash
npm install
npm start          # 运行
npm run dev        # 带开发日志；面板保持打开
```

安装包输出到 `dist/`：

```bash
npm run prep:cross # 为各平台准备原生 FFI 二进制文件（只有交叉构建时需要）
npm run dist:mac   # Apple 芯片和 Intel 的 .dmg
npm run dist:win   # Windows 安装版 + 便携版 .exe（需要 Windows 主机和本地 Electron 分发）
```

| 部分 | 位置 |
|---|---|
| 应用外壳、托盘、面板、定时 | `src/main/main.js` |
| 窗口列表（CoreGraphics / user32 + DWM，通过 [koffi](https://koffi.dev)） | `src/native/` |
| 覆盖层循环 | `src/overlay/app.js` |
| 积雪物理：窗口顶部、休止角、滑落 | `src/overlay/engine/roofs.js` |
| 粒子 | `src/overlay/engine/particles.js` |
| 铲雪车 | `src/overlay/engine/plow.js` |
| 渲染器和着色器 | `src/overlay/engine/renderer.js`、`gl.js` |
| 程序化纹理（铲雪车、雪花、冰晶） | `src/overlay/engine/atlas.js` |
| 面板 | `src/panel/` |
| 文件夹图标（Mac 上用 `NSWorkspace`，Windows 上用 `desktop.ini`） | `src/main/folders.js`、`src/panel/folderArt.js` |

调整画面时，`dev/harness.html` 会在浏览器里、在可以拖动的假窗口上运行覆盖层
（`python3 dev/serve.py 5318`，然后打开 `http://localhost:5318/dev/harness.html`）。在控制台里，
`__frost.command({type: 'bury'})` 会开始一场暴风雪，`__frost.advance(seconds)` 可以快进。加上
`?platform=win32&taskbar=bottom`（或 `top`、`left`、`right`，`auto` 表示自动隐藏的任务栏）会显示一个假的 Windows
任务栏。`npm run capture` 会从 `dev/showcase.html` 渲染出这些图片和演示视频。

## 许可证

MIT。见 [LICENSE](LICENSE)。

网站：https://yorben.me/frostline/
