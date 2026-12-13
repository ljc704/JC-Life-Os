import { CheckSquare, Plus, Square, Wand2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { addDaysISO, diffDays, getTodayISO } from '../../lib/utils'
import type { ProjectItem, ProjectStatus } from '../../types/lifeos'
import { Badge, Button, Card, EmptyState, Input, PageHeader, ProgressBar, SubTabs } from '../ui/Primitives'

type ProjectTab = 'kanban' | 'gantt' | 'subtasks'

const COLUMNS: { id: ProjectStatus; label: string; tone: 'neutral' | 'accent' | 'amber' | 'sage' }[] = [
  { id: 'todo', label: '未開始', tone: 'neutral' },
  { id: 'doing', label: '進行中', tone: 'accent' },
  { id: 'waiting', label: '等待中', tone: 'amber' },
  { id: 'done', label: '已完成', tone: 'sage' },
]

const SUBTASK_TEMPLATES = [
  {
    name: '期末報告標準流程',
    items: ['訂定題目與架構大綱', '蒐集文獻與實證資料', '撰寫主體與圖表', '製作簡報與計時彩排'],
  },
  {
    name: '量化策略回測上線清單',
    items: ['清理無前視偏誤歷史資料', '實作訊號與部位控管', '樣本外測試與手續費滑價檢驗', '撰寫策略檢討日誌'],
  },
]

export function ProjectsModule() {
  const {
    data,
    addProject,
    updateProjectStatus,
    toggleSubtask,
    addSubtask,
    applySubtaskTemplate,
  } = useLifeOS()

  const [tab, setTab] = useState<ProjectTab>('kanban')
  const [selectedProjectId, setSelectedProjectId] = useState<string>(data.projects[0]?.id || '')
  const [newSubtask, setNewSubtask] = useState('')

  // New project form
  const today = getTodayISO()
  const [pTitle, setPTitle] = useState('')
  const [pCategory, setPCategory] = useState('課業')
  const [pEnd, setPEnd] = useState(addDaysISO(today, 21))

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!pTitle.trim()) return
    addProject({
      title: pTitle.trim(),
      category: pCategory,
      status: 'todo',
      start_date: today,
      end_date: pEnd,
      progress: 0,
    })
    setPTitle('')
  }

  // Gantt timeline range
  const ganttRange = useMemo(() => {
    const valid = data.projects.filter((p) => p.start_date && p.end_date)
    if (valid.length === 0) return { min: today, totalDays: 30 }
    const min = valid.reduce((a, b) => (a.start_date < b.start_date ? a : b)).start_date
    const max = valid.reduce((a, b) => (a.end_date > b.end_date ? a : b)).end_date
    return { min, totalDays: Math.max(14, diffDays(min, max) + 2) }
  }, [data.projects, today])

  const selectedProject: ProjectItem | undefined =
    data.projects.find((p) => p.id === selectedProjectId) ?? data.projects[0]
  const activeSubtasks = data.subtasks.filter((s) => s.project_id === selectedProject?.id)

  return (
    <div>
      <PageHeader
        title="專案與目標"
        subtitle="Kanban 狀態看板、多專案重疊期甘特圖與子任務標準模板庫"
      />

      <Card className="mb-5">
        <form onSubmit={handleCreateProject} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-5"
            placeholder="新專案名稱…"
            value={pTitle}
            onChange={(e) => setPTitle(e.target.value)}
            required
          />
          <Input
            className="sm:col-span-3"
            placeholder="分類（如：量化研究、課業）"
            value={pCategory}
            onChange={(e) => setPCategory(e.target.value)}
          />
          <Input
            type="date"
            className="sm:col-span-2"
            value={pEnd}
            onChange={(e) => setPEnd(e.target.value)}
          />
          <Button type="submit" variant="primary" className="sm:col-span-2">
            <Plus className="h-4 w-4" /> 新增專案
          </Button>
        </form>
      </Card>

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'kanban', label: '專案看板', count: data.projects.length },
          { id: 'gantt', label: '甘特圖時間軸' },
          { id: 'subtasks', label: '子任務與模板庫', count: data.subtasks.length },
        ]}
      />

      {tab === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = data.projects.filter((p) => p.status === col.id)
            return (
              <div
                key={col.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/55 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">{col.label}</span>
                  <Badge tone={col.tone}>{items.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <EmptyState text="無專案" />
                  ) : (
                    items.map((p) => {
                      const daysLeft = diffDays(today, p.end_date)
                      return (
                        <Card key={p.id} className="p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone="neutral">{p.category}</Badge>
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              {p.status === 'done'
                                ? '已完成'
                                : daysLeft >= 0
                                  ? `剩 ${daysLeft} 天`
                                  : `逾期 ${Math.abs(daysLeft)} 天`}
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold">{p.title}</h3>
                          <div className="mt-2.5 space-y-1">
                            <div className="font-mono-num flex justify-between text-[11px] text-[var(--text-muted)]">
                              <span>進度</span>
                              <span>{p.progress}%</span>
                            </div>
                            <ProgressBar value={p.progress} tone={p.status === 'done' ? 'sage' : 'accent'} />
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1 border-t border-[var(--border-subtle)] pt-2">
                            {COLUMNS.filter((c) => c.id !== p.status).map((target) => (
                              <button
                                key={target.id}
                                type="button"
                                onClick={() => updateProjectStatus(p.id, target.id)}
                                className="cursor-pointer rounded-md bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                              >
                                → {target.label}
                              </button>
                            ))}
                          </div>
                        </Card>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'gantt' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">多專案重疊期甘特圖</h2>
              <p className="text-xs text-[var(--text-muted)]">
                紅棕色垂直線標示今天（{today}），一眼看出同時進行中的專案重疊壓力
              </p>
            </div>
            <Badge tone="accent">總跨度 {ganttRange.totalDays} 天</Badge>
          </div>

          <div className="space-y-3 overflow-x-auto">
            {data.projects.map((p) => {
              const startOffset = Math.max(0, diffDays(ganttRange.min, p.start_date))
              const duration = Math.max(2, diffDays(p.start_date, p.end_date))
              const leftPct = (startOffset / ganttRange.totalDays) * 100
              const widthPct = Math.min(100 - leftPct, (duration / ganttRange.totalDays) * 100)
              const todayPct = Math.max(
                0,
                Math.min(100, (diffDays(ganttRange.min, today) / ganttRange.totalDays) * 100)
              )

              return (
                <div key={p.id} className="min-w-[520px]">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">{p.title}</span>
                    <span className="font-mono-num text-[var(--text-muted)]">
                      {p.start_date} ～ {p.end_date}（{p.progress}%）
                    </span>
                  </div>
                  <div className="relative h-7 rounded-lg bg-[var(--bg-surface-2)]">
                    <div
                      className="absolute inset-y-0 z-10 w-[2px] bg-[var(--rust)]/70"
                      style={{ left: `${todayPct}%` }}
                      title="今天"
                    />
                    <div
                      className="absolute top-1 bottom-1 flex items-center rounded-md px-2 text-[11px] font-medium text-[var(--accent-fg)]"
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.max(8, widthPct)}%`,
                        backgroundColor:
                          p.status === 'done'
                            ? 'var(--sage)'
                            : p.status === 'waiting'
                              ? 'var(--amber)'
                              : 'var(--accent)',
                      }}
                    >
                      <span className="truncate">{p.category}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {tab === 'subtasks' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">專案子任務清單</h2>
              <select
                value={selectedProject?.id || ''}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
              >
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}（{p.progress}%）
                  </option>
                ))}
              </select>
            </div>

            {selectedProject && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    addSubtask(selectedProject.id, newSubtask)
                    setNewSubtask('')
                  }}
                  className="mb-4 flex gap-2"
                >
                  <Input
                    placeholder="為此專案新增子任務…"
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                  />
                  <Button type="submit" variant="primary" size="sm">
                    <Plus className="h-4 w-4" /> 新增
                  </Button>
                </form>

                {activeSubtasks.length === 0 ? (
                  <EmptyState text="尚未建立子任務，可從右側套用標準模板" />
                ) : (
                  <div className="space-y-2">
                    {activeSubtasks.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSubtask(s.id)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-left text-sm hover:border-[var(--border-strong)]"
                      >
                        {s.is_done ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-[var(--sage)]" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        )}
                        <span className={s.is_done ? 'text-[var(--text-muted)] line-through' : ''}>
                          {s.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </Card>

          <Card>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Wand2 className="h-4 w-4 text-[var(--accent)]" />
              標準模板庫
            </h3>
            <p className="mb-3 text-xs text-[var(--text-muted)]">
              一鍵把常用流程展開成目前所選專案的子任務清單。
            </p>
            <div className="space-y-3">
              {SUBTASK_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.name}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <div className="text-sm font-medium">{tpl.name}</div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-[var(--text-muted)]">
                    {tpl.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                  {selectedProject && (
                    <Button
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => applySubtaskTemplate(selectedProject.id, tpl.items)}
                    >
                      套用至「{selectedProject.title.slice(0, 10)}…」
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
