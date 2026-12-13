# JC Life OS｜個人生活管理系統

一套可部署於 **GitHub Pages**、以 **Google Sheets + Google Apps Script** 作為私人雲端資料庫與自動化排程後端的個人生活管理系統（RWD + PWA）。

## 核心特色

- **低飽和暖米白紙感設計**（支援深色護眼模式與極簡黑白灰切換）
- **完整 14 大生活與學習模組**：今日總覽、日曆排程（含 Gemini 專區同步池）、四象限待辦、專案看板與甘特圖、課業複習矩陣與 GPA 試算、升學與研究、閱讀與佳句、中英文財經新聞與生字本、個人淨值趨勢（現金／台股／美股）、程式與量化日誌、置頂倒數與戒除計時、運動訓練與身體警示、生活交通與打包清單、覆盤統計與系統設定
- **常駐專注白噪音播放器**：採用 Web Audio API 即時合成暖木白噪／窗外微雨／書房低噪與 25 分鐘番茄鐘，切換分頁不斷線
- **零手動複製的 Gemini 專區（`00_Gemini_Zone`）**：Gemini 將行程、待辦、子任務或佳句寫入試算表後，系統自動解析分發
- **安全隔離**：程式碼中絕不寫死試算表網址與金鑰；憑證僅存於裝置瀏覽器的 `localStorage`，並於 Apps Script 後端強制驗證 `LIFE_OS_PASSPHRASE`

## 快速開始

### 1. 本機開發
```bash
npm install
npm run dev
```

### 2. 建置 Google Sheets + Apps Script 後端
請參考 [apps-script/README.md](./apps-script/README.md) 與 [apps-script/Code.gs](./apps-script/Code.gs)，5 步驟即可完成一鍵建表、通關密語驗證、Gemini 專區自動分發與每小時中英文財經 RSS 排程。

### 3. GitHub Pages 自動部署
本倉庫已內建 `.github/workflows/deploy.yml`：推送至 `main` 分支後會自動建置並部署至 GitHub Pages（在倉庫 Settings → Pages → Source 選擇 **GitHub Actions** 即可啟用）。
