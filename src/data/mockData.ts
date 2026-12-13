import { addDaysISO, getTodayISO } from '../lib/utils'
import type { LifeOSData, SystemConfigRow } from '../types/lifeos'

export const VERIFIED_DEFAULT_RSS: SystemConfigRow[] = [
  {
    key: 'rss_zh_udn',
    value: 'https://money.udn.com/rssfeed/news/1001/5591',
    description: 'ZH|經濟日報',
  },
  {
    key: 'rss_zh_yahoo',
    value: 'https://tw.stock.yahoo.com/rss',
    description: 'ZH|Yahoo 股市',
  },
  {
    key: 'rss_en_cnbc',
    value: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664',
    description: 'EN|CNBC',
  },
  {
    key: 'rss_en_mw',
    value: 'https://feeds.content.dowjones.io/public/rss/mw_topstories',
    description: 'EN|MarketWatch',
  },
]

/**
 * Clean empty startup state (no pre-populated fake content).
 * Keeps only verified ZH/EN finance RSS feed URLs in systemConfig.
 */
export function createEmptyData(): LifeOSData {
  return {
    geminiZone: [],
    calendar: [],
    scheduleBase: [],
    tasks: [],
    projects: [],
    subtasks: [],
    studyMatrix: [],
    grades: [],
    gradResearch: [],
    books: [],
    quotes: [],
    financeNews: [],
    vocab: [],
    netWorth: [],
    watchlist: [],
    dividends: [],
    quantDev: [],
    counters: [],
    sportsLife: [],
    systemConfig: VERIFIED_DEFAULT_RSS,
    habits: [],
    habitLogs: [],
  }
}

/**
 * Optional demo dataset (only loaded if user explicitly clicks "載入範例資料" in Settings).
 */
export function createOptionalDemoData(): LifeOSData {
  const today = getTodayISO()
  return {
    ...createEmptyData(),
    calendar: [
      {
        id: 'cal_demo_1',
        title: '晨間複盤與每日計畫',
        date: today,
        start_time: '08:30',
        end_time: '09:00',
        category: '一般',
        is_recurring: true,
        notes: '檢視第一象限任務',
      },
    ],
    tasks: [
      {
        id: 't_demo_1',
        title: '綁定 Google Sheets 與 Apps Script 同步',
        status: 'q1',
        due_date: today,
        target: '系統',
        created_at: today,
        completed_at: '',
      },
    ],
    counters: [
      {
        id: 'cnt_demo_1',
        type: 'countdown',
        title: '重要目標日範例',
        target_date: addDaysISO(today, 30),
        pinned: true,
        notes: '可點擊右側編輯或刪除',
      },
    ],
  }
}
