import {
  Bell,
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Rss,
  Search,
  Send,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'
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
import { GEMINI_ZONE_SYSTEM_PROMPT } from '../../data/geminiPrompt'
import { fetchFromAppsScript } from '../../lib/api'
import {
  doesPassphraseMatchSitePassword,
  getSitePasswordHash,
  setSitePassword,
} from '../../lib/auth'
import {
  getNotificationPermission,
  playGentleChime,
  requestNotificationPermission,
  sendLocalNotification,
  type NotifPermissionState,
} from '../../lib/notifications'
import { buildPairingUrl } from '../../lib/pairing'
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

const HABIT_REMINDER_HOURS = [
  { value: '20', label: '每晚 20:30' },
  { value: '21', label: '每晚 21:30（預設）' },
  { value: '22', label: '每晚 22:30' },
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
    importBackupData,
    updateTaskStatus,
    themePreset,
    setThemePreset,
    themeMode,
    setThemeMode,
    showToast,
    upsertSystemConfig,
    upsertSystemConfigBatch,
    deleteSystemConfig,
    sendMorningBriefingNow,
    testPushNotification,
    syncSitePasswordHash,
  } = useLifeOS()

  const [tab, setTab] = useState<SystemTab>('settings')
  const [urlInput, setUrlInput] = useState(syncConfig.appsScriptUrl)
  const [passInput, setPassInput] = useState(syncConfig.passphrase)
  const [archiveSearch, setArchiveSearch] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [aiChecking, setAiChecking] = useState(false)
  const [aiStatusText, setAiStatusText] = useState<string | null>(null)
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null)

  const handleCheckAiStatus = async () => {
    setAiChecking(true)
    const res = await fetchFromAppsScript(syncConfig, 'ai_status')
    setAiChecking(false)
    if (res.ok) {
      setAiConfigured(Boolean(res.configured))
      setAiStatusText(res.message)
      showToast(res.message, res.configured ? 'success' : 'warn')
    } else {
      setAiConfigured(false)
      setAiStatusText(res.message)
      showToast(res.message, 'warn')
    }
  }

  useEffect(() => {
    setUrlInput(syncConfig.appsScriptUrl)
    setPassInput(syncConfig.passphrase)
  }, [syncConfig.appsScriptUrl, syncConfig.passphrase])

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
    upsertSystemConfigBatch(
      [
        {
          key: 'briefing_email',
          value: briefingEmail.trim(),
          description: '晨間簡報 Gmail 收件信箱（留空預設寄給 Google 帳號本人）',
        },
        {
          key: 'briefing_gmail_enabled',
          value: briefingGmailOn ? 'true' : 'false',
          description: '是否啟用 Gmail 晨間簡報',
        },
        {
          key: 'briefing_tg_enabled',
          value: briefingTgOn ? 'true' : 'false',
          description: '是否啟用 Telegram 晨間簡報',
        },
        {
          key: 'briefing_tg_chat_id',
          value: briefingTgChatId.trim(),
          description: 'Telegram Chat ID（Bot Token 請存於 Apps Script 指令碼屬性 TELEGRAM_BOT_TOKEN）',
        },
        {
          key: 'briefing_hour',
          value: briefingHour,
          description: '晨間簡報每日寄送小時（台灣時間，修改後於 Apps Script 重跑 setupMorningBriefingTrigger 生效）',
        },
      ],
      '已儲存晨間簡報設定並自動同步'
    )
  }

  // S25+ Mobile Notification & ntfy Push State
  const [notifPerm, setNotifPerm] = useState<NotifPermissionState>(() => getNotificationPermission())
  const [ntfyTopic, setNtfyTopic] = useState(() => getCfg('ntfy_topic'))
  const [ntfyEnabled, setNtfyEnabled] = useState(
    () => getCfg('notify_ntfy_enabled', 'true') !== 'false'
  )
  const [eventNotifyOn, setEventNotifyOn] = useState(
    () => getCfg('notify_event_enabled', 'true') !== 'false'
  )
  const [deadlineNotifyOn, setDeadlineNotifyOn] = useState(
    () => getCfg('notify_deadline_enabled', 'true') !== 'false'
  )
  const [habitNotifyOn, setHabitNotifyOn] = useState(
    () => getCfg('notify_habit_enabled', 'true') !== 'false'
  )
  const [habitNotifyHour, setHabitNotifyHour] = useState(() => getCfg('notify_habit_hour', '21'))
  const [copiedTopic, setCopiedTopic] = useState(false)

  // Re-sync form states whenever systemConfig is pulled from Google Sheets
  useEffect(() => {
    const read = (k: string, fallback = '') =>
      data.systemConfig.find((c) => c.key === k)?.value ?? fallback
    setBriefingEmail(read('briefing_email'))
    setBriefingGmailOn(read('briefing_gmail_enabled', 'true') !== 'false')
    setBriefingTgOn(read('briefing_tg_enabled', 'false') === 'true')
    setBriefingTgChatId(read('briefing_tg_chat_id'))
    setBriefingHour(read('briefing_hour', '7'))
    setNtfyTopic(read('ntfy_topic'))
    setNtfyEnabled(read('notify_ntfy_enabled', 'true') !== 'false')
    setEventNotifyOn(read('notify_event_enabled', 'true') !== 'false')
    setDeadlineNotifyOn(read('notify_deadline_enabled', 'true') !== 'false')
    setHabitNotifyOn(read('notify_habit_enabled', 'true') !== 'false')
    setHabitNotifyHour(read('notify_habit_hour', '21'))
  }, [data.systemConfig])

  const handleRequestBrowserNotif = async () => {
    const res = await requestNotificationPermission()
    setNotifPerm(res)
    if (res === 'granted') {
      playGentleChime()
      await sendLocalNotification(
        '✅ JC Life OS 通知已啟用',
        '番茄鐘結束與前景行程前 15 分鐘提醒已就緒！',
        'jc-life-os-welcome'
      )
      showToast('已開啟手機／瀏覽器原生通知權限', 'success')
    } else if (res === 'denied') {
      showToast('通知權限已被封鎖，請至瀏覽器網站設定手動允許通知', 'warn')
    }
  }

  const handleTestLocalNotif = async () => {
    if (notifPerm !== 'granted') {
      await handleRequestBrowserNotif()
      return
    }
    playGentleChime()
    const ok = await sendLocalNotification(
      '🔔 JC Life OS 本機通知測試',
      '這是一則 S25+ PWA 原生系統通知與觸覺震動測試！',
      'jc-life-os-local-test'
    )
    if (ok) {
      showToast('已觸發本機系統通知＋震動', 'success')
    } else {
      showToast('此瀏覽器環境不支援原生通知，建議使用下方 ntfy 背景推播', 'warn')
    }
  }

  const generatePrivateNtfyTopic = () => {
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(6)))
      .map((b) => b.toString(36).padStart(2, '0'))
      .join('')
      .slice(0, 10)
    setNtfyTopic(`jc-lifeos-${rand}`)
  }

  const handleSaveNotifySettings = (e: React.FormEvent) => {
    e.preventDefault()
    upsertSystemConfigBatch(
      [
        {
          key: 'ntfy_topic',
          value: ntfyTopic.trim(),
          description: 'ntfy.sh 私密推播頻道名稱（於 S25+ ntfy App 訂閱同一名稱）',
        },
        {
          key: 'notify_ntfy_enabled',
          value: ntfyEnabled ? 'true' : 'false',
          description: '是否啟用 ntfy 背景推播',
        },
        {
          key: 'notify_event_enabled',
          value: eventNotifyOn ? 'true' : 'false',
          description: '行程與固定課表開始前 15 分鐘提醒',
        },
        {
          key: 'notify_deadline_enabled',
          value: deadlineNotifyOn ? 'true' : 'false',
          description: '考試與專案截止日前一天 09:00 預警',
        },
        {
          key: 'notify_habit_enabled',
          value: habitNotifyOn ? 'true' : 'false',
          description: '晚間微習慣未打卡防斷鏈提醒',
        },
        {
          key: 'notify_habit_hour',
          value: habitNotifyHour,
          description: '晚間微習慣提醒小時（台灣時間）',
        },
      ],
      '已儲存手機通知設定並自動同步'
    )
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

  // Cross-device QR pairing (PC -> S25+)
  const [showPairQr, setShowPairQr] = useState(false)
  const [pairQrDataUrl, setPairQrDataUrl] = useState('')
  const [pairUrl, setPairUrl] = useState('')
  const [passMatchesLogin, setPassMatchesLogin] = useState(true)
  const [includeSeparatePass, setIncludeSeparatePass] = useState(true)
  const [copiedPairLink, setCopiedPairLink] = useState(false)

  useEffect(() => {
    let active = true
    if (!showPairQr || !syncConfig.appsScriptUrl) {
      setPairQrDataUrl('')
      setPairUrl('')
      return
    }
    void (async () => {
      const same = await doesPassphraseMatchSitePassword(syncConfig.passphrase)
      if (!active) return
      setPassMatchesLogin(same)
      const url = buildPairingUrl({
        v: 1,
        u: syncConfig.appsScriptUrl,
        h: getSitePasswordHash() || undefined,
        same,
        p: !same && includeSeparatePass ? syncConfig.passphrase : undefined,
        tp: themePreset,
        tm: themeMode,
      })
      setPairUrl(url)
      try {
        const dataUrl = await QRCode.toDataURL(url, {
          width: 220,
          margin: 2,
          color: { dark: '#2A2520', light: '#FFFFFF' },
        })
        if (active) setPairQrDataUrl(dataUrl)
      } catch {
        if (active) setPairQrDataUrl('')
      }
    })()
    return () => {
      active = false
    }
  }, [showPairQr, syncConfig.appsScriptUrl, syncConfig.passphrase, includeSeparatePass, themePreset, themeMode])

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
    const hash = await setSitePassword(newSitePwd.trim())
    syncSitePasswordHash(hash)
    setNewSitePwd('')
    setConfirmSitePwd('')
    showToast('進站密碼已更新，並同步雜湊至雲端（電腦與手機登入密碼保持一致）', 'success')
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

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupData(reader.result)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(GEMINI_ZONE_SYSTEM_PROMPT)
    setCopiedPrompt(true)
    window.setTimeout(() => setCopiedPrompt(false), 2000)
  }

  return (
    <div>
      <PageHeader title="覆盤與系統" />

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
              進站密碼
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              電腦與手機共用同一組密碼。
            </p>
            <form onSubmit={(e) => void handleUpdateSitePassword(e)} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                type="password"
                className="sm:col-span-5"
                placeholder="新密碼（至少 4 碼）"
                value={newSitePwd}
                onChange={(e) => setNewSitePwd(e.target.value)}
                required
              />
              <Input
                type="password"
                className="sm:col-span-5"
                placeholder="確認新密碼"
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
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Lock className="h-4 w-4 text-[var(--sage)]" />
                雲端同步（Google Sheets）
              </h2>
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
                    ? '同步中…'
                    : syncState === 'pending'
                      ? `待補傳 ${pendingSheetCount}`
                      : syncState === 'error'
                        ? '連線異常'
                        : `已同步${syncConfig.lastSyncedAt ? ` · ${syncConfig.lastSyncedAt}` : ''}`}
              </Badge>
            </div>

            {syncError && (
              <div className="mt-3 rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-3 py-2 text-xs text-[var(--rust)]">
                同步錯誤：{syncError}
              </div>
            )}

            <form onSubmit={handleSaveConnection} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Apps Script 網址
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
                  通關密語
                </label>
                <Input
                  type="password"
                  placeholder="輸入通關密語"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary">
                  儲存
                </Button>
                <Button type="button" onClick={() => void syncNow()} disabled={isSyncing}>
                  <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
                  拉取同步
                </Button>
                <Button
                  type="button"
                  onClick={() => void pushAllToSheets()}
                  disabled={isSyncing || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  上傳全部
                </Button>
                <Button type="button" onClick={handleExportJson}>
                  <Download className="h-3.5 w-3.5" /> 匯出備份
                </Button>
                <Button
                  type="button"
                  id="btn-import-json"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" /> 匯入還原
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </div>
            </form>

            {/* PC <-> S25+ QR Code Quick Pairing */}
            <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <QrCode className="h-4 w-4 text-[var(--accent)]" />
                  手機掃碼配對
                </div>
                <Button
                  id="btn-toggle-pair-qr"
                  type="button"
                  size="sm"
                  variant={showPairQr ? 'ghost' : 'primary'}
                  disabled={!syncConfig.appsScriptUrl}
                  onClick={() => setShowPairQr((s) => !s)}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  {showPairQr ? '隱藏 QR' : '顯示 QR Code'}
                </Button>
              </div>

              {!syncConfig.appsScriptUrl && (
                <p className="mt-2 text-[11px] text-[var(--amber)]">
                  請先在上方填入並儲存電腦的 Apps Script 網址與通關密語，即可產生 S25+ 一鍵配對碼。
                </p>
              )}

              {showPairQr && syncConfig.appsScriptUrl && (
                <div className="mt-4 flex flex-col items-center gap-4 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-start">
                  <div className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-white p-3 shadow-xs">
                    {pairQrDataUrl ? (
                      <img
                        src={pairQrDataUrl}
                        alt="S25+ 手機配對 QR Code"
                        className="h-44 w-44"
                      />
                    ) : (
                      <div className="flex h-44 w-44 items-center justify-center text-xs text-[var(--text-muted)]">
                        產生中…
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={passMatchesLogin ? 'sage' : 'amber'}>
                        {passMatchesLogin
                          ? '零明文安全配對（QR 不含密碼）'
                          : '獨立通關密語模式'}
                      </Badge>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        於瀏覽器本地生成，不經過任何外部伺服器
                      </span>
                    </div>

                    {!passMatchesLogin && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
                        <input
                          type="checkbox"
                          checked={includeSeparatePass}
                          onChange={(e) => setIncludeSeparatePass(e.target.checked)}
                          className="accent-[var(--accent)]"
                        />
                        <span>同時帶入 Apps Script 通關密語（限本人手機親自掃描，掃後網址列即自動清除）</span>
                      </label>
                    )}

                    <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed">
                      <li>拿起 S25+ 開啟相機掃描左側 QR Code（或點下方複製配對連結傳給自己）。</li>
                      <li>手機開啟頁面後，只需輸入<strong>與電腦相同的登入密碼</strong>。</li>
                      <li>解鎖瞬間即自動從 Google Sheets 同步電腦的全部資料，之後修改皆全自動雙向同步！</li>
                    </ol>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          if (!pairUrl) return
                          void navigator.clipboard.writeText(pairUrl)
                          setCopiedPairLink(true)
                          showToast('已複製手機配對連結（含 #pair 片段，不會送至伺服器）', 'success')
                          window.setTimeout(() => setCopiedPairLink(false), 2000)
                        }}
                      >
                        {copiedPairLink ? (
                          <Check className="h-3.5 w-3.5 text-[var(--sage)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedPairLink ? '已複製配對連結' : '複製手機配對連結'}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <span className="text-[var(--text-muted)]">資料管理</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (
                      window.confirm(
                        '確定要載入 3 筆極簡範例嗎？目前的本機與雲端紀錄將被範例覆蓋（會保留登入密碼與 RSS 設定）。'
                      )
                    ) {
                      loadDemoData()
                    }
                  }}
                >
                  載入 3 筆極簡範例
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (
                      window.confirm(
                        '確定要清空全部紀錄嗎？此動作會同步清空 Google Sheets（但會保留登入密碼與 RSS 設定），建議先匯出 JSON 備份。'
                      )
                    ) {
                      clearAllData()
                    }
                  }}
                >
                  清空全部紀錄
                </Button>
              </div>
            </div>
          </Card>

          {/* Built-in Gemini AI Assistant Setup Card */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  Gemini AI 秘書
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  於 Apps Script 指令碼屬性設定 <code>GEMINI_API_KEY</code> 即可啟用（<code>Ctrl+J</code> 開啟）。
                </p>
              </div>
              <div className="flex items-center gap-2">
                {aiConfigured !== null && (
                  <Badge tone={aiConfigured ? 'sage' : 'amber'}>
                    {aiConfigured ? '已就緒' : '未設定'}
                  </Badge>
                )}
                <Button
                  type="button"
                  id="btn-check-ai-status"
                  size="sm"
                  variant="primary"
                  onClick={() => void handleCheckAiStatus()}
                  disabled={aiChecking || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiChecking ? '檢查中…' : '測試連線'}
                </Button>
              </div>
            </div>

            {aiStatusText && (
              <div className="mt-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                {aiStatusText}
              </div>
            )}
          </Card>

          {/* S25+ Mobile Notifications & Smart Background Push (PWA + ntfy) */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Smartphone className="h-4 w-4 text-[var(--accent)]" />
                手機通知與提醒
              </h2>
              <Badge
                tone={
                  notifPerm === 'granted' || (ntfyEnabled && ntfyTopic)
                    ? 'sage'
                    : notifPerm === 'denied'
                      ? 'rust'
                      : 'amber'
                }
              >
                {notifPerm === 'granted'
                  ? '已授權'
                  : notifPerm === 'denied'
                    ? '已封鎖'
                    : '待授權'}
              </Badge>
            </div>

            {/* Layer 1: Browser / PWA Native Notification */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
                本機通知（番茄鐘、課前 15 分鐘）
              </div>
              <div className="flex flex-wrap gap-2">
                {notifPerm !== 'granted' && (
                  <Button size="sm" variant="primary" onClick={() => void handleRequestBrowserNotif()}>
                    開啟權限
                  </Button>
                )}
                <Button size="sm" onClick={() => void handleTestLocalNotif()}>
                  測試通知
                </Button>
              </div>
            </div>

            {/* Layer 2: Background Push via ntfy */}
            <form onSubmit={handleSaveNotifySettings} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    ntfy 私密頻道
                  </label>
                  <div className="flex gap-1.5">
                    <Input
                      placeholder="例：jc-lifeos-8k92x7p1"
                      value={ntfyTopic}
                      onChange={(e) => setNtfyTopic(e.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={generatePrivateNtfyTopic}
                      title="隨機產生難以猜測的私密頻道名稱"
                      className="shrink-0"
                    >
                      <Shuffle className="h-3.5 w-3.5" /> 隨機
                    </Button>
                    {ntfyTopic && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard.writeText(ntfyTopic)
                          setCopiedTopic(true)
                          window.setTimeout(() => setCopiedTopic(false), 1800)
                        }}
                        className="shrink-0"
                        title="複製頻道名稱到 ntfy App"
                      >
                        {copiedTopic ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    晚間微習慣提醒時間
                  </label>
                  <CustomSelect
                    value={habitNotifyHour}
                    onChange={setHabitNotifyHour}
                    options={HABIT_REMINDER_HOURS}
                  />
                </div>

                <div className="flex items-end sm:col-span-3">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={ntfyEnabled}
                      onChange={(e) => setNtfyEnabled(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    <span>啟用 ntfy 背景推播</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={eventNotifyOn}
                    onChange={(e) => setEventNotifyOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>行程與課前 15 分鐘提醒</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={deadlineNotifyOn}
                    onChange={(e) => setDeadlineNotifyOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>考試／專案前一天 09:00 預警</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={habitNotifyOn}
                    onChange={(e) => setHabitNotifyOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>晚間未打卡微習慣防斷鏈提醒</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary">
                  儲存通知設定
                </Button>
                <Button
                  type="button"
                  onClick={() => void testPushNotification()}
                  disabled={isSyncing || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <Send className="h-3.5 w-3.5" />
                  發送測試背景推播到 S25+
                </Button>
              </div>
            </form>

            <p className="mt-3 text-[11px] text-[var(--text-muted)]">
              於手機 ntfy App 訂閱相同頻道即可接收背景推播。
            </p>
          </Card>

          {/* Daily Morning Briefing */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Mail className="h-4 w-4 text-[var(--accent)]" />
                每日晨間簡報（Gmail / Telegram）
              </h2>
              <Badge tone={briefingGmailOn || briefingTgOn ? 'sage' : 'neutral'}>
                {briefingGmailOn && briefingTgOn
                  ? 'Gmail + Telegram'
                  : briefingGmailOn
                    ? 'Gmail'
                    : briefingTgOn
                      ? 'Telegram'
                      : '已暫停'}
              </Badge>
            </div>

            <form onSubmit={handleSaveBriefing} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Gmail 收件信箱
                  </label>
                  <Input
                    type="email"
                    placeholder="留空預設寄給本人"
                    value={briefingEmail}
                    onChange={(e) => setBriefingEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Telegram Chat ID
                  </label>
                  <Input
                    placeholder="選填"
                    value={briefingTgChatId}
                    onChange={(e) => setBriefingTgChatId(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    推播時間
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
                  <span>Gmail</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={briefingTgOn}
                    onChange={(e) => setBriefingTgOn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Telegram</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary">
                  儲存
                </Button>
                <Button
                  type="button"
                  onClick={() => void sendMorningBriefingNow()}
                  disabled={isSyncing || !syncConfig.appsScriptUrl || !syncConfig.passphrase}
                >
                  <Send className="h-3.5 w-3.5" />
                  試寄簡報
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowBriefingPreview((s) => !s)}
                >
                  {showBriefingPreview ? '收合預覽' : '預覽'}
                </Button>
              </div>
            </form>

            {showBriefingPreview && (
              <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {briefingPreviewText}
              </pre>
            )}
          </Card>

          {/* Editable RSS Sources */}
          <Card>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Rss className="h-4 w-4 text-[var(--amber)]" />
              財經新聞 RSS 來源
            </h2>

            <form onSubmit={handleAddRss} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <CustomSelect
                className="sm:col-span-2"
                value={rssLang}
                onChange={(v) => setRssLang(v as 'ZH' | 'EN')}
                options={LANG_OPTIONS}
              />
              <Input
                className="sm:col-span-3"
                placeholder="媒體名稱"
                value={rssName}
                onChange={(e) => setRssName(e.target.value)}
                required
              />
              <Input
                type="url"
                className="sm:col-span-5"
                placeholder="RSS 網址"
                value={rssUrl}
                onChange={(e) => setRssUrl(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入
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
              <h2 className="text-sm font-semibold">Gemini 同步 Prompt</h2>
              <Button size="sm" variant="primary" onClick={() => void copyPrompt()}>
                {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPrompt ? '已複製' : '複製'}</span>
              </Button>
            </div>
            <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {GEMINI_ZONE_SYSTEM_PROMPT}
            </pre>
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
            <EmptyState text="尚無成長紀錄" />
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
            <EmptyState text="尚無已完成任務" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {completedTasks.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium">{t.title}</span>
                    {t.target && (
                      <Badge tone="neutral" className="ml-2">
                        {t.target}
                      </Badge>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">
                      完成於 {t.completed_at || '—'}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        updateTaskStatus(t.id, 'inbox')
                        showToast(`已恢復「${t.title}」至收件匣`, 'success')
                      }}
                    >
                      <RotateCcw className="h-3 w-3" /> 恢復
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
