import {
  Check,
  Copy,
  Download,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
  UploadCloud,
} from 'lucide-react'
import { useState } from 'react'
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
import { cn } from '../../lib/utils'
import { Badge, Button, Card, EmptyState, Input, PageHeader, SubTabs } from '../ui/Primitives'

type SystemTab = 'weekly' | 'timeline' | 'archive' | 'settings'

const WEEKLY_DATA = [
  { day: '週一', completed: 5, focusHours: 4.5 },
  { day: '週二', completed: 4, focusHours: 3.8 },
  { day: '週三', completed: 6, focusHours: 5.2 },
  { day: '週四', completed: 3, focusHours: 3.1 },
  { day: '週五', completed: 5, focusHours: 4.4 },
  { day: '週六', completed: 4, focusHours: 3.5 },
  { day: '週日', completed: 3, focusHours: 2.8 },
]

const GROWTH_TIMELINE = [
  { period: '2026 年 12 月', title: '啟動 JC Life OS 個人系統建置', detail: '確立 14 大分類、Gemini 專區自動化同步與暖米白紙感介面原型。' },
  { period: '2026 年 11 月', title: '完成台股雙動能策略回測 v1.2', detail: '加入波動率濾網，顯著改善最大回撤並整理成研究筆記。' },
  { period: '2026 年 10 月', title: '確立研究所推甄與專題研究方向', detail: '完成 10 篇核心文獻整理並與指導教授對齊研究架構。' },
  { period: '2026 年 09 月', title: '建立穩定閱讀與資產月結節奏', detail: '連續 3 個月執行現金／台股／美股月度淨值追蹤與每日閱讀習慣。' },
]

export function SystemModule() {
  const {
    data,
    syncConfig,
    updateSyncConfig,
    syncNow,
    pushAllToSheets,
    isSyncing,
    resetDemoData,
    themePreset,
    setThemePreset,
    themeMode,
    setThemeMode,
    showToast,
  } = useLifeOS()

  const [tab, setTab] = useState<SystemTab>('settings')
  const [urlInput, setUrlInput] = useState(syncConfig.appsScriptUrl)
  const [passInput, setPassInput] = useState(syncConfig.passphrase)
  const [archiveSearch, setArchiveSearch] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const completedTasks = data.tasks.filter(
    (t) =>
      t.status === 'done' &&
      (!archiveSearch.trim() ||
        t.title.includes(archiveSearch) ||
        t.target.includes(archiveSearch))
  )

  const handleSaveConnection = (e: React.FormEvent) => {
    e.preventDefault()
    updateSyncConfig({
      appsScriptUrl: urlInput.trim(),
      passphrase: passInput.trim(),
    })
    showToast('已安全儲存至本機 localStorage（不會寫入 GitHub 程式碼）', 'success')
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
        subtitle="每週統計、成長時間軸、歷史已完成庫、安全同步連線與主題外觀切換"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'settings', label: '同步設定與主題' },
          { id: 'weekly', label: '每週自動統計' },
          { id: 'timeline', label: '成長時間軸' },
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

          {/* Security Isolated Apps Script Config */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="h-4 w-4 text-[var(--sage)]" />
                  Google Sheets + Apps Script 安全連線設定
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  本系統程式碼完全不含試算表網址或金鑰；所有憑證皆僅存於此裝置瀏覽器的 `localStorage`。
                </p>
              </div>
              <Badge tone={syncConfig.appsScriptUrl && syncConfig.passphrase ? 'sage' : 'amber'}>
                {syncConfig.appsScriptUrl && syncConfig.passphrase ? '已綁定雲端端點' : '本機展示模式'}
              </Badge>
            </div>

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
                  自訂通關密語（Passphrase，與後端 Apps Script 一致）
                </label>
                <Input
                  type="password"
                  placeholder="輸入你設定的私人通關密語…"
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
                <Button type="button" variant="ghost" onClick={resetDemoData}>
                  <RotateCcw className="h-3.5 w-3.5" /> 重置示範資料
                </Button>
              </div>
            </form>

            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)]">
                Google Apps Script 快速綁定步驟（對應倉庫內的 apps-script/Code.gs）：
              </div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>建立私人試算表 <code>JC_Life_OS_DB</code> → 上方「擴充功能 → Apps Script」貼入 <code>Code.gs</code>。</li>
                <li>至左側「專案設定 → 指令碼屬性」新增 <code>LIFE_OS_PASSPHRASE</code>（設定你的通關密語）。</li>
                <li>執行 <code>setupSheets</code>（一鍵建立全部工作表）與 <code>setupHourlyRssTrigger</code>（每小時財經 RSS 排程）。</li>
                <li>右上角「部署 → 新增部署作業 → 網頁應用程式」（執行身分：我、存取：所有人），將網址貼到上方即完成！</li>
              </ol>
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
              <div className="text-xs text-[var(--text-muted)]">本週完成任務</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--sage)]">30 件</div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">累積專注時數</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent)]">27.3 hr</div>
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
            <h2 className="mb-4 text-sm font-semibold">本週每日任務完成與專注趨勢</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={WEEKLY_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" name="完成任務數" fill="#8A5A3B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="focusHours" name="專注時數 (hr)" fill="#4A6F5A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {tab === 'timeline' && (
        <Card>
          <h2 className="mb-4 text-sm font-semibold">每月與年度個人成長時間軸</h2>
          <div className="space-y-5 border-l-2 border-[var(--border-strong)] pl-5">
            {GROWTH_TIMELINE.map((ev) => (
              <div key={ev.period} className="relative">
                <span className="absolute top-1.5 -left-[27px] h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-4 ring-[var(--bg-surface)]" />
                <div className="font-mono-num text-xs text-[var(--accent)]">{ev.period}</div>
                <h3 className="mt-0.5 text-sm font-semibold">{ev.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {ev.detail}
                </p>
              </div>
            ))}
          </div>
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
            <EmptyState text="找不到符合的已完成紀錄" />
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
