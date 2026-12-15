<p align="center"><img src="assets/icon.png" alt="雪落圖示" width="72" height="72"></p>
<h1 align="center">雪落 Snowfall</h1>
<p align="center"><em>讓冬天，落在你的桌面。</em></p>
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

`<版本號>` 請以 [Releases](https://github.com/ShiXiongZhiDao/Snowfall/releases/latest) 頁面為準。安裝檔未做 Authenticode 簽章，Windows SmartScreen 或防毒軟體可能會提示；請只從官方 Releases 頁面下載。

雪落目前只發佈 Windows x64 官方版本。macOS 由上游 Frostline 專案支援；雪落原始碼保留了 macOS 建置設定，但尚未發佈官方 macOS 安裝檔。

## 🗄️ 它是什麼

雪落在你的視窗上，越積越厚。一輛紅色的小鏟雪車會開過來把它清掉。

雪落（Snowfall）是一款免費、開源的 Windows 桌面下雪應用程式：雪花落在每個開啟視窗的頂端，堆成鬆軟、起伏的雪簷，從視窗邊緣垂下來。雪會從圓角滑落，甩動視窗時被甩飛，滑鼠移過也會把雪撥開。每隔一陣子，一輛紅色小鏟雪車會出現在每個窗台，用鏟子推著雪一路向前，從視窗末端倒下去，避開下面的視窗。

雪落是 [Frostline](https://github.com/Yvsleyen00941/Frostline) 的下游發行版，由「師兄知道」維護與擴充。萬分感謝 **Yorben Vander Sleyen** 大佬開源！完整介紹見[產品介紹](docs/PRODUCT.zh-TW.md)。

## ✨ 核心功能

- **每個視窗都有自己的積雪。** 每個視窗頂端都逐列模擬：雪以自然坡度堆積，在前緣形成一團團圓潤的雪簷，在光下閃爍並投下柔和陰影。被前面視窗擋住的雪也會被擋住，和真實世界一樣。
- **雪會越積越厚，** 你離開電腦時積得更快。離開久了，霜會從螢幕四角慢慢爬進來。
- **鏟雪車。** 預設每小時來一次（可在面板調整為 15 分鐘到 3 小時），也可以隨時點「派出鏟雪車」：一輛紅色小鏟雪車會開過每個窗台，推著一大堆真實的雪，鏟子揚起雪粉，排氣管冒著煙，最後把雪堆推出視窗末端，避開下面的視窗。
- **把桌面埋起來。** 20 秒暴風雪：螢幕被雪填滿，底部堆起厚厚的積雪，四角結滿霜；接著鏟雪車開進來，還有一輛大車負責清理地面。
- **可以玩。** 用滑鼠劃過窗台上的雪，雪會飛起來；甩動視窗，雪會被甩掉；雪花會繞著滑鼠打轉。
- **清除與暫停。** 讓積雪全部融化，或暫停降雪 15 分鐘、1 小時或到明天早上。
- **聖誕資料夾。** 給資料夾換上冬季圖示，共八種樣式：雪帽、彩燈、禮物包裝、小木屋、冰霜、常青樹、拐杖糖和薑餅。一鍵恢復原本的圖示。
- **每塊螢幕。** 每塊螢幕一個雪層，插拔螢幕時自動跟隨。
- **三語即時切換。** 简体中文、繁體中文和 English；在 *設定 → 語言* 切換後，整個介面、系統匣選單與原生對話框立即生效，不必重新啟動。
- **軟體更新與關於分頁。** Windows 安裝版從 GitHub Releases 檢查簽章更新，只有你確認後才下載與安裝；「關於」分頁集中展示作者的官網、GitHub、Gitee、微信公眾號橫幅和預設收起的支持作者區域。

## 🖼️ 介面截圖

下雪一刻鐘之後，以及 20 秒的暴風雪。圖中的視窗是虛構的桌面；雪、鏟雪車和資料夾圖示是應用程式自己繪製的原創素材。

| 下雪一刻鐘之後 | 把桌面埋起來 |
| --- | --- |
| ![視窗頂端積著雪，螢幕四角結了霜](docs/cozy.webp) | ![暴風雪中，螢幕底部堆起厚厚的積雪](docs/blizzard.webp) |

## 🚀 快速開始

1. **安裝並啟動。** 執行 `Snowfall-Windows-x64-Setup-v<版本號>.exe`，或直接開啟可攜版 `.exe`。雪會出現在每塊螢幕上，應用程式駐留在通知區域。
2. **開啟面板。** 點擊通知區域的雪花圖示；頂端開關可以關閉或開啟降雪。
3. **試試天氣操作。**「把桌面埋起來」開始一場暴風雪，「派出鏟雪車」清掃每個窗台，「清除積雪」讓雪融化，「暫停降雪」可暫停 15 分鐘、1 小時或到明天早上。
4. **依喜好調整。** 在「資料夾」分頁給資料夾換上八種冬季樣式，在「設定」分頁調整畫質、切換語言或開關「開機時啟動」。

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
