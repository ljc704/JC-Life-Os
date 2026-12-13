# JC Life OS — Google Sheets + Apps Script 部署指南

本資料夾包含 [Code.gs](./Code.gs)，負責管理全部資料表初始化、雙向 API 同步、`00_Gemini_Zone` 自動分發與中英文財經新聞 RSS 每小時排程。

## 五步驟完成後端部署（約 3 分鐘）

1. **建立私人 Google 試算表**
   - 在你的 Google Drive 新增一份試算表，命名為 `JC_Life_OS_DB`（**維持私人權限，切勿公開分享**）。

2. **貼入 Apps Script 程式碼**
   - 於試算表上方選單點選「**擴充功能 → Apps Script**」。
   - 將 [Code.gs](./Code.gs) 全部內容複製貼上並儲存（`Ctrl+S` / `Cmd+S`）。

3. **設定安全通關密語（絕不寫死在程式碼中）**
   - 點選 Apps Script 左側齒輪「**專案設定**」，捲到最下方「**指令碼屬性**」。
   - 點選「**新增指令碼屬性**」：
     - 屬性：`LIFE_OS_PASSPHRASE`
     - 值：你自訂的通關密語（建議英數混合，例：`my-secret-lifeos-2026`）
   - 點選「**儲存指令碼屬性**」。

4. **執行一鍵建表與定時排程**
   - 回到編輯器，在上方函式下拉選單依序選擇並點「**執行**」（首次執行請允許 Google 帳號授權）：
     1. `setupSheets`：自動建立 `00_Gemini_Zone` ～ `20_Habit_Logs` 全部工作表與欄位標題，並預填經濟日報、Yahoo 股市、CNBC、MarketWatch RSS 來源。
     2. `setupAllTriggers`：**一鍵啟用全部自動化排程**（每小時財經 RSS、每 15 分鐘 Gemini 專區分發、每日 07:30 晨間簡報、以及每 15 分鐘 S25+ 智慧背景提醒）。
     3. `fetchFinanceNewsRSS` / `sendMorningBriefing` *(選用)*：立刻測試抓取財經新聞或試寄一封晨間簡報。
   - **Samsung S25+ 背景通知設定（使用免費開源 `ntfy` App）**：
     1. 在 S25+ 的 Google Play 商店安裝免費的 **`ntfy`**（免帳號、無廣告）。
     2. 在 JC Life OS 網站「覆盤與系統 → S25+ 手機通知與智慧提醒設定」按「隨機產生私密頻道」並儲存。
     3. 在 `ntfy` App 點 `+` 訂閱同一組私密頻道名稱，並到 S25+ 系統設定將 `ntfy` 電池設為「不受限制」，即可享有 100% 準時的系統原生背景通知！

5. **部署為 Web App 並綁定至網站**
   - 點選右上角「**部署 → 新增部署作業**」→ 類型選「**網頁應用程式**」：
     - 執行身分：**我**
     - 誰可以存取：**所有人**（GitHub Pages 跨網域呼叫需要；後端每次請求都會強制驗證 `LIFE_OS_PASSPHRASE`）
   - 複製產生的 `https://script.google.com/macros/s/.../exec` 網址。
   - 開啟你的 JC Life OS 網站 → 進入「**覆盤與系統 → 同步設定與主題**」→ 貼上網址與通關密語 → 點「**儲存安全設定**」與「**立即測試同步**」。
   - 若想把網站目前的示範資料一次寫進剛建好的空白試算表，點「**上傳目前資料至試算表**」即可。
