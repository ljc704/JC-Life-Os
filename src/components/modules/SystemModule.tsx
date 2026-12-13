import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Send,
  Sun,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLifeOS } from '../../context/LifeOSContext'
import { GEMINI_QUICK_COMMAND_EXAMPLE, GEMINI_ZONE_SYSTEM_PROMPT } from '../../data/geminiPrompt'
import { setSitePassword } from '../../lib/auth'
import { addDaysISO, cn, diffDays, getTodayISO, getTodayWeekday, getWeekdayName } from '../../lib/utils'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  EmptyState,
  Input,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type SystemTab = 'weekly' | 'timeline' | 'archive' | 'settings'

const LANG_OPTIONS = [
  { value: 'ZH', label: '中文 ZH' },
  { value: 'EN', label: '英文 EN' },
]

const BRIEFING_HOUR_OPTIONS = [
  { value: '6', label: '每天 06:30' },
  { value: '7', label: '每天 07:30（預設）' },
  { value: '8', label: '每天 08:30' },
  { value: '9', label: '每天 09:30' },
]

export function SystemModule() {
  const {
    data,
    syncConfig,
    updateSyncConfig,
    syncNow,
    pushAllToSheets,
    isSyncing,
    syncState,
    syncError,
    pendingSheetCount,
    clearAllData,
    loadDemoData,
    themePreset,
    setThemePreset,
    themeMode,
    setThemeMode,
    showToast,
    upsertSystemConfig,
    deleteSystemConfig,
    sendMorningBriefingNow,
  } = useLifeOS()

  const [tab, setTab] = useState<SystemTab>('settings')
  const [urlInput, setUrlInput] = useState(syncConfig.appsScriptUrl)
  const [passInput, setPassInput] = useState(syncConfig.passphrase)
  const [archiveSearch, setArchiveSearch] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Change site entry password
  const [newSitePwd, setNewSitePwd] = useState('')
  const [confirmSitePwd, setConfirmSitePwd] = useState('')

  // RSS source editor
  const [rssLang, setRssLang] = useState<'ZH' | 'EN'>('ZH')
  const [rssName, setRssName] = useState('')
  const [rssUrl, setRssUrl] = useState('')

  // Morning briefing settings (stored in 18_System_Config & auto-synced)
  const getCfg = (k: string, fallback = '') =>
    data.systemConfig.find((c) => c.key === k)?.value ?? fallback
  const [briefingEmail, setBriefingEmail] = useState(() => getCfg('briefing_email'))
  const [briefingGmailOn, setBriefingGmailOn] = useState(
    () => getCfg('briefing_gmail_enabled', 'true') !== 'false'
  )
  const [briefingTgOn, setBriefingTgOn] = useState(
    () => getCfg('briefing_tg_enabled', 'false') === 'true'
  )
  const [briefingTgChatId, setBriefingTgChatId] = useState(() => getCfg('briefing_tg_chat_id'))
  const [briefingHour, setBriefingHour] = useState(() => getCfg('briefing_hour', '7'))
  const [showBriefingPreview, setShowBriefingPreview] = useState(false)

  const today = getTodayISO()

  const briefingPreviewText = useMemo(() => {
    const weekday = getTodayWeekday()
    const classes = data.scheduleBase
      .filter((s) => s.day_of_week === weekday)
      .map((s) => `${s.start_time}–${s.end_time} ${s.course_name}`)
    const events = data.calendar
      .filter((c) => c.date === today)
      .map((c) => `${c.start_time}–${c.end_time} ${c.title}`)
    const agenda = [...classes, ...events].sort()
    const q1 = data.tasks.filter((t) => t.status === 'q1')
    const pinned = data.counters.filter((c) => c.pinned)
    const activeHabits = data.habits.filter((h) => h.active)
    const topNews = data.financeNews.slice(0, 3)

    const lines = [
      `☀️ JC Life OS 晨間簡報｜${today}（${getWeekdayName(weekday)}）`,
      '',
      `📅 今日課表與行程（${agenda.length} 項）`,
      ...(agenda.length ? agenda.map((a) => `  • ${a}`) : ['  • 今日無排定行程']),
      '',
      `🎯 第一象限要事（${q1.length} 項）`,
      ...(q1.length ? q1.map((t) => `  • ${t.title}`) : ['  • 目前無第一象限緊急要事']),
    ]
    if (pinned.length) {
      lines.push('', '⏳ 置頂倒數與累積')
      pinned.forEach((c) => {
        const d = c.type === 'countdown' ? diffDays(today, c.target_date) : diffDays(c.target_date, today)
        lines.push(`  • ${c.title}：${c.type === 'countdown' ? `剩 ${d} 天` : `第 ${Math.max(0, d)} 天`}`)
      })
    }
    if (activeHabits.length) {
      lines.push('', `🔥 今日微習慣（${activeHabits.length} 項）`)
      lines.push('  ' + activeHabits.map((h) => `☐ ${h.title}`).join('  '))
    }
    if (topNews.length) {
      lines.push('', '📰 最新財經快訊')
      topNews.forEach((n, idx) => lines.push(`  ${idx + 1}. [${n.source}] ${n.title}`))
    }
    return lines.join('\n')
  }, [data, today])

  const handleSaveBriefing = (e: React.FormEvent) => {
    e.preventDefault()
    upsertSystemConfig({
      key: 'briefing_email',
      value: briefingEmail.trim(),
      description: '晨間簡報 Gmail 收件信箱（留空預設寄給 Google 帳號本人）',
    })
    upsertSystemConfig({
      key: 'briefing_gmail_enabled',
      value: briefingGmailOn ? 'true' : 'false',
      description: '是否啟用 Gmail 晨間簡報',
    })
    upsertSystemConfig({
      key: 'briefing_tg_enabled',
      value: briefingTgOn ? 'true' : 'false',
      description: '是否啟用 Telegram 晨間簡報',
    })
    upsertSystemConfig({
      key: 'briefing_tg_chat_id',
      value: briefingTgChatId.trim(),
      description: 'Telegram Chat ID（Bot Token 請存於 Apps Script 指令碼屬性 TELEGRAM_BOT_TOKEN）',
    })
    upsertSystemConfig({
      key: 'briefing_hour',
      value: briefingHour,
      description: '晨間簡報每日寄送小時（台灣時間，修改後於 Apps Script 重跑 setupMorningBriefingTrigger 生效）',
    })
  }

  // Real last-7-days completed task counts (zero fake numbers!)
  const weeklyChartData = useMemo(() => {
    const days = []
    for (let offset = -6; offset <= 0; offset++) {
      const iso = addDaysISO(today, offset)
      const completed = data.tasks.filter((t) => t.status === 'done' && t.completed_at === iso).length
      days.push({ day: iso.slice(5), completed })
    }
    return days
  }, [data.tasks, today])

  const completedTasks = data.tasks.filter(
    (t) =>
      t.status === 'done' &&
      (!archiveSearch.trim() ||
        t.title.includes(archiveSearch) ||
        t.target.includes(archiveSearch))
  )

  const growthEvents = useMemo(() => {
    const doneProjects = data.projects
      .filter((p) => p.status === 'done')
      .map((p) => ({ period: p.end_date || '已完成', title: `完成專案：${p.title}`, detail: `分類：${p.category}` }))
    const doneMilestones = data.gradResearch
      .filter((g) => g.status === 'done')
      .map((g) => ({ period: g.target_date || '已完成', title: `達成里程碑：${g.milestone}`, detail: g.notes || g.track }))
    const doneBooks = data.books
      .filter((b) => b.status === 'done')
      .map((b) => ({ period: b.updated_at || '已讀完', title: `讀完《${b.title}》`, detail: `共 ${b.total_pages} 頁` }))
    return [...doneProjects, ...doneMilestones, ...doneBooks].sort((a, b) =>
      b.period.localeCompare(a.period)
    )
  }, [data.projects, data.gradResearch, data.books])

  const rssSources = data.systemConfig.filter((c) => c.key.startsWith('rss_'))

  const handleSaveConnection = (e: React.FormEvent) => {
    e.preventDefault()
    updateSyncConfig({
      appsScriptUrl: urlInput.trim(),
      passphrase: passInput.trim(),
    })
    showToast('已安全儲存至本機 localStorage（不會寫入 GitHub 程式碼）', 'success')
  }

  const handleUpdateSitePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newSitePwd.trim().length < 4) {
      showToast('新密碼至少需要 4 個字元', 'warn')
      return
    }
    if (newSitePwd.trim() !== confirmSitePwd.trim()) {
      showToast('兩次輸入的密碼不一致', 'warn')
      return
    }
    await setSitePassword(newSitePwd.trim())
    setNewSitePwd('')
    setConfirmSitePwd('')
    showToast('進站密碼已更新', 'success')
  }

  const handleAddRss = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rssName.trim() || !rssUrl.trim()) return
    const key = `rss_${rssLang.toLowerCase()}_${Date.now().toString(36)}`
    upsertSystemConfig({
      key,
      value: rssUrl.trim(),
      description: `${rssLang}|${rssName.trim()}`,
    })
    setRssName('')
    setRssUrl('')
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `jc-life-os-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('已下載本機 JSON 備份檔', 'success')
  }

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(GEMINI_ZONE_SYSTEM_PROMPT)
    setCopiedPrompt(true)
    window.setTimeout(() => setCopiedPrompt(false), 2000)
  }

  return (
    <div>
      <PageHeader
        title="覆盤與系統"
        subtitle="密碼安全管理、RSS 來源設定、Google Sheets 雙向同步、主題切換與歷史覆盤"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'settings', label: '安全、同步與主題' },
          { id: 'weekly', label: '每週自動統計' },
          { id: 'timeline', label: '成長時間軸', count: growthEvents.length },
          { id: 'archive', label: '歷史已完成庫', count: completedTasks.length },
        ]}
      />

      {tab === 'settings' && (
        <div className="space-y-5">
          {/* Theme & Mode Selector */}
          <Card>
            <h2 className="text-sm font-semibold">視覺風格與深淺色主題</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              預設為「低飽和暖米白紙感」，可隨時切換深色護眼或極簡黑白灰。
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">紙感／風格預設</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setThemePreset('paper')}
                    className={cn(
                      'cursor-pointer rounded-xl border p-3 text-left transition-colors',
                      themePreset === 'paper'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    )}
                  >
                    <div className="text-sm font-semibold">暖米白紙感</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      低飽和手帳閱讀氛圍（預設）
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemePreset('mono')}
                    className={cn(
                      'cursor-pointer rounded-xl border p-3 text-left transition-colors',
                      themePreset === 'mono'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    )}
                  >
                    <div className="text-sm font-semibold">極簡黑白灰</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Notion / Linear 高對比中性
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">明暗模式切換</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setThemeMode('light')}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-left transition-colors',
                      themeMode === 'light'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    )}
                  >
                    <Sun className="h-4 w-4 text-[var(--accent)]" />
                    <div>
                      <div className="text-sm font-semibold">淺色日間</div>
                      <div className="text-[11px] text-[var(--text-muted)]">柔和自然紙色</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemeMode('dark')}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-left transition-colors',
                      themeMode === 'dark'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    )}
                  >
                    <Moon className="h-4 w-4 text-[var(--accent)]" />
                    <div>
                      <div className="text-sm font-semibold">深色護眼</div>
                      <div className="text-[11px] text-[var(--text-muted)]">低飽和暖炭灰</div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* Site Entry Password Manager */}
          <Card>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" />
              進站密碼管理
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              每次開啟新分頁或點擊側邊欄鎖頭圖示時，皆需輸入此密碼解鎖（以 SHA-256 雜湊存於本機）。
            </p>
            <form onSubmit={(e) => void handleUpdateSitePassword(e)} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                type="password"
                className="sm:col-span-5"
                placeholder="輸入新密碼（至少 4 碼）"
                value={newSitePwd}
                onChange={(e) => setNewSitePwd(e.target.value)}
                required
              />
              <Input
                type="password"
                className="sm:col-span-5"
                placeholder="再次確認新密碼"
                value={confirmSitePwd}
                onChange={(e) => setConfirmSitePwd(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                更新密碼
              </Button>
            </form>
          </Card>

          {/* Security Isolated Apps Script Config */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="h-4 w-4 text-[var(--sage)]" />
                  Google Sheets 全自動雙向同步設定
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  設定一次後即全程全自動同步（修改 0.6 秒內自動寫回、每 60 秒與切回分頁自動拉取最新資料與 Gemini 專區），免手動點擊；憑證僅存於本機 localStorage。
                </p>
              </div>
              <Badge
                tone={
                  syncState === 'idle'
                    ? 'sage'
                    : syncState === 'syncing'
                      ? 'accent'
                      : syncState === 'error'
                        ? 'rust'
                        : 'amber'
                }
              >
                {syncState === 'unconfigured'
                  ? '尚未綁定'
                  : syncState === 'syncing'
                    ? '自動同步中…'
                    : syncState === 'pending'
                      ? `待補傳 ${pendingSheetCount} 表`
                      : syncState === 'error'
                        ? '連線異常'
                        : `全自動同步已開啟${syncConfig.lastSyncedAt ? ` · ${syncConfig.lastSyncedAt}` : ''}`}
              </Badge>
            </div>

            {syncError && (
              <div className="mt-3 rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-3 py-2 text-xs text-[var(--rust)]">
                最近一次自動同步錯誤：{syncError}（恢復連線或修正憑證後將自動重試）
              </div>
            )}

            <form onSubmit={handleSaveConnection} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Apps Script Web App URL
                </label>
                <Input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  自訂通關密語（與 Apps Script 指令碼屬性 LIFE_OS_PASSPHRASE 一致）
                </label>
                <Input
                  type="password"
                  placeholder="輸入你的通關密語…"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary">
                  儲存安全設定
                </Button>
                <Button type="button" onClick={() => void syncNow()} disabled={isSyncing}>
                  <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
                  從試算表拉取同步
                </Button>
                <Button
                  type="button"
                  onClick={() => void pushAllToSheets()}
                  disabled={isSyncing || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  上傳目前資料至試算表
                </Button>
                <Button type="button" onClick={handleExportJson}>
                  <Download className="h-3.5 w-3.5" /> 匯出 JSON 備份
                </Button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <span className="text-[var(--text-muted)]">資料管理（預設為完全空白，無假資料）</span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={loadDemoData}>
                  載入 3 筆極簡範例
                </Button>
                <Button size="sm" variant="danger" onClick={clearAllData}>
                  清空本機全部紀錄
                </Button>
              </div>
            </div>
          </Card>

          {/* Feature I: Daily 07:30 Morning Briefing Auto-Push (Gmail / Telegram) */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Mail className="h-4 w-4 text-[var(--accent)]" />
                  每日 07:30 晨間簡報自動推播（Gmail / Telegram）
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  自動彙整今日課表、行程、Q1 要事、置頂倒數、微習慣與最新 3 則財經快訊；設定會自動同步至試算表 18_System_Config。
                </p>
              </div>
              <Badge tone={briefingGmailOn || briefingTgOn ? 'sage' : 'neutral'}>
                {briefingGmailOn && briefingTgOn
                  ? 'Gmail + Telegram'
                  : briefingGmailOn
                    ? 'Gmail 已啟用'
                    : briefingTgOn
                      ? 'Telegram 已啟用'
                      : '已暫停'}
              </Badge>
            </div>

            <form onSubmit={handleSaveBriefing} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Gmail 收件信箱（留空預設寄給 Google 帳號本人）
                  </label>
                  <Input
                    type="email"
                    placeholder="you@gmail.com"
                    value={briefingEmail}
                    onChange={(e) => setBriefingEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Telegram Chat ID（選填，Token 存於 Apps Script）
                  </label>
                  <Input
                    placeholder="例：123456789"
                    value={briefingTgChatId}
                    onChange={(e) => setBriefingTgChatId(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    每日推播時段（台灣時間）
                  </label>
                  <CustomSelect
                    value={briefingHour}
                    onChange={setBriefingHour}
                    options={BRIEFING_HOUR_OPTIONS}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={briefingGmailOn}
                    onChange={(e) => setBriefingGmailOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>啟用 Gmail 暖米白 HTML 晨報</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={briefingTgOn}
                    onChange={(e) => setBriefingTgOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>啟用 Telegram Bot 手機推播</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary">
                  儲存推播設定
                </Button>
                <Button
                  type="button"
                  onClick={() => void sendMorningBriefingNow()}
                  disabled={isSyncing || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <Send className="h-3.5 w-3.5" />
                  立即試寄晨間簡報
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowBriefingPreview((s) => !s)}
                >
                  {showBriefingPreview ? '收合預覽' : '預覽今日簡報內容'}
                </Button>
              </div>
            </form>

            {showBriefingPreview && (
              <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {briefingPreviewText}
              </pre>
            )}

            <p className="mt-3 text-[11px] text-[var(--text-muted)]">
              啟用排程：在 Apps Script 貼上最新版 Code.gs 後，執行一次 <code>setupMorningBriefingTrigger</code>（若要使用 Telegram，請在 Apps Script「指令碼屬性」新增 <code>TELEGRAM_BOT_TOKEN</code>）。
            </p>
          </Card>

          {/* Editable RSS Sources (18_System_Config) */}
          <Card>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Rss className="h-4 w-4 text-[var(--amber)]" />
              財經新聞 RSS 來源管理（18_System_Config）
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              已內建實測可用的 4 個中英文財經 RSS；可自由新增或移除，並同步至 Google Sheets 供排程抓取。
            </p>

            <form onSubmit={handleAddRss} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <CustomSelect
                className="sm:col-span-2"
                value={rssLang}
                onChange={(v) => setRssLang(v as 'ZH' | 'EN')}
                options={LANG_OPTIONS}
              />
              <Input
                className="sm:col-span-3"
                placeholder="媒體名稱（例：工商時報）"
                value={rssName}
                onChange={(e) => setRssName(e.target.value)}
                required
              />
              <Input
                type="url"
                className="sm:col-span-5"
                placeholder="RSS XML 網址（https://…）"
                value={rssUrl}
                onChange={(e) => setRssUrl(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入來源
              </Button>
            </form>

            <div className="mt-3 divide-y divide-[var(--border-subtle)]">
              {rssSources.map((src) => {
                const [lang, label] = src.description.split('|')
                return (
                  <div key={src.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone={lang === 'ZH' ? 'accent' : 'slate'}>{lang || 'RSS'}</Badge>
                        <span className="font-semibold text-[var(--text-primary)]">{label || src.key}</span>
                      </div>
                      <div className="font-mono-num mt-1 truncate text-[11px] text-[var(--text-muted)]">
                        {src.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSystemConfig(src.key)}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      aria-label="移除 RSS 來源"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Gemini Zone Prompt Helper */}
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Gemini 專區（00_Gemini_Zone）專屬 Prompt</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  複製貼給 Gemini（或設為自訂 Gem 系統指令），即可直接生成標準格式匯入 Google Sheets。
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => void copyPrompt()}>
                {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPrompt ? '已複製 Prompt' : '一鍵複製 Prompt'}</span>
              </Button>
            </div>
            <pre className="mt-3 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {GEMINI_ZONE_SYSTEM_PROMPT}
            </pre>
            <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
              <div className="text-xs font-semibold text-[var(--text-primary)]">日常口語交辦範例：</div>
              <pre className="mt-1 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                {GEMINI_QUICK_COMMAND_EXAMPLE}
              </pre>
            </div>
          </Card>
        </div>
      )}

      {tab === 'weekly' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">近 7 天完成任務</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--sage)]">
                {weeklyChartData.reduce((s, d) => s + d.completed, 0)} 件
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">待處理任務</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent)]">
                {data.tasks.filter((t) => t.status !== 'done').length} 件
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">在讀書籍</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">
                {data.books.filter((b) => b.status === 'reading').length} 本
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">進行中專案</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">
                {data.projects.filter((p) => p.status === 'doing').length} 項
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 text-sm font-semibold">近 7 天每日實際完成任務統計</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" name="完成任務數" fill="#8A5A3B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {tab === 'timeline' && (
        <Card>
          <h2 className="mb-4 text-sm font-semibold">個人成長時間軸（自動彙整已完成專案、里程碑與書籍）</h2>
          {growthEvents.length === 0 ? (
            <EmptyState text="當你完成專案、升學里程碑或讀完書籍時，將自動紀錄於個人成長時間軸" />
          ) : (
            <div className="space-y-5 border-l-2 border-[var(--border-strong)] pl-5">
              {growthEvents.map((ev, idx) => (
                <div key={`${ev.period}-${idx}`} className="relative">
                  <span className="absolute top-1.5 -left-[27px] h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-4 ring-[var(--bg-surface)]" />
                  <div className="font-mono-num text-xs text-[var(--accent)]">{ev.period}</div>
                  <h3 className="mt-0.5 text-sm font-semibold">{ev.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ev.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'archive' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">歷史已完成任務搜尋庫</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                className="pl-9 text-xs"
                placeholder="搜尋任務名稱或標籤…"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
              />
            </div>
          </div>

          {completedTasks.length === 0 ? (
            <EmptyState text="尚未有已完成的任務紀錄" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {completedTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <span className="font-medium">{t.title}</span>
                    {t.target && (
                      <Badge tone="neutral" className="ml-2">
                        {t.target}
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    完成於 {t.completed_at || '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
