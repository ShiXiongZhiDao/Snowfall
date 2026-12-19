<p align="center"><img src="assets/icon.png" alt="雪落圖示" width="72" height="72"></p>
<h1 align="center">雪落 Snowfall</h1>
<p align="center"><em>讓冬天，落在你的桌面。</em></p>
<p align="center"><strong>真實積雪落在每個視窗 · 聖誕模式一鍵開啟：雪球、雪人、燈串、聖誕樹、聖誕老人與可拆禮物</strong></p>
<p align="center"><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <strong>繁體中文</strong> · <a href="docs/PRODUCT.zh-TW.md">完整產品介紹</a></p>
<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-blue" alt="Windows 10/11 x64">
  <img src="https://img.shields.io/badge/docs-zh%20%C2%B7%20en-orange" alt="中英文文件">
  <img src="https://img.shields.io/badge/privacy-no%20telemetry-green" alt="無遙測">
</p>

<p align="center"><img src="docs/plows.webp" alt="暴風雪之後的虛構桌面：螢幕底部堆滿起伏的積雪，每個視窗上都有雪，四輛鏟雪車正在清雪" width="880"></p>

## ⬇️ 下載

Windows 10/11 x64。二選一：

| 形式 | 檔案 | 說明 | 下載 |
| --- | --- | --- | --- |
| 安裝版 | `Snowfall-Windows-x64-Setup-v<版本號>.exe` | 為目前使用者安裝；可在應用程式內從 GitHub Releases 檢查並安裝更新 | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |
| 可攜版 | `Snowfall-Windows-x64-Portable-v<版本號>.exe` | 免安裝直接執行；新版本需手動下載 | [GitHub Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) |

`<版本號>` 請以 [Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) 頁面為準。安裝檔未做 Authenticode 簽章，Windows SmartScreen 或防毒軟體可能會提示；請優先從官方管道下載。

國內網盤：[夸克網盤](https://pan.quark.cn/s/5bb8a73e20c6)（提取碼 PBUm）· [百度網盤](https://pan.baidu.com/s/1uJVV-1O7mm7NOP9Ddyoqcg)（提取碼 rjmv）。

雪落目前只發佈 Windows x64 官方版本。macOS 由上游 Frostline 專案支援；雪落原始碼保留了 macOS 建置設定，但尚未發佈官方 macOS 安裝檔。

## 🗄️ 它是什麼

雪落在你的視窗上，越積越厚。一輛紅色的小鏟雪車會開過來把它清掉。

雪落（Snowfall）是一款免費、開源的 Windows 桌面下雪應用程式：雪花落在每個開啟視窗的頂端，堆成鬆軟、起伏的雪簷，從視窗邊緣垂下來。雪會從圓角滑落，甩動視窗時被甩飛，滑鼠移過也會把雪撥開。每隔一陣子，一輛紅色小鏟雪車會出現在每個窗台，用鏟子推著雪一路向前，從視窗末端倒下去，避開下面的視窗。

雪落是 [Frostline](https://github.com/Yvsleyen00941/Frostline) 的下游發行版，由「師兄知道」維護與擴充。萬分感謝 **Yorben Vander Sleyen** 大佬開源！完整介紹見[產品介紹](docs/PRODUCT.zh-TW.md)。

## 🎄 聖誕模式

積雪是基礎，聖誕模式是疊在真實積雪上的玩法。它**預設關閉**，在 *聖誕* 分頁或系統匣選單裡一個開關就能開啟。開啟後可以：

<p align="center"><a href="docs/christmas-mode.mp4"><img src="docs/christmas-mode.webp" alt="雪落聖誕模式的動態預覽：雪花落在兩棵亮起的聖誕樹和燈串後方，聖誕老人帶著馴鹿和禮物飛過，暴風雪把桌面埋起來，紅色鏟雪車再來清雪" width="760"></a></p>
<p align="center"><em>▶ 循環動態預覽——點擊播放帶聲音的約 30 秒示範影片（MP4）。真實應用畫面，介面為簡體中文。</em></p>

- **從真實積雪裡滾雪球、拋雪球。** 在雪堆上按住拖曳，滾出的雪球會吃掉真實雪量並越滾越大；放開可留在原地，快速放開則拋出。雪球像撞球一樣碰撞，高速撞上視窗或地面會碎回積雪。
- **堆雪人。** 三個對齊、穩定停住的雪球會自動疊成雪人。
- **掛燈串。** 沿視窗、底部地面或桌面逐點掛起，四種預設配色或自訂顏色，還能調整燈泡大小、讓它們閃動。
- **種聖誕樹。** 單擊種下一棵盆栽聖誕樹，拖曳移位，滾輪可從 0.6× 縮放到 10×。
- **派聖誕老人。** 每塊螢幕一趟雪橇，灑下 6 個可以點開的禮物。
- **搭配聖誕資料夾。** 八種冬季資料夾圖示，一鍵恢復原樣。
- **只在本機。** 偏好儲存在 `snowfall-christmas.json`，裝飾不跨重新啟動保留，不增加任何連線請求。

## ✨ 核心功能

- **每個視窗都有自己的積雪。** 每個視窗頂端都逐列模擬：雪以自然坡度堆積，在前緣形成一團團圓潤的雪簷，在光下閃爍並投下柔和陰影。被前面視窗擋住的雪也會被擋住，和真實世界一樣。
- **卡片式面板。** 面板開啟後是一塊淺色 bento 看板：天氣主卡片帶即時積雪曲線，下面有鏟雪車、清雪、暫停、聖誕、資料夾裝扮與燈串配色磚。底部快捷列一鍵「埋桌面」「派鏟車」或開啟「設定與更新」；其他頁面由底部滑出，點擊應用程式圖示可進入「關於」。
- **聖誕模式按需開啟。** 預設關閉、一個開關、不增加連線請求；玩法詳見上面的「聖誕模式」章節。
- **雪會越積越厚，** 你離開電腦時積得更快。離開久了，霜會從螢幕四角慢慢爬進來。
- **鏟雪車。** 預設每小時來一次（可在面板調整為 15 分鐘到 3 小時），也可以隨時點「派出鏟雪車」：一輛紅色小鏟雪車會開過每個窗台，推著一大堆真實的雪，鏟子揚起雪粉，排氣管冒著煙，最後把雪堆推出視窗末端，避開下面的視窗；遇到遠超過鏟刀高度的厚雪，會順著鏟刀前方削成平滑斜坡，而不是切出一道平牆。
- **把桌面埋起來。** 20 秒暴風雪：螢幕被雪填滿，底部堆起厚厚的積雪，四角結滿霜；積雪會一直留著，直到你派出鏟雪車或等到下一次定時清掃。
- **可以玩。** 用滑鼠劃過窗台上的雪，雪會飛起來；甩動視窗，雪會被甩掉；雪花會繞著滑鼠打轉。
- **清除與暫停。** 讓積雪全部融化，或暫停降雪 15 分鐘、1 小時或到明天早上。
- **每塊螢幕。** 每塊螢幕一個雪層，插拔螢幕時自動跟隨。
- **三語即時切換。** 简体中文、繁體中文和 English；在 *設定 → 語言* 切換後，整個介面、系統匣選單與原生對話框立即生效，不必重新啟動。
- **軟體更新與關於分頁。** Windows 安裝版從 GitHub Releases 檢查簽章更新，只有你確認後才下載與安裝；「關於」分頁集中展示作者的官網、GitHub、Gitee、微信公眾號橫幅和預設收起的支持作者區域。

## 🖼️ 介面截圖

下雪一刻鐘之後，以及 20 秒的暴風雪。圖中的視窗是虛構的桌面；雪、鏟雪車和資料夾圖示是應用程式自己繪製的原創素材。

| 下雪一刻鐘之後 | 把桌面埋起來 |
| --- | --- |
| ![視窗頂端積著雪，螢幕四角結了霜](docs/cozy.webp) | ![暴風雪中，螢幕底部堆起厚厚的積雪](docs/blizzard.webp) |

實機截圖——真實應用程式畫面，介面為簡體中文。

| 聖誕老人飛過雪夜桌面 | 鏟雪車清理積雪 |
| --- | --- |
| ![聖誕老人與馴鹿飛過燈串和聖誕樹，兩個視窗頂端與螢幕底部積著雪，旁邊開啟著簡體中文的雪落 README](docs/screenshot-snow.webp) | ![紅色鏟雪車沿窗台和螢幕底部清理厚積雪，周圍掛著燈串、擺著聖誕樹，簡體中文的雪落 README 開啟著](docs/screenshot-plows.webp) |

## 🚀 快速開始

1. **安裝並啟動。** 執行 `Snowfall-Windows-x64-Setup-v<版本號>.exe`，或直接開啟可攜版 `.exe`。雪會出現在每塊螢幕上，應用程式駐留在通知區域。
2. **開啟面板。** 點擊通知區域的雪花圖示；頂端開關可以關閉或開啟降雪。
3. **試試天氣操作。**「把桌面埋起來」開始一場暴風雪，「派出鏟雪車」清掃每個窗台，「清除積雪」讓雪融化，「暫停降雪」可暫停 15 分鐘、1 小時或到明天早上。
4. **試試聖誕模式。** 開啟「聖誕」分頁（或在系統匣選單勾選「聖誕模式」）開啟；玩法見上面的「聖誕模式」章節。不開啟就一直關閉。
5. **依喜好調整。** 在「資料夾」分頁給資料夾換上八種冬季樣式，在「設定」分頁調整畫質、切換語言或開關「開機時啟動」。

完整步驟：[繁體中文使用手冊](docs/USER_GUIDE.zh-TW.md) · [简体中文用户教程](docs/USER_GUIDE.zh-CN.md) · [English user guide](docs/USER_GUIDE.en-US.md)。

## ⚡ 刻意做得流暢

所有畫面都由 WebGL2 繪製在每塊螢幕上一塊透明、滑鼠可穿透的覆蓋層裡。

- 先把螢幕上的視窗畫進深度緩衝區，所以視窗後面的雪會被自動遮住，不需要逐像素計算。
- 積雪是帶有專用著色器的三角形帶：抗鋸齒的雪殼、靠近窗台邊緣的藍色陰影、粉狀顆粒、閃光與接觸陰影。
- 雪花、雪團、雪粉、尾氣和鏟雪車都是來自同一張紋理圖集的實例化精靈，這張圖集由應用程式在啟動時自己繪製，沒有需要縮放的圖片檔案。
- 三層雪花：遠處的落在視窗後面，中間層落下並堆成積雪，大而柔軟的近處雪花只在暴風雪時出現。

它以螢幕的完整更新率執行，沒有東西要畫時就會休眠。*設定 → 畫質* 提供「極致」（完整更新率）、「均衡」（60 幀，Windows 預設）與「省電」（30 幀，雪量更輕）。

雪落只讀取開啟視窗的位置與大小，讓雪知道該落在哪裡；不讀取視窗內容。

## ⚠️ 你需要知道的事

- **目前官方版本只提供 Windows x64。** macOS 由上游 Frostline 專案支援，但雪落尚未發佈 macOS 安裝檔。Windows 10、混合縮放比例與多螢幕等情境仍在持續驗證中；遇到異常可以透過下方專案入口回報。
- **安裝檔未做 Authenticode 簽章。** SmartScreen 或防毒軟體可能會提示；請只從官方 Releases 頁面下載。更新清單另行簽章，應用程式會在更新下載前驗證。
- **應用程式內更新只屬於 Windows 安裝版。** 可攜版不會自行更新，只提供一個開啟發佈頁的按鈕，由你手動下載新版本。
- **隱私很簡單。** 不需要帳號，不傳送遙測資料，不上傳檔案。
- **聖誕模式可選且只在本機。** 不開啟就一直關閉；偏好單獨儲存在 `snowfall-christmas.json`，裝飾本身不會跨重新啟動保留，也不會發出任何連線請求。
- **雪落與 Frostline 彼此獨立。** 它使用獨立的軟體身分，不讀取也不遷移舊版 Frostline 設定。只有「關於」分頁和本文件中的上游署名提到 Frostline。

## 🔧 自行建置

需要 Node.js 22.12 或更高版本。

```bash
npm install
npm start                # 執行應用程式
npm run dev              # 附開發日誌；面板保持開啟
npm run check:snowfall   # 公開邊界、翻譯與上游邊界檢查
npm test                 # 單元測試
npm run dist:win         # Windows 安裝版 + 可攜版，輸出到 dist/
```

`npm run dist:win` 需要 Windows 主機。`package.json` 保留了與上游一致的 macOS 建置設定，但尚未發佈官方 macOS 安裝檔。

畫面開發輔助腳本在 `dev/`：執行 `python3 dev/serve.py 5318`，開啟 `http://localhost:5318/dev/harness.html` 可以在可拖曳的假視窗上看雪層，開啟 `dev/panel.html` 可以預覽面板。更多說明見[產品介紹](docs/PRODUCT.zh-TW.md)。

## 🔗 作者的其他開源專案

| 專案 | 簡介 |
| --- | --- |
| [FlipClock](https://github.com/ShiXiongZhiDao/FlipClock) | Windows 機械翻頁時鐘，同一個程式還能註冊為真正的 `.scr` 螢幕保護程式；支援自訂主題、字型與常駐系統匣的設定視窗。 |
| [PrivateVault](https://github.com/ShiXiongZhiDao/PrivateVault) | 本機優先的加密數位保險箱，集中存放檔案、照片與影片，支援就地預覽與可攜帶的單一檔案 `.pvault` 容器。 |
| [ShiTab](https://github.com/ShiXiongZhiDao/ShiTab) | 注重隱私的瀏覽器分頁管理擴充套件：一鍵收納目前視窗的分頁到本機群組，再一鍵還原，也可選用自己的 WebDAV 目錄同步。 |

## 📄 授權

**MIT**，完整條款見 [LICENSE](LICENSE)。雪落基於 Yorben Vander Sleyen 創作的 [Frostline](https://github.com/Yvsleyen00941/Frostline)，由「師兄知道」維護與擴充；`LICENSE` 保留了上游版權與授權聲明。

## ☕ 贊助作者

不影響任何功能。收款碼從公開圖片儲存庫載入，不隨安裝檔發佈。

| 支付寶 | 微信讚賞 |
| --- | --- |
| <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/alipay.png" width="150" alt="支付寶收款碼"> | <img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-pay.png" width="150" alt="微信讚賞收款碼"> |

## 📮 聯絡

- 官網：[shixiongzhidao.cn](https://shixiongzhidao.cn)
- GitHub：[github.com/ShiXiongZhiDao/Snowfall](https://github.com/ShiXiongZhiDao/Snowfall)
- Gitee：[gitee.com/ShiXiongZhiDao/snowfall](https://gitee.com/ShiXiongZhiDao/snowfall)
- 微信公眾號：**師兄知道**——與應用程式的「關於」分頁一致，更多好玩有趣等你來

<img src="https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/wechat-official.png" width="560" alt="微信公眾號二維碼橫幅">
