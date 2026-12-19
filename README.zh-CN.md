<p align="center"><img src="assets/icon.png" alt="雪落图标" width="72" height="72"></p>
<h1 align="center">雪落 Snowfall</h1>
<p align="center"><em>让冬天，落在你的桌面。</em></p>
<p align="center"><strong>真实积雪落在每个窗口 · 圣诞模式一键开启：雪球、雪人、灯串、圣诞树、圣诞老人和可拆礼物</strong></p>
<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong> · <a href="README.zh-TW.md">繁體中文</a> · <a href="docs/PRODUCT.zh-CN.md">完整产品介绍</a></p>
<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-blue" alt="Windows 10/11 x64">
  <img src="https://img.shields.io/badge/docs-zh%20%C2%B7%20en-orange" alt="中英文文档">
  <img src="https://img.shields.io/badge/privacy-no%20telemetry-green" alt="无遥测">
</p>

<p align="center"><img src="docs/plows.webp" alt="暴风雪之后的虚构桌面：屏幕底部堆满起伏的积雪，每个窗口上都有雪，四辆铲雪车正在清雪" width="880"></p>

## ⬇️ 下载

Windows 10/11 x64。二选一：

| 形态 | 文件 | 说明 | 下载 |
| --- | --- | --- | --- |
| 安装版 | `Snowfall-Windows-x64-Setup-v<版本号>.exe` | 按当前用户安装；可在应用内从 GitHub Releases 检查并安装更新 | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |
| 便携版 | `Snowfall-Windows-x64-Portable-v<版本号>.exe` | 无需安装直接运行；新版本需手动下载 | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |

`<版本号>` 以 [Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) 页面显示为准。安装包未做 Authenticode 签名，Windows SmartScreen 或杀毒软件可能会提示；请优先从官方渠道下载。

国内网盘：[夸克网盘](https://pan.quark.cn/s/5bb8a73e20c6)（提取码 PBUm）· [百度网盘](https://pan.baidu.com/s/1uJVV-1O7mm7NOP9Ddyoqcg)（提取码 rjmv）。

雪落目前只发布 Windows x64 官方版本。macOS 由上游 Frostline 项目支持；雪落源码保留了 macOS 构建配置，但暂未发布官方 macOS 安装包。

## 🗄️ 它是什么

雪落在你的窗口上，越积越厚。一辆红色的小铲雪车会开过来把它清掉。

雪落（Snowfall）是一款免费、开源的 Windows 桌面下雪应用：雪花落在每个打开的窗口顶部，堆成松软、起伏的雪檐，从窗口边缘垂下来。雪会从圆角滑落，甩动窗口时被甩飞，鼠标划过也会把雪扫开。每隔一阵，一辆红色小铲雪车会出现在每个窗台，用铲子推着雪一路向前，从窗口末端倒下去，避开下面的窗口。

雪落是 [Frostline](https://github.com/Yvsleyen00941/Frostline) 的下游发行版，由「师兄知道」维护与扩展。万分感谢 **Yorben Vander Sleyen** 大佬开源！完整介绍见[产品介绍](docs/PRODUCT.zh-CN.md)。

## 🎄 圣诞模式

积雪是底子，圣诞模式是叠在真实积雪上的玩法。它**默认关闭**，在 *圣诞* 页或托盘菜单里一个开关就能打开。开启后可以：

<p align="center"><a href="docs/christmas-mode.mp4"><img src="docs/christmas-mode.webp" alt="雪落圣诞模式的动态预览：雪花落在两棵亮起的圣诞树和灯串后方，圣诞老人带着驯鹿和礼物飞过，暴风雪把桌面埋起来，红色铲雪车再来清雪" width="760"></a></p>
<p align="center"><em>▶ 循环动态预览——点击播放带声音的约 30 秒演示视频（MP4）。真实应用画面，界面为简体中文。</em></p>

- **从真实积雪里滚雪球、抛雪球。** 在雪堆上按住拖动，滚出的雪球会吃掉真实雪量并越滚越大；松手可留在原地，快速松手则抛出。雪球像台球一样碰撞，高速撞上窗口或地面会碎回积雪。
- **堆雪人。** 三个对齐、稳定停住的雪球会自动叠成雪人。
- **挂灯串。** 沿窗口、底部地面或桌面逐点挂起，四种预设配色或自定义颜色，还能调灯泡大小、让它们闪动。
- **种圣诞树。** 单击种下一棵盆栽圣诞树，拖动移位，滚轮可从 0.6× 缩放到 10×。
- **派圣诞老人。** 每块屏幕一趟雪橇，撒下 6 个可以点开的礼物。
- **搭配圣诞文件夹。** 八种冬季文件夹图标，一键恢复原样。
- **只在本机。** 偏好保存在 `snowfall-christmas.json`，装饰不跨重启保留，不增加任何联网请求。

## ✨ 核心能力

- **每个窗口都有自己的积雪。** 每个窗口顶部都逐列模拟：雪以自然坡度堆积，在前沿形成一团团圆润的雪檐，在光下闪烁并投下柔和阴影。被前面窗口挡住的雪也会被挡住，和真实世界一样。
- **卡片式面板。** 面板打开后是一块浅色 bento 看板：天气主卡片带实时积雪曲线，下面有扫雪车、清雪、暂停、圣诞、文件夹装扮和灯串配色磁贴。底部快捷栏一键「埋桌面」「派铲车」或打开「设置与更新」；其他页面从底部滑出，点击应用图标可进入「关于」。
- **圣诞模式按需开启。** 默认关闭、一个开关、不增加联网请求；玩法详见上面的「圣诞模式」章节。
- **雪会越积越厚，** 你离开电脑时积得更快。离开久了，霜会从屏幕四角慢慢爬进来。
- **铲雪车。** 默认每小时来一次（可在面板调为 15 分钟到 3 小时），也可以随时点「派出扫雪车」：一辆红色小铲雪车会开过每个窗台，推着一大堆真实的雪，铲子扬起雪粉，排气管冒着烟，最后把雪堆推出窗口末端，避开下面的窗口；遇到远超铲刀高度的厚雪，会顺着铲刀前方削成平滑斜坡，而不是切出一道平墙。
- **把桌面埋起来。** 20 秒暴风雪：屏幕被雪填满，底部堆起厚厚的积雪，四角结满霜；积雪会一直留着，直到你派出铲雪车或等到下一次定时清扫。
- **可以玩。** 用鼠标划过窗台上的雪，雪会飞起来；甩动窗口，雪会被甩掉；雪花会绕着鼠标打转。
- **清除和暂停。** 让积雪全部融化，或者暂停降雪 15 分钟、1 小时或到明天早上。
- **每块屏幕。** 每块显示器一个雪层，插拔显示器时自动跟随。
- **三语即时切换。** 简体中文、繁體中文和 English；在 *设置 → 语言* 切换后，整个界面、托盘菜单和原生对话框立即生效，无需重启。
- **软件更新与关于页。** Windows 安装版从 GitHub Releases 检查签名更新，只有你确认后才下载和安装；「关于」页集中展示作者的官网、GitHub、Gitee、微信公众号横幅和默认收起的支持作者区域。

## 🖼️ 界面截图

下雪一刻钟之后，以及 20 秒的暴风雪。图中的窗口是虚构的桌面；雪、铲雪车和文件夹图标是应用自己绘制的原创素材。

| 下雪一刻钟之后 | 把桌面埋起来 |
| --- | --- |
| ![窗口顶部积着雪，屏幕四角结了霜](docs/cozy.webp) | ![暴风雪中，屏幕底部堆起厚厚的积雪](docs/blizzard.webp) |

实机截图——真实应用画面，界面为简体中文。

| 圣诞老人飞过雪夜桌面 | 铲雪车清理积雪 |
| --- | --- |
| ![圣诞老人与驯鹿飞过灯串和圣诞树，两个窗口顶部与屏幕底部积着雪，旁边打开着简体中文的雪落 README](docs/screenshot-snow.webp) | ![红色铲雪车沿窗台和屏幕底部清理厚积雪，周围挂着灯串、摆着圣诞树，简体中文的雪落 README 打开着](docs/screenshot-plows.webp) |

## 🚀 快速开始

1. **安装并启动。** 运行 `Snowfall-Windows-x64-Setup-v<版本号>.exe`，或者直接打开便携版 `.exe`。雪会出现在每块屏幕上，应用驻留在通知区域。
2. **打开面板。** 点击通知区域的雪花图标；顶部开关可以关闭或开启降雪。
3. **试试天气操作。**「把桌面埋起来」开始一场暴风雪，「派出扫雪车」清扫每个窗台，「清除积雪」让雪融化，「暂停降雪」可暂停 15 分钟、1 小时或到明天早上。
4. **试试圣诞模式。** 打开「圣诞」页（或在托盘菜单勾选「圣诞模式」）开启；玩法见上面的「圣诞模式」章节。不开启就一直关闭。
5. **按喜好调整。** 在「文件夹」页给文件夹换上八种冬季样式，在「设置」页调整画质、切换语言或开关「开机时启动」。

完整步骤：[简体中文用户教程](docs/USER_GUIDE.zh-CN.md) · [English user guide](docs/USER_GUIDE.en-US.md) · [繁體中文使用手冊](docs/USER_GUIDE.zh-TW.md)。

## ⚡ 刻意做得很流畅

所有画面都由 WebGL2 绘制在每块显示器上一块透明、鼠标可穿透的覆盖层里。

- 先把屏幕上的窗口画进深度缓冲区，所以窗口后面的雪会被自动遮住，不需要逐像素计算。
- 积雪是带有专用着色器的三角形带：抗锯齿的雪壳、靠近窗台边缘的蓝色阴影、粉状颗粒、闪光和接触阴影。
- 雪花、雪团、雪粉、尾气和铲雪车都是来自同一张纹理图集的实例化精灵，这张图集由应用在启动时自己绘制，没有需要缩放的图片文件。
- 三层雪花：远处的落在窗口后面，中间层落下并堆成积雪，大而柔软的近处雪花只在暴风雪时出现。

它以显示器的完整刷新率运行，没有东西要画时就会休眠。*设置 → 画质* 提供「极致」（满帧运行）、「均衡」（60 帧，Windows 默认）和「省电」（30 帧，雪量更轻）。

雪落只读取打开窗口的位置和大小，让雪知道该落在哪里；不读取窗口内容。

## ⚠️ 你需要知道的

- **当前官方版本只提供 Windows x64。** macOS 由上游 Frostline 项目支持，但雪落暂未发布 macOS 安装包。Windows 10、混合缩放比例和多显示器等场景仍在持续验证中；遇到异常可以通过下方项目入口反馈。
- **安装包未做 Authenticode 签名。** SmartScreen 或杀毒软件可能会提示；请只从官方 Releases 页面下载。更新清单另行签名，应用会在下载更新前验证。
- **应用内更新只属于 Windows 安装版。** 便携版不会自行更新，只提供一个打开发布页的按钮，由你手动下载新版本。
- **隐私很简单。** 不需要账号，不发送遥测数据，不上传文件。
- **圣诞模式可选且只在本机。** 不开启就一直关闭；偏好单独保存在 `snowfall-christmas.json`，装饰本身不会跨重启保留，也不会发出任何联网请求。
- **雪落与 Frostline 相互独立。** 它使用独立的软件身份，不读取也不迁移旧 Frostline 配置。只有「关于」页和本文档中的上游署名提到 Frostline。

## 🔧 自己构建

需要 Node.js 22.12 或更高版本。

```bash
npm install
npm start                # 运行应用
npm run dev              # 带开发日志；面板保持打开
npm run check:snowfall   # 公开边界、翻译与上游边界检查
npm test                 # 单元测试
npm run dist:win         # Windows 安装版 + 便携版，输出到 dist/
```

`npm run dist:win` 需要 Windows 主机。`package.json` 保留了与上游一致的 macOS 构建配置，但暂未发布官方 macOS 安装包。

画面开发辅助脚本在 `dev/`：运行 `python3 dev/serve.py 5318`，打开 `http://localhost:5318/dev/harness.html` 可以在可拖动的假窗口上看雪层，打开 `dev/panel.html` 可以预览面板。更多说明见[产品介绍](docs/PRODUCT.zh-CN.md)。

## 🔗 作者的其他开源项目

| 项目 | 简介 |
| --- | --- |
| [FlipClock](https://github.com/ShiXiongZhiDao/FlipClock) | Windows 机械翻页时钟，同一个程序还能注册为真正的 `.scr` 屏保；支持自定义主题、字体与托盘常驻的设置窗口。 |
| [PrivateVault](https://github.com/ShiXiongZhiDao/PrivateVault) | 本地优先的加密数字保险箱，集中存放文件、照片和视频，支持就地预览与可携带的单文件 `.pvault` 容器。 |
| [ShiTab](https://github.com/ShiXiongZhiDao/ShiTab) | 注重隐私的浏览器标签管理扩展：一键收纳当前窗口的标签到本地分组，再一键恢复，也可选用自己的 WebDAV 目录同步。 |

## 📄 许可

**MIT**，完整条款见 [LICENSE](LICENSE)。雪落基于 Yorben Vander Sleyen 创作的 [Frostline](https://github.com/Yvsleyen00941/Frostline)，由「师兄知道」维护与扩展；`LICENSE` 保留了上游版权与许可声明。

## ☕ 赞助作者

不影响任何功能。收款码从公开图片仓库加载，不随安装包分发。

| 支付宝 | 微信赞赏 |
| --- | --- |
| <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/alipay.png" width="150" alt="支付宝收款码"> | <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-pay.png" width="150" alt="微信赞赏收款码"> |

## 📮 联系

- 官网：[shixiongzhidao.cn](https://shixiongzhidao.cn)
- GitHub：[github.com/ShiXiongZhiDao/Snowfall](https://github.com/ShiXiongZhiDao/Snowfall)
- Gitee：[gitee.com/ShiXiongZhiDao/snowfall](https://gitee.com/ShiXiongZhiDao/snowfall)
- 微信公众号：**师兄知道**——与应用的「关于」页一致，更多好玩有趣等你来

<img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-official.png" width="560" alt="微信公众号二维码横幅">
