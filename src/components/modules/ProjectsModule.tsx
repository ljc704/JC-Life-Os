import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { CheckSquare, GripVertical, Pencil, Plus, Square, Trash2, Wand2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { addDaysISO, cn, diffDays, getTodayISO } from '../../lib/utils'
import type { ProjectItem, ProjectStatus } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  SubTabs,
} from '../ui/Primitives'

type ProjectTab = 'kanban' | 'gantt' | 'subtasks'

const COLUMNS: { id: ProjectStatus; label: string; tone: 'neutral' | 'accent' | 'amber' | 'sage' }[] = [
  { id: 'todo', label: '未開始', tone: 'neutral' },
  { id: 'doing', label: '進行中', tone: 'accent' },
  { id: 'waiting', label: '等待中', tone: 'amber' },
  { id: 'done', label: '已完成', tone: 'sage' },
]

const STATUS_OPTIONS = COLUMNS.map((c) => ({ value: c.id, label: c.label }))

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

function DraggableProjectCard({
  project,
  today,
  onEdit,
  onDelete,
  onMoveStatus,
}: {
  project: ProjectItem
  today: string
  onEdit: () => void
  onDelete: () => void
  onMoveStatus: (st: ProjectStatus) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: project.id,
    data: { project },
  })
  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined
  const daysLeft = diffDays(today, project.end_date)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('paper-card rounded-2xl p-3.5 transition-opacity', isDragging && 'opacity-35')}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            {...listeners}
            {...attributes}
            className="cursor-grab touch-none text-[var(--text-muted)] hover:text-[var(--accent)] active:cursor-grabbing"
            aria-label={`拖曳專案：${project.title}`}
            title="拖曳卡片切換看板欄位"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <Badge tone="neutral">{project.category}</Badge>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onEdit}
            className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
            aria-label="編輯專案"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
            aria-label="刪除專案"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <h3 className="mt-2 text-sm font-semibold">{project.title}</h3>
      <div className="font-mono-num mt-1 text-[11px] text-[var(--text-muted)]">
        {project.status === 'done'
          ? '已完成'
          : daysLeft >= 0
            ? `剩 ${daysLeft} 天（${project.end_date}）`
            : `逾期 ${Math.abs(daysLeft)} 天`}
      </div>

      <div className="mt-2.5 space-y-1">
        <div className="font-mono-num flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>進度</span>
          <span>{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} tone={project.status === 'done' ? 'sage' : 'accent'} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1 border-t border-[var(--border-subtle)] pt-2">
        {COLUMNS.filter((c) => c.id !== project.status).map((target) => (
          <button
            key={target.id}
            type="button"
            onClick={() => onMoveStatus(target.id)}
            className="cursor-pointer rounded-md bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            → {target.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function DroppableKanbanColumn({
  id,
  label,
  tone,
  count,
  children,
}: {
  id: string
  label: string
  tone: 'neutral' | 'accent' | 'amber' | 'sage'
  count: number
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/55 p-3 transition-all',
        isOver && 'border-[var(--accent)] ring-2 ring-[var(--accent)]/60 bg-[var(--accent-soft)]/35'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-sm font-semibold">{label}</span>
        <Badge tone={tone}>{count}</Badge>
      </div>
      {children}
    </div>
  )
}

export function ProjectsModule() {
  const {
    data,
    addProject,
    updateProject,
    updateProjectStatus,
    deleteProject,
    toggleSubtask,
    addSubtask,
    updateSubtask,
    deleteSubtask,
    applySubtaskTemplate,
  } = useLifeOS()

  const [tab, setTab] = useState<ProjectTab>('kanban')
  const [selectedProjectId, setSelectedProjectId] = useState<string>(data.projects[0]?.id || '')
  const [newSubtask, setNewSubtask] = useState('')
  const [editingSubId, setEditingSubId] = useState<string | null>(null)
  const [editingSubText, setEditingSubText] = useState('')
  const [draggingProject, setDraggingProject] = useState<ProjectItem | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } })
  )

  const today = getTodayISO()
  const [pTitle, setPTitle] = useState('')
  const [pCategory, setPCategory] = useState('')
  const [pStart, setPStart] = useState(today)
  const [pEnd, setPEnd] = useState(addDaysISO(today, 21))

  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null)
  const [epTitle, setEpTitle] = useState('')
  const [epCat, setEpCat] = useState('')
  const [epStatus, setEpStatus] = useState<ProjectStatus>('todo')
  const [epStart, setEpStart] = useState('')
  const [epEnd, setEpEnd] = useState('')

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!pTitle.trim()) return
    addProject({
      title: pTitle.trim(),
      category: pCategory.trim() || '一般',
      status: 'todo',
      start_date: pStart || today,
      end_date: pEnd || addDaysISO(today, 14),
      progress: 0,
    })
    setPTitle('')
    setPCategory('')
  }

  const openEditProject = (p: ProjectItem) => {
    setEditingProject(p)
    setEpTitle(p.title)
    setEpCat(p.category)
    setEpStatus(p.status)
    setEpStart(p.start_date)
    setEpEnd(p.end_date)
  }

  const saveEditProject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingProject || !epTitle.trim()) return
    updateProject(editingProject.id, {
      title: epTitle.trim(),
      category: epCat.trim() || '一般',
      status: epStatus,
      start_date: epStart,
      end_date: epEnd,
    })
    setEditingProject(null)
  }

  const handleDragStart = (event: DragStartEvent) => {
    const found = data.projects.find((p) => p.id === event.active.id)
    setDraggingProject(found ?? null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggingProject(null)
    const { active, over } = event
    if (!over) return
    const targetStatus = String(over.id) as ProjectStatus
    if (['todo', 'doing', 'waiting', 'done'].includes(targetStatus)) {
      const proj = data.projects.find((p) => p.id === active.id)
      if (proj && proj.status !== targetStatus) {
        updateProjectStatus(proj.id, targetStatus)
      }
    }
  }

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
        subtitle="支援拖曳卡片切換狀態的 Kanban 看板、多專案重疊期甘特圖與子任務標準模板庫"
      />

      <Card className="mb-5">
        <form onSubmit={handleCreateProject} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-4"
            placeholder="新專案名稱…"
            value={pTitle}
            onChange={(e) => setPTitle(e.target.value)}
            required
          />
          <Input
            className="sm:col-span-2"
            placeholder="分類（例：課業）"
            value={pCategory}
            onChange={(e) => setPCategory(e.target.value)}
          />
          <DatePicker className="sm:col-span-2" value={pStart} onChange={setPStart} placeholder="開始日" />
          <DatePicker className="sm:col-span-2" value={pEnd} onChange={setPEnd} placeholder="截止日" />
          <Button type="submit" variant="primary" className="sm:col-span-2">
            <Plus className="h-4 w-4" /> 新增專案
          </Button>
        </form>
      </Card>

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'kanban', label: '專案看板（可拖曳）', count: data.projects.length },
          { id: 'gantt', label: '甘特圖時間軸' },
          { id: 'subtasks', label: '子任務與模板庫', count: data.subtasks.length },
        ]}
      />

      {tab === 'kanban' && (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setDraggingProject(null)}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const items = data.projects.filter((p) => p.status === col.id)
              return (
                <DroppableKanbanColumn
                  key={col.id}
                  id={col.id}
                  label={col.label}
                  tone={col.tone}
                  count={items.length}
                >
                  <div className="space-y-2.5">
                    {items.length === 0 ? (
                      <EmptyState text="拖曳專案卡片到此欄" />
                    ) : (
                      items.map((p) => (
                        <DraggableProjectCard
                          key={p.id}
                          project={p}
                          today={today}
                          onEdit={() => openEditProject(p)}
                          onDelete={() => deleteProject(p.id)}
                          onMoveStatus={(st) => updateProjectStatus(p.id, st)}
                        />
                      ))
                    )}
                  </div>
                </DroppableKanbanColumn>
              )
            })}
          </div>

          <DragOverlay>
            {draggingProject ? (
              <div className="paper-card w-60 rounded-2xl border-[var(--accent)] p-3.5 shadow-xl">
                <div className="flex items-center gap-1.5">
                  <GripVertical className="h-4 w-4 text-[var(--accent)]" />
                  <Badge tone="neutral">{draggingProject.category}</Badge>
                </div>
                <div className="mt-1.5 text-sm font-semibold">{draggingProject.title}</div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {tab === 'gantt' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">多專案重疊期甘特圖</h2>
              <p className="text-xs text-[var(--text-muted)]">
                垂直紅棕線標示今天（{today}），一眼掌握重疊排程壓力
              </p>
            </div>
            <Badge tone="accent">總跨度 {ganttRange.totalDays} 天</Badge>
          </div>

          {data.projects.length === 0 ? (
            <EmptyState text="尚未建立專案，新增後將自動繪製甘特圖時間軸" />
          ) : (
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
          )}
        </Card>
      )}

      {tab === 'subtasks' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">專案子任務清單</h2>
              {data.projects.length > 0 && (
                <CustomSelect
                  className="w-60"
                  size="sm"
                  value={selectedProject?.id || ''}
                  onChange={setSelectedProjectId}
                  options={data.projects.map((p) => ({
                    value: p.id,
                    label: `${p.title}（${p.progress}%）`,
                  }))}
                />
              )}
            </div>

            {!selectedProject ? (
              <EmptyState text="請先在上方新增一個專案，即可開始拆解子任務" />
            ) : (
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
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm"
                      >
                        {editingSubId === s.id ? (
                          <form
                            className="flex flex-1 gap-2"
                            onSubmit={(e) => {
                              e.preventDefault()
                              updateSubtask(s.id, editingSubText)
                              setEditingSubId(null)
                            }}
                          >
                            <Input
                              value={editingSubText}
                              onChange={(e) => setEditingSubText(e.target.value)}
                              autoFocus
                            />
                            <Button type="submit" size="sm" variant="primary">
                              儲存
                            </Button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleSubtask(s.id)}
                              className="flex flex-1 cursor-pointer items-center gap-2.5 text-left"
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
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubId(s.id)
                                  setEditingSubText(s.title)
                                }}
                                className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                                aria-label="編輯子任務"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSubtask(s.id)}
                                className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                                aria-label="刪除子任務"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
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

      {/* Edit Project Modal */}
      <Modal
        open={Boolean(editingProject)}
        title="編輯專案"
        onClose={() => setEditingProject(null)}
      >
        <form onSubmit={saveEditProject} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              專案名稱
            </label>
            <Input value={epTitle} onChange={(e) => setEpTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                分類
              </label>
              <Input value={epCat} onChange={(e) => setEpCat(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                狀態
              </label>
              <CustomSelect
                value={epStatus}
                onChange={(v) => setEpStatus(v as ProjectStatus)}
                options={STATUS_OPTIONS}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                開始日
              </label>
              <DatePicker value={epStart} onChange={setEpStart} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                截止日
              </label>
              <DatePicker value={epEnd} onChange={setEpEnd} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditingProject(null)}>
              取消
            </Button>
            <Button type="submit" variant="primary">
              儲存修改
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
