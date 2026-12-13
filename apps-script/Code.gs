/**
 * ============================================================================
 * JC Life OS — Google Sheets + Google Apps Script 後端（雙向同步 & 自動排程）
 * ============================================================================
 *
 * 【首次部署步驟】
 * 1. 建立一份私人 Google 試算表（例：JC_Life_OS_DB）
 * 2. 點選上方選單「擴充功能 → Apps Script」，將本檔案完整貼入 Code.gs 並儲存
 * 3. 在 Apps Script 左側「專案設定 → 指令碼屬性」新增一筆屬性：
 *      屬性名稱：LIFE_OS_PASSPHRASE
 *      值：你自訂的通關密語（請與網頁前端設定的值完全一致）
 * 4. 在編輯器上方函式下拉選單執行：
 *      (a) setupSheets            -> 一鍵建立全部工作表與欄位標題 + 預設 RSS 來源
 *      (b) setupHourlyRssTrigger  -> 建立每小時自動抓取中英文財經 RSS 排程
 *      (c) fetchFinanceNewsRSS    -> （選用）立刻先抓一次財經新聞測試
 * 5. 點選右上角「部署 → 新增部署作業 → 網頁應用程式」：
 *      - 執行身分：我
 *      - 誰可以存取：所有人（安全性由 LIFE_OS_PASSPHRASE 每次讀寫強制驗證）
 * 6. 複製產生的「網頁應用程式網址 (.../exec)」，貼到 JC Life OS 網站的
 *    「覆盤與系統 → 同步設定與主題」，輸入通關密語並儲存即可開始雙向同步！
 */

const PASSPHRASE_PROP_KEY = 'LIFE_OS_PASSPHRASE';
const MAX_NEWS_ROWS = 150;

/**
 * 所有工作表名稱與前端 JSON 鍵名對照表
 */
const SHEET_SCHEMAS = {
  geminiZone: {
    name: '00_Gemini_Zone',
    headers: ['id', 'target_module', 'payload_type', 'content', 'status', 'created_at'],
  },
  calendar: {
    name: '01_Calendar',
    headers: ['id', 'title', 'date', 'start_time', 'end_time', 'category', 'is_recurring', 'notes'],
    booleans: ['is_recurring'],
  },
  scheduleBase: {
    name: '02_Schedule_Base',
    headers: ['id', 'day_of_week', 'period', 'start_time', 'end_time', 'course_name', 'room', 'instructor'],
    numbers: ['day_of_week'],
  },
  tasks: {
    name: '03_Tasks',
    headers: ['id', 'title', 'status', 'due_date', 'target', 'created_at', 'completed_at'],
  },
  projects: {
    name: '04_Projects',
    headers: ['id', 'title', 'category', 'status', 'start_date', 'end_date', 'progress'],
    numbers: ['progress'],
  },
  subtasks: {
    name: '05_Subtasks',
    headers: ['id', 'project_id', 'title', 'is_done', 'sort_order'],
    booleans: ['is_done'],
    numbers: ['sort_order'],
  },
  studyMatrix: {
    name: '06_Study_Matrix',
    headers: ['id', 'course', 'chapter', 'read_1', 'read_2', 'past_exam', 'mock_exam', 'notes'],
    booleans: ['read_1', 'read_2', 'past_exam', 'mock_exam'],
  },
  grades: {
    name: '07_Grades_GPA',
    headers: ['id', 'semester', 'course', 'credits', 'score', 'is_required'],
    numbers: ['credits', 'score'],
    booleans: ['is_required'],
  },
  gradResearch: {
    name: '08_Grad_Research',
    headers: ['id', 'track', 'milestone', 'target_date', 'status', 'notes'],
  },
  books: {
    name: '09_Books',
    headers: ['id', 'title', 'status', 'current_page', 'total_pages', 'updated_at'],
    numbers: ['current_page', 'total_pages'],
  },
  quotes: {
    name: '10_Quotes',
    headers: ['id', 'quote', 'source', 'tag'],
  },
  financeNews: {
    name: '11_Finance_News',
    headers: ['id', 'lang', 'source', 'title', 'summary', 'url', 'published_at'],
  },
  vocab: {
    name: '12_Vocab',
    headers: ['id', 'word', 'meaning', 'context', 'created_at'],
  },
  netWorth: {
    name: '13_NetWorth',
    headers: ['month', 'cash', 'tw_stock', 'us_stock', 'total', 'notes'],
    numbers: ['cash', 'tw_stock', 'us_stock', 'total'],
  },
  watchlist: {
    name: '14_Watchlist',
    headers: ['id', 'ticker', 'market', 'name', 'target_price', 'thesis'],
  },
  dividends: {
    name: '14_Dividends',
    headers: ['id', 'date', 'ticker', 'name', 'market', 'amount_twd'],
    numbers: ['amount_twd'],
  },
  quantDev: {
    name: '15_Quant_Dev',
    headers: ['id', 'area', 'title', 'status', 'log_notes', 'code_snippet', 'updated_at'],
  },
  counters: {
    name: '16_Counters',
    headers: ['id', 'type', 'title', 'target_date', 'pinned', 'notes'],
    booleans: ['pinned'],
  },
  sportsLife: {
    name: '17_Sports_Life',
    headers: ['id', 'domain', 'title', 'value_or_date', 'status', 'notes'],
  },
  systemConfig: {
    name: '18_System_Config',
    headers: ['key', 'value', 'description'],
  },
  habits: {
    name: '19_Habits',
    headers: ['id', 'title', 'category', 'active', 'created_at'],
    booleans: ['active'],
  },
  habitLogs: {
    name: '20_Habit_Logs',
    headers: ['id', 'habit_id', 'date', 'done'],
    booleans: ['done'],
  },
};

const DEFAULT_RSS_CONFIG = [
  ['rss_zh_udn', 'https://money.udn.com/rssfeed/news/1001/5591', 'ZH|經濟日報'],
  ['rss_zh_yahoo', 'https://tw.stock.yahoo.com/rss', 'ZH|Yahoo 股市'],
  ['rss_en_cnbc', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', 'EN|CNBC'],
  ['rss_en_mw', 'https://feeds.content.dowjones.io/public/rss/mw_topstories', 'EN|MarketWatch'],
];

/* ============================================================================
 * 1. 一鍵初始化試算表 & 定時觸發器
 * ========================================================================== */

/**
 * 執行一次即可建立全部工作表與標題列，並寫入預設財經 RSS 清單
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const keys = Object.keys(SHEET_SCHEMAS);

  keys.forEach((key) => {
    const schema = SHEET_SCHEMAS[key];
    let sheet = ss.getSheetByName(schema.name);
    if (!sheet) {
      sheet = ss.insertSheet(schema.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(schema.headers);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, schema.headers.length).setFontWeight('bold');
    }
  });

  // 寫入預設 RSS 設定（若 18_System_Config 只有標題列）
  const configSheet = ss.getSheetByName(SHEET_SCHEMAS.systemConfig.name);
  if (configSheet && configSheet.getLastRow() <= 1) {
    DEFAULT_RSS_CONFIG.forEach((row) => configSheet.appendRow(row));
  }

  Logger.log('JC Life OS 所有工作表初始化完成！');
}

/**
 * 建立每小時自動抓取中英文財經新聞 RSS 與每 15 分鐘檢查 Gemini 專區的排程
 */
function setupHourlyRssTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    const fn = t.getHandlerFunction();
    if (fn === 'fetchFinanceNewsRSS' || fn === 'processGeminiZone') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('fetchFinanceNewsRSS').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('processGeminiZone').timeBased().everyMinutes(15).create();
  Logger.log('已建立每小時 RSS 排程與每 15 分鐘 Gemini 專區自動分發排程！');
}

/**
 * 建立每日早上 07:30（台灣時間）自動發送晨間簡報（Gmail / Telegram）的排程
 */
function setupMorningBriefingTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (t.getHandlerFunction() === 'sendMorningBriefing') {
      ScriptApp.deleteTrigger(t);
    }
  });

  const cfgMap = readConfigMap_();
  const hour = Math.max(0, Math.min(23, Number(cfgMap['briefing_hour']) || 7));

  ScriptApp.newTrigger('sendMorningBriefing')
    .timeBased()
    .inTimezone('Asia/Taipei')
    .atHour(hour)
    .nearMinute(30)
    .everyDays(1)
    .create();

  Logger.log('已建立每日 ' + hour + ':30（台灣時間）晨間簡報自動推播排程！');
}

/**
 * 建立每 15 分鐘自動檢查「行程／課前提醒、到期預警、晚間微習慣未打卡」的智慧通知排程
 */
function setupNotificationTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (t.getHandlerFunction() === 'checkUpcomingReminders') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('checkUpcomingReminders').timeBased().everyMinutes(15).create();
  Logger.log('已建立每 15 分鐘智慧背景提醒排程（支援 ntfy / Telegram）！');
}

/**
 * 一鍵啟用全部背景排程（RSS 每小時 + Gemini 每 15 分 + 晨間簡報 07:30 + 智慧提醒每 15 分）
 */
function setupAllTriggers() {
  setupHourlyRssTrigger();
  setupMorningBriefingTrigger();
  setupNotificationTriggers();
  Logger.log('JC Life OS 全部自動化排程已啟用完成！');
}

/* ============================================================================
 * 2. 安全驗證（通關密語）
 * ========================================================================== */

function verifyPassphrase_(incoming) {
  const expected = PropertiesService.getScriptProperties().getProperty(PASSPHRASE_PROP_KEY);
  if (!expected) {
    return {
      ok: false,
      message: '後端尚未設定指令碼屬性 LIFE_OS_PASSPHRASE，請至 Apps Script 專案設定新增。',
    };
  }
  if (!incoming || String(incoming).trim() !== String(expected).trim()) {
    return { ok: false, message: '通關密語錯誤，已拒絕存取。' };
  }
  return { ok: true };
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/* ============================================================================
 * 3. Web App HTTP 入口：doGet（讀取） & doPost（寫入）
 * ========================================================================== */

function doGet(e) {
  const params = (e && e.parameter) || {};
  const auth = verifyPassphrase_(params.passphrase);
  if (!auth.ok) {
    return jsonOutput_({ ok: false, message: auth.message });
  }

  const action = params.action || 'read_all';

  try {
    if (action === 'ping') {
      return jsonOutput_({
        ok: true,
        message: 'JC Life OS Apps Script 連線成功！',
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'fetch_rss') {
      const added = fetchFinanceNewsRSS();
      const news = readSheetAsObjects_('financeNews');
      return jsonOutput_({
        ok: true,
        message: `RSS 更新完成，新增 ${added} 則不重複快訊。`,
        added,
        data: { financeNews: news },
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'send_briefing_now') {
      const report = sendMorningBriefing();
      return jsonOutput_({
        ok: report.ok,
        message: report.message,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'test_push_notification') {
      const res = sendPushNotification_(
        '🔔 JC Life OS 手機推播測試成功',
        '你的 Samsung S25+ 已連線背景推播！行程前提醒、死線預警與晚間微習慣防斷鏈都會準時送達。',
        { tags: ['bell', 'white_check_mark'], priority: 4 }
      );
      return jsonOutput_({
        ok: res.ok,
        message: res.message,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'ai_status') {
      const props = PropertiesService.getScriptProperties();
      const apiKey = (props.getProperty('GEMINI_API_KEY') || '').trim();
      const model = (props.getProperty('GEMINI_MODEL') || 'gemini-3.5-flash-lite').trim();
      return jsonOutput_({
        ok: true,
        configured: Boolean(apiKey),
        model,
        message: apiKey
          ? `站內 Gemini AI 已就緒（模型：${model}）`
          : '尚未在 Apps Script 指令碼屬性設定 GEMINI_API_KEY',
        syncedAt: formatNowTaipei_(),
      });
    }

    // 每次讀取全站資料前，自動解析 00_Gemini_Zone 的 pending 項目
    const geminiSyncedCount = processGeminiZone();
    const allData = readAllData_();

    return jsonOutput_({
      ok: true,
      message:
        geminiSyncedCount > 0
          ? `同步完成，並從 00_Gemini_Zone 自動歸類 ${geminiSyncedCount} 筆新資料。`
          : '同步完成',
      geminiSyncedCount,
      data: allData,
      syncedAt: formatNowTaipei_(),
    });
  } catch (err) {
    return jsonOutput_({
      ok: false,
      message: '讀取失敗：' + (err && err.message ? err.message : String(err)),
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);

    const auth = verifyPassphrase_(body.passphrase);
    if (!auth.ok) {
      return jsonOutput_({ ok: false, message: auth.message });
    }

    const action = body.action || 'upsert_sheet';

    // AI 對話不需要鎖定試算表，直接呼叫 Gemini API 並回傳結構化修改提案
    if (action === 'ai_chat') {
      return jsonOutput_(handleAiChat_(body));
    }

    hasLock = lock.tryLock(15000);
    if (!hasLock) {
      return jsonOutput_({ ok: false, message: '試算表忙碌中，系統稍後將自動重試。' });
    }

    if (action === 'upsert_sheets') {
      const sheetsMap = body.sheets || {};
      const updatedNames = [];
      Object.keys(sheetsMap).forEach((key) => {
        if (SHEET_SCHEMAS[key] && Array.isArray(sheetsMap[key])) {
          writeObjectsToSheet_(key, sheetsMap[key]);
          updatedNames.push(SHEET_SCHEMAS[key].name);
        }
      });
      return jsonOutput_({
        ok: true,
        message: `已自動同步 ${updatedNames.length} 張工作表`,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'upsert_sheet') {
      const key = body.sheetKey;
      const rows = body.rows;
      if (!SHEET_SCHEMAS[key] || !Array.isArray(rows)) {
        return jsonOutput_({ ok: false, message: `無效的資料表鍵名或資料格式：${key}` });
      }
      writeObjectsToSheet_(key, rows);
      return jsonOutput_({
        ok: true,
        message: `已同步寫入 ${SHEET_SCHEMAS[key].name}`,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'sync_all') {
      const fullData = body.data || {};
      let updatedCount = 0;
      Object.keys(SHEET_SCHEMAS).forEach((key) => {
        if (Array.isArray(fullData[key])) {
          writeObjectsToSheet_(key, fullData[key]);
          updatedCount++;
        }
      });
      return jsonOutput_({
        ok: true,
        message: `已將完整資料寫入 ${updatedCount} 張工作表`,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'gemini_ingest') {
      const items = Array.isArray(body.items) ? body.items : [body.item || body];
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName(SHEET_SCHEMAS.geminiZone.name);
      items.forEach((it) => {
        const contentStr =
          typeof it.content === 'string' ? it.content : JSON.stringify(it.content || {});
        sheet.appendRow([
          it.id || 'gm_' + Date.now(),
          it.target_module || 'tasks',
          it.payload_type || 'task',
          contentStr,
          'pending',
          formatNowTaipei_(),
        ]);
      });
      const processed = processGeminiZone();
      return jsonOutput_({
        ok: true,
        message: `已接收並自動分發 ${processed} 筆 Gemini 資料`,
        syncedAt: formatNowTaipei_(),
      });
    }

    if (action === 'fetch_rss') {
      const added = fetchFinanceNewsRSS();
      return jsonOutput_({
        ok: true,
        message: `RSS 更新完成，新增 ${added} 則快訊`,
        added,
        data: { financeNews: readSheetAsObjects_('financeNews') },
        syncedAt: formatNowTaipei_(),
      });
    }

    return jsonOutput_({ ok: false, message: `未知的 action：${action}` });
  } catch (err) {
    return jsonOutput_({
      ok: false,
      message: '寫入失敗：' + (err && err.message ? err.message : String(err)),
    });
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}

/* ============================================================================
 * 4. Gemini 專區自動解析與分發（00_Gemini_Zone）
 * ========================================================================== */

function processGeminiZone() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SCHEMAS.geminiZone.name);
  if (!sheet || sheet.getLastRow() <= 1) return 0;

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idxTarget = headers.indexOf('target_module');
  const idxType = headers.indexOf('payload_type');
  const idxContent = headers.indexOf('content');
  const idxStatus = headers.indexOf('status');

  const today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  let syncedCount = 0;

  for (let r = 1; r < values.length; r++) {
    const status = String(values[r][idxStatus] || '').trim().toLowerCase();
    if (status !== 'pending') continue;

    const target = String(values[r][idxTarget] || '').trim().toLowerCase();
    const payloadType = String(values[r][idxType] || '').trim().toLowerCase();
    const rawContent = String(values[r][idxContent] || '').trim();
    if (!rawContent) continue;

    let parsed = null;
    try {
      parsed = JSON.parse(rawContent);
    } catch (_) {
      parsed = null;
    }

    if (target === 'calendar' || payloadType === 'event') {
      const calSheet = ss.getSheetByName(SHEET_SCHEMAS.calendar.name);
      const p = parsed || { title: rawContent };
      calSheet.appendRow([
        'cal_' + Date.now() + '_' + r,
        p.title || 'Gemini 匯入行程',
        p.date || today,
        p.start_time || '09:00',
        p.end_time || '10:00',
        p.category || '一般',
        Boolean(p.is_recurring),
        p.notes || '來自 00_Gemini_Zone',
      ]);
    } else if (target === 'subtasks' || payloadType === 'subtask_list') {
      const subSheet = ss.getSheetByName(SHEET_SCHEMAS.subtasks.name);
      const projects = readSheetAsObjects_('projects');
      const p = parsed || { project_title: '', items: [rawContent] };
      const needle = String(p.project_title || '').trim().toLowerCase();
      const matched = needle
        ? projects.find((pr) => {
            const hay = String(pr.title || '').trim().toLowerCase();
            return hay && (hay.includes(needle) || needle.includes(hay));
          })
        : null;
      const projectId = (matched && matched.id) || (projects[0] && projects[0].id) || 'prj_1';
      const list = Array.isArray(p.items) ? p.items : [rawContent];
      list.forEach((itemTitle, idx) => {
        subSheet.appendRow([
          'sub_' + Date.now() + '_' + r + '_' + idx,
          projectId,
          String(itemTitle),
          false,
          100 + idx,
        ]);
      });
    } else if (target === 'books' || payloadType === 'book') {
      const bookSheet = ss.getSheetByName(SHEET_SCHEMAS.books.name);
      const p = parsed || { title: rawContent };
      bookSheet.appendRow([
        'b_' + Date.now() + '_' + r,
        p.title || rawContent,
        p.status || 'want',
        Number(p.current_page || 0),
        Number(p.total_pages || 300),
        today,
      ]);
    } else if (target === 'quotes' || payloadType === 'quote') {
      const quoteSheet = ss.getSheetByName(SHEET_SCHEMAS.quotes.name);
      const p = parsed || { quote: rawContent };
      quoteSheet.appendRow([
        'q_' + Date.now() + '_' + r,
        p.quote || rawContent,
        p.source || 'Gemini 摘錄',
        p.tag || '摘錄',
      ]);
    } else {
      // 預設歸入 03_Tasks
      const taskSheet = ss.getSheetByName(SHEET_SCHEMAS.tasks.name);
      const p = parsed || { title: rawContent };
      taskSheet.appendRow([
        't_' + Date.now() + '_' + r,
        p.title || rawContent,
        p.status || 'inbox',
        p.due_date || '',
        p.target || 'Gemini',
        today,
        '',
      ]);
    }

    sheet.getRange(r + 1, idxStatus + 1).setValue('synced');
    syncedCount++;
  }

  return syncedCount;
}

/* ============================================================================
 * 5. 中英文財經新聞 RSS 自動抓取與去重（11_Finance_News）
 * ========================================================================== */

function fetchFinanceNewsRSS() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const configRows = readSheetAsObjects_('systemConfig').filter((r) =>
    String(r.key || '').startsWith('rss_')
  );
  const newsSheet = ss.getSheetByName(SHEET_SCHEMAS.financeNews.name);
  if (!newsSheet) return 0;

  const existing = readSheetAsObjects_('financeNews');
  const seenKeys = new Set();
  existing.forEach((item) => {
    if (item.url) seenKeys.add(String(item.url).trim());
    if (item.title) seenKeys.add(String(item.title).trim());
  });

  const newRows = [];

  configRows.forEach((cfg, feedIdx) => {
    const feedUrl = String(cfg.value || '').trim();
    if (!feedUrl) return;

    const descParts = String(cfg.description || 'EN|RSS').split('|');
    const cfgLang = String(descParts[0] || '').trim().toUpperCase();
    const defaultLang = cfgLang === 'ZH' || String(cfg.key || '').toLowerCase().includes('_zh') ? 'ZH' : 'EN';
    const source = String(descParts[1] || descParts[0] || cfg.key).trim();

    try {
      const res = UrlFetchApp.fetch(feedUrl, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { 'User-Agent': 'JC-Life-OS-RSS/1.0' },
      });
      if (res.getResponseCode() !== 200) return;

      const xml = XmlService.parse(res.getContentText());
      const root = xml.getRootElement();
      const channel = root.getChild('channel');
      const items = channel ? channel.getChildren('item') : root.getChildren('entry');

      items.slice(0, 8).forEach((el, idx) => {
        const title = cleanText_(getChildText_(el, 'title'));
        const link = getLink_(el);
        const summary = cleanText_(
          getChildText_(el, 'description') || getChildText_(el, 'summary')
        ).slice(0, 180);
        const pubRaw =
          getChildText_(el, 'pubDate') ||
          getChildText_(el, 'updated') ||
          getChildText_(el, 'published');
        const publishedAt = formatFeedDate_(pubRaw);

        if (!title || seenKeys.has(title) || (link && seenKeys.has(link))) return;
        seenKeys.add(title);
        if (link) seenKeys.add(link);

        const detectedLang = /[\u4e00-\u9fff\u3400-\u4dbf]/.test(title + ' ' + summary)
          ? 'ZH'
          : /[A-Za-z]{3,}/.test(title)
            ? 'EN'
            : defaultLang;

        newRows.push([
          'fn_' + Date.now() + '_' + feedIdx + '_' + idx,
          detectedLang,
          source,
          title,
          summary,
          link,
          publishedAt,
        ]);
      });
    } catch (err) {
      Logger.log('RSS 抓取失敗 (' + source + '): ' + err);
    }
  });

  if (newRows.length > 0) {
    // 讓最新新聞排在最上方：讀取舊資料合併後整批覆寫並保留最新 MAX_NEWS_ROWS 筆
    const combined = newRows.concat(
      existing.map((n) => [n.id, n.lang, n.source, n.title, n.summary, n.url, n.published_at])
    );
    const trimmed = combined.slice(0, MAX_NEWS_ROWS);
    newsSheet.clearContents();
    newsSheet.appendRow(SHEET_SCHEMAS.financeNews.headers);
    if (trimmed.length > 0) {
      const range = newsSheet.getRange(2, 1, trimmed.length, SHEET_SCHEMAS.financeNews.headers.length);
      range.setNumberFormat('@');
      range.setValues(trimmed);
    }
  }

  return newRows.length;
}

/* ============================================================================
 * 6. 試算表讀寫共用輔助函式
 * ========================================================================== */

function readAllData_() {
  const result = {};
  Object.keys(SHEET_SCHEMAS).forEach((key) => {
    result[key] = readSheetAsObjects_(key);
  });
  return result;
}

function formatDateCellByHeader_(headerName, dateObj, displayVal) {
  // 優先保留試算表顯示字串（若本身已是標準格式），避免 09:00 變成 1899-12-30 或 2026-12 變成 2026-12-01
  const disp = String(displayVal || '').trim();
  if (headerName === 'start_time' || headerName === 'end_time') {
    if (/^\d{1,2}:\d{2}/.test(disp)) {
      const parts = disp.split(':');
      return String(parts[0]).padStart(2, '0') + ':' + String(parts[1]).slice(0, 2);
    }
    return Utilities.formatDate(dateObj, 'Asia/Taipei', 'HH:mm');
  }
  if (headerName === 'month') {
    if (/^\d{4}-\d{2}$/.test(disp)) return disp;
    return Utilities.formatDate(dateObj, 'Asia/Taipei', 'yyyy-MM');
  }
  if (headerName === 'published_at' || headerName === 'created_at') {
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(disp)) return disp;
    const formatted = Utilities.formatDate(dateObj, 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
    return formatted.endsWith(' 00:00') && /^\d{4}-\d{2}-\d{2}$/.test(disp) ? disp : formatted;
  }
  if (headerName === 'period' || headerName === 'ticker' || headerName === 'target_price') {
    return disp || Utilities.formatDate(dateObj, 'Asia/Taipei', 'yyyy-MM-dd');
  }
  return Utilities.formatDate(dateObj, 'Asia/Taipei', 'yyyy-MM-dd');
}

function readSheetAsObjects_(key) {
  const schema = SHEET_SCHEMAS[key];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(schema.name);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const dataRange = sheet.getDataRange();
  const values = dataRange.getValues();
  const displayValues = dataRange.getDisplayValues();
  const headers = values[0].map((h) => String(h).trim());
  const boolSet = new Set(schema.booleans || []);
  const numSet = new Set(schema.numbers || []);

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const rowArr = values[r];
    const dispArr = displayValues[r] || [];
    const hasAnyValue = rowArr.some((cell) => cell !== '' && cell !== null && cell !== undefined);
    if (!hasAnyValue) continue;

    const obj = {};
    headers.forEach((h, c) => {
      let val = rowArr[c];
      const disp = dispArr[c];
      if (boolSet.has(h)) {
        obj[h] = val === true || String(val).toLowerCase() === 'true';
      } else if (numSet.has(h)) {
        obj[h] = Number(val) || 0;
      } else if (val instanceof Date) {
        obj[h] = formatDateCellByHeader_(h, val, disp);
      } else {
        // 針對股票代號（如 0050、00878）優先保留顯示文字的前導零
        if (h === 'ticker' && disp && /^0\d+/.test(String(disp).trim())) {
          obj[h] = String(disp).trim();
        } else {
          obj[h] = val === null || val === undefined ? '' : String(val);
        }
      }
    });
    rows.push(obj);
  }
  return rows;
}

function writeObjectsToSheet_(key, objects) {
  const schema = SHEET_SCHEMAS[key];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(schema.name);
  if (!sheet) {
    sheet = ss.insertSheet(schema.name);
  }

  sheet.clearContents();
  sheet.appendRow(schema.headers);
  if (!objects || objects.length === 0) return;

  const boolSet = new Set(schema.booleans || []);
  const numSet = new Set(schema.numbers || []);

  // 先將純文字欄位設為 '@'（純文字格式），防止 Google 試算表把 "09:00"、"2-4"、"2026-12"、"0050" 自動轉型
  schema.headers.forEach((h, idx) => {
    if (!boolSet.has(h) && !numSet.has(h)) {
      sheet.getRange(2, idx + 1, objects.length, 1).setNumberFormat('@');
    }
  });

  const matrix = objects.map((obj) =>
    schema.headers.map((h) => {
      const v = obj[h];
      if (v === undefined || v === null) return '';
      if (boolSet.has(h)) return Boolean(v);
      if (numSet.has(h)) return Number(v) || 0;
      return String(v);
    })
  );
  sheet.getRange(2, 1, matrix.length, schema.headers.length).setValues(matrix);
}

function getChildText_(el, name) {
  const child = el.getChild(name) || el.getChild(name, el.getNamespace());
  return child ? child.getText() : '';
}

function getLink_(el) {
  const ns = el.getNamespace();
  const candidates = el.getChildren('link').concat(el.getChildren('link', ns));
  for (let i = 0; i < candidates.length; i++) {
    const linkEl = candidates[i];
    const rel = linkEl.getAttribute('rel');
    if (rel && rel.getValue() === 'self') continue;
    const href = linkEl.getAttribute('href');
    const raw = href ? href.getValue() : linkEl.getText();
    const cleaned = String(raw || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
    if (/^https?:\/\/.+/i.test(cleaned)) return cleaned;
  }
  const guid = cleanText_(getChildText_(el, 'guid'));
  if (/^https?:\/\/.+/i.test(guid)) return guid;
  return '';
}

function cleanText_(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatFeedDate_(raw) {
  if (!raw) return formatNowTaipei_();
  try {
    const dt = new Date(raw);
    if (isNaN(dt.getTime())) return formatNowTaipei_();
    return Utilities.formatDate(dt, 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
  } catch (_) {
    return formatNowTaipei_();
  }
}

function formatNowTaipei_() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
}

/* ============================================================================
 * 7. 每日 07:30 晨間簡報自動推播（Gmail HTML + Telegram Bot）
 * ========================================================================== */

function readConfigMap_() {
  const rows = readSheetAsObjects_('systemConfig');
  const map = {};
  rows.forEach((r) => {
    if (r.key) map[String(r.key).trim()] = String(r.value || '').trim();
  });
  return map;
}

function diffDaysISO_(fromISO, toISO) {
  if (!fromISO || !toISO) return 0;
  const p1 = fromISO.split('-').map(Number);
  const p2 = toISO.split('-').map(Number);
  const t1 = Date.UTC(p1[0], p1[1] - 1, p1[2]);
  const t2 = Date.UTC(p2[0], p2[1] - 1, p2[2]);
  return Math.round((t2 - t1) / 86400000);
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 彙整今日課表、行程、Q1 要事、置頂倒數、微習慣與最新 3 則財經新聞並發送 Gmail / Telegram
 */
function sendMorningBriefing() {
  const now = new Date();
  const today = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy-MM-dd');
  const isoDay = Number(Utilities.formatDate(now, 'Asia/Taipei', 'u')); // 1=Mon..7=Sun
  const weekdayNames = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日'];
  const weekdayLabel = weekdayNames[isoDay] || '';

  const cfgMap = readConfigMap_();
  const props = PropertiesService.getScriptProperties();

  // 先自動同步 Gemini 專區，確保早上收到最新行程與待辦
  try {
    processGeminiZone();
  } catch (_) {}

  const scheduleBase = readSheetAsObjects_('scheduleBase')
    .filter((s) => Number(s.day_of_week) === isoDay)
    .map((s) => ({
      time: `${s.start_time}–${s.end_time}`,
      title: s.course_name,
      sub: [s.room, '固定課表'].filter(Boolean).join(' · '),
    }));

  const todayEvents = readSheetAsObjects_('calendar')
    .filter((c) => c.date === today)
    .map((c) => ({
      time: `${c.start_time}–${c.end_time}`,
      title: c.title,
      sub: c.notes || c.category,
    }));

  const agenda = scheduleBase.concat(todayEvents).sort((a, b) => a.time.localeCompare(b.time));

  const tasks = readSheetAsObjects_('tasks');
  const q1Tasks = tasks.filter((t) => t.status === 'q1');
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'done' && t.due_date && diffDaysISO_(today, t.due_date) < 0
  );

  const pinnedCounters = readSheetAsObjects_('counters').filter((c) => c.pinned);
  const activeHabits = readSheetAsObjects_('habits').filter((h) => h.active);
  const topNews = readSheetAsObjects_('financeNews').slice(0, 3);
  const quotes = readSheetAsObjects_('quotes');
  const dailyQuote = quotes.length > 0 ? quotes[Math.floor(Math.random() * quotes.length)] : null;

  // --- 純文字 / Telegram 版本 ---
  const lines = [];
  lines.push(`☀️ JC Life OS 晨間簡報｜${today}（${weekdayLabel}）`);
  lines.push('');

  lines.push(`📅 今日課表與行程（${agenda.length} 項）`);
  if (agenda.length === 0) {
    lines.push('  • 今日無排定行程，適合深度專注');
  } else {
    agenda.forEach((a) => lines.push(`  • ${a.time} ${a.title}${a.sub ? '（' + a.sub + '）' : ''}`));
  }
  lines.push('');

  lines.push(`🎯 第一象限要事（${q1Tasks.length} 項）`);
  if (q1Tasks.length === 0) {
    lines.push('  • 目前無第一象限緊急要事');
  } else {
    q1Tasks.forEach((t) => lines.push(`  • ${t.title}${t.due_date ? ' [期限 ' + t.due_date + ']' : ''}`));
  }
  if (overdueTasks.length > 0) {
    lines.push(`  ⚠️ 另有 ${overdueTasks.length} 項逾期任務已順延`);
  }
  lines.push('');

  if (pinnedCounters.length > 0) {
    lines.push('⏳ 置頂倒數與累積');
    pinnedCounters.forEach((c) => {
      const delta =
        c.type === 'countdown'
          ? diffDaysISO_(today, c.target_date)
          : diffDaysISO_(c.target_date, today);
      const label =
        c.type === 'countdown'
          ? delta >= 0
            ? `剩 ${delta} 天`
            : `已過 ${Math.abs(delta)} 天`
          : `第 ${Math.max(0, delta)} 天`;
      lines.push(`  • ${c.title}：${label}`);
    });
    lines.push('');
  }

  if (activeHabits.length > 0) {
    lines.push(`🔥 今日微習慣（${activeHabits.length} 項）`);
    lines.push('  ' + activeHabits.map((h) => `☐ ${h.title}`).join('  '));
    lines.push('');
  }

  if (topNews.length > 0) {
    lines.push('📰 最新財經快訊');
    topNews.forEach((n, i) => {
      lines.push(`  ${i + 1}. [${n.source}] ${n.title}`);
      if (n.url) lines.push(`     ${n.url}`);
    });
    lines.push('');
  }

  if (dailyQuote) {
    lines.push(`💬 「${dailyQuote.quote}」— ${dailyQuote.source}`);
    lines.push('');
  }

  lines.push('🔗 開啟 Life OS：https://ljc704.github.io/JC-Life-Os/');
  const plainBody = lines.join('\n');

  // --- 暖米白紙感 HTML Email 版本 ---
  const htmlAgenda =
    agenda.length === 0
      ? '<p style="color:#8B8073;margin:6px 0;">今日無排定行程，適合深度專注。</p>'
      : '<ul style="margin:6px 0;padding-left:18px;">' +
        agenda
          .map(
            (a) =>
              `<li style="margin:4px 0;"><strong style="color:#8A5A3B;">${escapeHtml_(a.time)}</strong> ${escapeHtml_(a.title)} <span style="color:#8B8073;font-size:12px;">${escapeHtml_(a.sub)}</span></li>`
          )
          .join('') +
        '</ul>';

  const htmlQ1 =
    q1Tasks.length === 0
      ? '<p style="color:#8B8073;margin:6px 0;">目前無第一象限緊急要事。</p>'
      : '<ul style="margin:6px 0;padding-left:18px;">' +
        q1Tasks
          .map(
            (t) =>
              `<li style="margin:4px 0;">${escapeHtml_(t.title)}${t.due_date ? ` <span style="color:#AD4D3A;font-size:12px;">(${escapeHtml_(t.due_date)})</span>` : ''}</li>`
          )
          .join('') +
        '</ul>';

  const htmlCounters =
    pinnedCounters.length === 0
      ? ''
      : `<div style="margin-top:16px;padding-top:14px;border-top:1px solid #E2D9C8;">
          <h3 style="margin:0 0 8px;font-size:14px;color:#2B251F;">置頂倒數與累積</h3>
          <ul style="margin:0;padding-left:18px;">
            ${pinnedCounters
              .map((c) => {
                const delta =
                  c.type === 'countdown'
                    ? diffDaysISO_(today, c.target_date)
                    : diffDaysISO_(c.target_date, today);
                const lbl =
                  c.type === 'countdown'
                    ? delta >= 0
                      ? `剩 ${delta} 天`
                      : `已過 ${Math.abs(delta)} 天`
                    : `第 ${Math.max(0, delta)} 天`;
                return `<li style="margin:4px 0;">${escapeHtml_(c.title)}：<strong style="color:#8A5A3B;">${lbl}</strong></li>`;
              })
              .join('')}
          </ul>
        </div>`;

  const htmlHabits =
    activeHabits.length === 0
      ? ''
      : `<div style="margin-top:16px;padding-top:14px;border-top:1px solid #E2D9C8;">
          <h3 style="margin:0 0 8px;font-size:14px;color:#2B251F;">今日微習慣清單</h3>
          <p style="margin:0;color:#4A6F5A;font-size:13px;">${activeHabits
            .map((h) => `☐ ${escapeHtml_(h.title)}`)
            .join('&nbsp;&nbsp;&nbsp;')}</p>
        </div>`;

  const htmlNews =
    topNews.length === 0
      ? ''
      : `<div style="margin-top:16px;padding-top:14px;border-top:1px solid #E2D9C8;">
          <h3 style="margin:0 0 8px;font-size:14px;color:#2B251F;">最新財經快訊</h3>
          <ol style="margin:0;padding-left:18px;">
            ${topNews
              .map(
                (n) =>
                  `<li style="margin:6px 0;"><span style="color:#62584D;font-size:12px;">[${escapeHtml_(n.source)}]</span> ${
                    n.url
                      ? `<a href="${escapeHtml_(n.url)}" style="color:#8A5A3B;text-decoration:none;">${escapeHtml_(n.title)}</a>`
                      : escapeHtml_(n.title)
                  }</li>`
              )
              .join('')}
          </ol>
        </div>`;

  const htmlQuote = dailyQuote
    ? `<div style="margin-top:16px;padding:12px 14px;background:#EFE9DC;border-radius:10px;font-size:13px;color:#2B251F;">
        「${escapeHtml_(dailyQuote.quote)}」<div style="margin-top:4px;font-size:12px;color:#62584D;">— ${escapeHtml_(dailyQuote.source)}</div>
      </div>`
    : '';

  const htmlBody = `
    <div style="background:#F4EFE6;padding:24px 14px;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans TC',sans-serif;color:#2B251F;">
      <div style="max-width:580px;margin:0 auto;background:#FBF9F4;border:1px solid #E2D9C8;border-radius:16px;padding:24px;">
        <div style="font-size:12px;color:#8B8073;letter-spacing:0.06em;">JC LIFE OS · 晨間簡報</div>
        <h2 style="margin:6px 0 16px;font-size:20px;color:#2B251F;">${today}（${weekdayLabel}）早安！</h2>

        <h3 style="margin:0 0 6px;font-size:14px;color:#2B251F;">今日課表與行程</h3>
        ${htmlAgenda}

        <div style="margin-top:16px;padding-top:14px;border-top:1px solid #E2D9C8;">
          <h3 style="margin:0 0 6px;font-size:14px;color:#2B251F;">第一象限要事</h3>
          ${htmlQ1}
        </div>

        ${htmlCounters}
        ${htmlHabits}
        ${htmlNews}
        ${htmlQuote}

        <div style="margin-top:20px;padding-top:14px;border-top:1px solid #E2D9C8;text-align:center;">
          <a href="https://ljc704.github.io/JC-Life-Os/" style="display:inline-block;background:#8A5A3B;color:#FBF9F4;text-decoration:none;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:600;">開啟 JC Life OS</a>
        </div>
      </div>
    </div>
  `;

  const sentChannels = [];
  const errors = [];

  // 通道 1：Gmail（預設開啟，除非 briefing_gmail_enabled 明確設為 false）
  const gmailEnabled = cfgMap['briefing_gmail_enabled'] !== 'false';
  if (gmailEnabled) {
    try {
      const recipient = cfgMap['briefing_email'] || Session.getActiveUser().getEmail();
      if (recipient) {
        MailApp.sendEmail({
          to: recipient,
          subject: `JC Life OS 晨間簡報｜${today}（${weekdayLabel}）`,
          body: plainBody,
          htmlBody: htmlBody,
        });
        sentChannels.push(`Gmail (${recipient})`);
      }
    } catch (err) {
      errors.push('Gmail 寄送失敗：' + (err && err.message ? err.message : String(err)));
    }
  }

  // 通道 2：Telegram Bot（有設定 TELEGRAM_BOT_TOKEN 與 chat_id 即自動推播）
  const tgEnabled = cfgMap['briefing_tg_enabled'] !== 'false';
  const tgToken = props.getProperty('TELEGRAM_BOT_TOKEN');
  const tgChatId = cfgMap['briefing_tg_chat_id'] || props.getProperty('TELEGRAM_CHAT_ID');
  if (tgEnabled && tgToken && tgChatId) {
    try {
      const tgRes = UrlFetchApp.fetch(
        `https://api.telegram.org/bot${tgToken}/sendMessage`,
        {
          method: 'post',
          contentType: 'application/json',
          muteHttpExceptions: true,
          payload: JSON.stringify({
            chat_id: tgChatId,
            text: plainBody,
            disable_web_page_preview: true,
          }),
        }
      );
      if (tgRes.getResponseCode() === 200) {
        sentChannels.push('Telegram');
      } else {
        errors.push(`Telegram 回應 HTTP ${tgRes.getResponseCode()}`);
      }
    } catch (err) {
      errors.push('Telegram 發送失敗：' + (err && err.message ? err.message : String(err)));
    }
  }

  if (sentChannels.length === 0) {
    const msg =
      errors.length > 0
        ? errors.join('；')
        : '尚未啟用任何推播通道（請確認 Gmail 收件信箱或 Telegram Bot 設定）。';
    Logger.log(msg);
    return { ok: false, message: msg };
  }

  const okMsg =
    `已發送晨間簡報至：${sentChannels.join('、')}` +
    (errors.length > 0 ? `（部分警告：${errors.join('；')}）` : '');
  Logger.log(okMsg);
  return { ok: true, message: okMsg };
}

/* ============================================================================
 * 8. S25+ 手機背景推播引擎（ntfy.sh UTF-8 JSON + Telegram）與智慧提醒排程
 * ========================================================================== */

/**
 * 透過 ntfy.sh（免費開源 Android App，免帳號且支援繁中 UTF-8 與點擊直開網頁）及 Telegram 發送即時推播
 */
function sendPushNotification_(title, message, options) {
  const opts = options || {};
  const cfgMap = readConfigMap_();
  const props = PropertiesService.getScriptProperties();

  const sent = [];
  const errors = [];

  // 通道 1：ntfy.sh（最推薦給 Samsung S25+，使用 JSON API 確保繁體中文標題不亂碼）
  const ntfyEnabled = cfgMap['notify_ntfy_enabled'] !== 'false';
  const ntfyTopic = cfgMap['ntfy_topic'] || props.getProperty('NTFY_TOPIC') || '';
  if (ntfyEnabled && ntfyTopic) {
    try {
      const res = UrlFetchApp.fetch('https://ntfy.sh', {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        payload: JSON.stringify({
          topic: ntfyTopic.trim(),
          title: String(title || 'JC Life OS 提醒'),
          message: String(message || ''),
          priority: opts.priority || 3,
          tags: opts.tags || ['bell'],
          click: 'https://ljc704.github.io/JC-Life-Os/',
        }),
      });
      if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
        sent.push(`ntfy (${ntfyTopic})`);
      } else {
        errors.push(`ntfy 回應 HTTP ${res.getResponseCode()}`);
      }
    } catch (err) {
      errors.push('ntfy 發送失敗：' + (err && err.message ? err.message : String(err)));
    }
  }

  // 通道 2：Telegram Bot（若同時有設定也會發送）
  const tgEnabled = cfgMap['briefing_tg_enabled'] === 'true';
  const tgToken = props.getProperty('TELEGRAM_BOT_TOKEN');
  const tgChatId = cfgMap['briefing_tg_chat_id'] || props.getProperty('TELEGRAM_CHAT_ID');
  if (tgEnabled && tgToken && tgChatId) {
    try {
      const res = UrlFetchApp.fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        payload: JSON.stringify({
          chat_id: tgChatId,
          text: `${title}\n${message}\n\n🔗 https://ljc704.github.io/JC-Life-Os/`,
          disable_web_page_preview: true,
        }),
      });
      if (res.getResponseCode() === 200) {
        sent.push('Telegram');
      }
    } catch (err) {
      errors.push('Telegram 發送失敗：' + (err && err.message ? err.message : String(err)));
    }
  }

  if (sent.length === 0) {
    return {
      ok: false,
      message:
        errors.length > 0
          ? errors.join('；')
          : '尚未設定 ntfy 私密頻道名稱（或 Telegram Bot），請先於「覆盤與系統 → S25+ 手機通知設定」填入並儲存。',
    };
  }

  return {
    ok: true,
    message: `已送出背景推播至：${sent.join('、')}`,
  };
}

/**
 * 每 15 分鐘自動執行：
 * 1) 今日行程與固定課表開始前 15 分鐘提醒
 * 2) 考試／專案截止日前一天早上 09:00 預警
 * 3) 晚間微習慣防斷鏈提醒（預設 21:30）
 */
function checkUpcomingReminders() {
  const cfgMap = readConfigMap_();
  const props = PropertiesService.getScriptProperties();

  const now = new Date();
  const today = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy-MM-dd');
  const tomorrow = Utilities.formatDate(
    new Date(now.getTime() + 86400000),
    'Asia/Taipei',
    'yyyy-MM-dd'
  );
  const hour = Number(Utilities.formatDate(now, 'Asia/Taipei', 'H'));
  const minute = Number(Utilities.formatDate(now, 'Asia/Taipei', 'm'));
  const nowMin = hour * 60 + minute;
  const isoDay = Number(Utilities.formatDate(now, 'Asia/Taipei', 'u'));

  // 讀取今日已提醒記錄（避免每 15 分鐘重複推播同一事件），並自動清理過期歷史鍵值防止 PropertiesService 爆容量
  const sentPropKey = 'REMINDERS_SENT_' + today;
  const rawTodayProp = props.getProperty(sentPropKey);
  if (rawTodayProp === null) {
    try {
      const allProps = props.getProperties();
      Object.keys(allProps).forEach((k) => {
        if (k.indexOf('REMINDERS_SENT_') === 0 && k !== sentPropKey) {
          props.deleteProperty(k);
        }
      });
    } catch (_) {}
  }

  let sentList = [];
  try {
    sentList = JSON.parse(rawTodayProp || '[]');
  } catch (_) {
    sentList = [];
  }
  const sentSet = new Set(sentList);
  let dirty = false;

  const markAndPush = (dedupId, title, body, opts) => {
    if (sentSet.has(dedupId)) return;
    const res = sendPushNotification_(title, body, opts);
    if (res.ok) {
      sentSet.add(dedupId);
      dirty = true;
    }
  };

  // 1. 行程與固定課表開始前提醒
  if (cfgMap['notify_event_enabled'] !== 'false') {
    const leadMin = Number(cfgMap['notify_lead_minutes']) || 15;
    const events = readSheetAsObjects_('calendar')
      .filter((c) => c.date === today && c.start_time)
      .map((c) => ({ id: 'cal_' + c.id, title: c.title, start: c.start_time, sub: c.notes || c.category }));
    const classes = readSheetAsObjects_('scheduleBase')
      .filter((s) => Number(s.day_of_week) === isoDay && s.start_time)
      .map((s) => ({ id: 'sb_' + s.id, title: s.course_name, start: s.start_time, sub: s.room || '固定課表' }));

    events.concat(classes).forEach((ev) => {
      const parts = String(ev.start).split(':').map(Number);
      if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return;
      const diff = parts[0] * 60 + parts[1] - nowMin;
      if (diff > 0 && diff <= leadMin + 5) {
        markAndPush(
          ev.id,
          `⏰ ${diff} 分鐘後開始：${ev.title}`,
          `${ev.start} · ${ev.sub}`,
          { tags: ['alarm_clock'], priority: 4 }
        );
      }
    });
  }

  // 2. 考試、專案與待辦截止日前一天早上 09:00 預警
  if (cfgMap['notify_deadline_enabled'] !== 'false' && hour === 9) {
    const tomorrowExams = readSheetAsObjects_('calendar').filter(
      (c) => c.date === tomorrow && c.category === '考試'
    );
    const tomorrowProjects = readSheetAsObjects_('projects').filter(
      (p) => p.end_date === tomorrow && p.status !== 'done'
    );
    const tomorrowTasks = readSheetAsObjects_('tasks').filter(
      (t) => t.due_date === tomorrow && t.status !== 'done'
    );
    const alerts = tomorrowExams
      .map((e) => `考試：${e.title}（${e.start_time}）`)
      .concat(tomorrowProjects.map((p) => `專案截止：${p.title}（進度 ${p.progress}%）`))
      .concat(tomorrowTasks.map((t) => `待辦期限：${t.title}`));

    if (alerts.length > 0) {
      markAndPush(
        'deadline_' + tomorrow,
        `⚠️ 明天有 ${alerts.length} 項重要死線`,
        alerts.join('\n'),
        { tags: ['warning'], priority: 4 }
      );
    }
  }

  // 3. 晚間微習慣防斷鏈提醒（預設 21:30）
  const habitHour = Number(cfgMap['notify_habit_hour']) || 21;
  if (cfgMap['notify_habit_enabled'] !== 'false' && hour === habitHour && minute >= 20) {
    const activeHabits = readSheetAsObjects_('habits').filter((h) => h.active);
    if (activeHabits.length > 0) {
      const doneIds = new Set(
        readSheetAsObjects_('habitLogs')
          .filter((l) => l.date === today && l.done)
          .map((l) => l.habit_id)
      );
      const remaining = activeHabits.filter((h) => !doneIds.has(h.id));
      if (remaining.length > 0) {
        markAndPush(
          'habit_evening_' + today,
          `🔥 今晚還有 ${remaining.length} 項微習慣還沒打卡！`,
          '別讓連續天數斷掉：' + remaining.map((h) => h.title).join('、'),
          { tags: ['fire'], priority: 3 }
        );
      }
    }
  }

  if (dirty) {
    props.setProperty(sentPropKey, JSON.stringify(Array.from(sentSet)));
  }
}

/* ============================================================================
 * 10. 站內 Gemini AI 秘書（懂「新增／修改／移動／完成／刪除」＋個人資料問答）
 *     指令碼屬性設定：
 *       GEMINI_API_KEY  = 你的 Google AI Studio API Key（免費申請）
 *       GEMINI_MODEL    = 選填，預設 gemini-3.5-flash-lite
 * ========================================================================== */

function handleAiChat_(body) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = (props.getProperty('GEMINI_API_KEY') || '').trim();
  if (!apiKey) {
    return {
      ok: false,
      message:
        '尚未設定 GEMINI_API_KEY。請至 Apps Script「專案設定 → 指令碼屬性」新增 GEMINI_API_KEY，並重新部署新版本。',
    };
  }

  const model = (props.getProperty('GEMINI_MODEL') || 'gemini-3.5-flash-lite').trim();
  const userMessage = String(body.message || '').trim();
  if (!userMessage) {
    return { ok: false, message: '請輸入給 AI 助理的指令或問題。' };
  }

  const today = String(body.today || Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'));
  const weekday = String(body.weekday || '');
  const snapshot = body.contextSnapshot || {};
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

  const systemPrompt = [
    '你是 JC Life OS 的專屬個人生活管理 AI 秘書，使用繁體中文（台灣用語）簡潔回覆。',
    `今天是 ${today}（${weekday}）。一週的第一天是星期日。day_of_week 編碼規則：1=週一, 2=週二, 3=週三, 4=週四, 5=週五, 6=週六, 7=週日。`,
    '',
    '你必須精準理解使用者的「修改、改期、移動象限、標記完成、刪除、新增」意圖，以及對現有資料的提問。',
    '以下是使用者目前系統內的資料快照（含每筆資料的精確 id）：',
    JSON.stringify(snapshot),
    '',
    '請務必回傳嚴格合法的 JSON 物件（不可有 markdown 圍欄），格式如下：',
    '{',
    '  "reply": "給使用者的簡潔繁體中文說明或回答",',
    '  "actions": [',
    '    {',
    '      "op": "動作代碼",',
    '      "id": "若為修改/完成/刪除/打卡/更新進度，必填上方快照中對應的精確 id；新增時省略或留空",',
    '      "summary": "給使用者預覽確認的一句話變更摘要（修改時請寫清楚從什麼改成什麼）",',
    '      "data": { /* 欄位物件 */ }',
    '    }',
    '  ]',
    '}',
    '',
    '支援的 op 與 data 欄位：',
    '- add_event: { title, date(YYYY-MM-DD), start_time(HH:mm), end_time(HH:mm), category("一般"|"課業"|"考試"|"專案"|"運動"|"生活"), notes }',
    '- update_event (需 id): data 僅放要改的欄位 { title?, date?, start_time?, end_time?, category?, notes? }',
    '- delete_event (需 id): data 為 {}',
    '- add_task: { title, status("inbox"|"q1"|"q2"|"q3"|"q4"|"two_min"|"waiting"), due_date(YYYY-MM-DD 或 ""), target }',
    '- update_task (需 id): data 僅放要改的欄位 { title?, status?, due_date?, target? }',
    '- complete_task (需 id): data 為 {}（標記已完成）',
    '- reopen_task (需 id): data 為 { status? }（恢復未完成，預設 inbox）',
    '- delete_task (需 id): data 為 {}',
    '- add_schedule: { day_of_week(1..7), period, start_time(HH:mm), end_time(HH:mm), course_name, room, instructor }',
    '- update_schedule (需 id): data 僅放要改的欄位 { day_of_week?, period?, start_time?, end_time?, course_name?, room?, instructor? }',
    '- delete_schedule (需 id): data 為 {}',
    '- toggle_habit (需 id): data 為 { date?(YYYY-MM-DD，預設今天) }（打卡或取消打卡）',
    '- add_habit: { title }',
    '- delete_habit (需 id): data 為 {}',
    '- add_book: { title, total_pages(數字), current_page?(數字), status("want"|"reading"|"done"|"hold") }',
    '- update_book_progress (需 id): { current_page(數字), status?("want"|"reading"|"done"|"hold") }',
    '- delete_book (需 id): data 為 {}',
    '- add_counter: { title, type("countdown"|"countup"), target_date(YYYY-MM-DD), pinned(boolean) }',
    '- update_counter (需 id): { title?, target_date?, pinned? }',
    '- delete_counter (需 id): data 為 {}',
    '- update_project (需 id): { title?, status?("todo"|"doing"|"done"), progress?(0..100), end_date? }',
    '- add_subtask: { project_id(對應 projects[].id), title }',
    '- add_quote: { quote, source, tag }',
    '',
    '重要規則：',
    '1. 只要使用者要「改、調、移、延後、提前、改名、完成、刪掉」某筆既有項目，務必從快照比對出最符合的 id，使用 update_*/complete_*/delete_*，絕不要誤用 add_* 重複建立！',
    '2. 若快照中有多個高度相似的項目導致無法確定要改哪一筆，請在 reply 簡短向使用者確認，並回傳 actions: []。',
    '3. 若使用者只是提問（例如「這週哪天有空？」「總結待辦」），請直接根據快照回答於 reply，actions 回傳 []。',
    '4. 相對日期（明天、後天、這週五、下週一）請依照今天 ' + today + '（' + weekday + '）準確換算為 YYYY-MM-DD，時間一律用 HH:mm（補零，如 09:00）。',
  ].join('\n');

  // Normalize conversation history: must start with user and strictly alternate user/model
  const contents = [];
  const pushTurn = (role, text) => {
    const cleanText = String(text || '').trim().slice(0, 1500);
    if (!cleanText) return;
    if (contents.length === 0 && role === 'model') return;
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts[0].text += '\n' + cleanText;
    } else {
      contents.push({ role, parts: [{ text: cleanText }] });
    }
  };
  history.forEach((h) => {
    if (!h || !h.text) return;
    pushTurn(h.role === 'assistant' ? 'model' : 'user', h.text);
  });
  pushTurn('user', userMessage);

  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    encodeURIComponent(apiKey);

  try {
    const res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: contents,
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    const code = res.getResponseCode();
    const text = res.getContentText();
    if (code < 200 || code >= 300) {
      let errMsg = `Gemini API 回傳 HTTP ${code}`;
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && parsedErr.error && parsedErr.error.message) {
          errMsg = parsedErr.error.message;
        }
      } catch (_e) {}
      return { ok: false, message: 'AI 呼叫失敗：' + errMsg };
    }

    const payload = JSON.parse(text);
    const parts =
      (payload &&
        payload.candidates &&
        payload.candidates[0] &&
        payload.candidates[0].content &&
        payload.candidates[0].content.parts) ||
      [];

    // Gemini 2.5 / 3.x models may return thought parts (part.thought === true) before the answer part
    const answerParts = parts.filter((p) => p && !p.thought && typeof p.text === 'string');
    const fallbackParts = parts.filter((p) => p && typeof p.text === 'string');
    const rawOut = (answerParts.length ? answerParts : fallbackParts)
      .map((p) => p.text)
      .join('\n')
      .trim();

    if (!rawOut) {
      return { ok: false, message: 'Gemini 未回傳有效內容，請再試一次。' };
    }

    const cleaned = rawOut
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (_parseErr) {
      // Fallback: extract first top-level JSON object if surrounded by prose
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        } catch (_e2) {
          parsed = null;
        }
      }
      if (!parsed) {
        return {
          ok: true,
          reply: cleaned,
          actions: [],
          model,
        };
      }
    }

    return {
      ok: true,
      reply: String(parsed.reply || '已完成解析，請確認下方變更提案：'),
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      model,
    };
  } catch (err) {
    return {
      ok: false,
      message: '呼叫 Gemini 發生例外：' + (err && err.message ? err.message : String(err)),
    };
  }
}



