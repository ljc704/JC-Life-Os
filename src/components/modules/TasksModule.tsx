import { AlertCircle, CheckCircle2, Circle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { getTodayISO, isOverdue } from '../../lib/utils'
import type { TaskItem, TaskStatus } from '../../types/lifeos'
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
  SubTabs,
} from '../ui/Primitives'

type TaskTab = 'matrix' | 'inbox' | 'two_min' | 'waiting'

const TASK_STATUS_OPTIONS = [
  { value: 'inbox', label: '收件匣' },
  { value: 'q1', label: 'Q1 緊急重要' },
  { value: 'q2', label: 'Q2 重要不急' },
  { value: 'q3', label: 'Q3 緊急不重' },
  { value: 'q4', label: 'Q4 暫緩' },
  { value: 'two_min', label: '兩分鐘快辦' },
  { value: 'waiting', label: '等待回覆' },
]

const QUADRANT_META: {
  id: 'q1' | 'q2' | 'q3' | 'q4'
  title: string
  subtitle: string
  tone: 'rust' | 'sage' | 'amber' | 'neutral'
}[] = [
  { id: 'q1', title: 'Q1 緊急且重要', subtitle: '立刻專注處理', tone: 'rust' },
  { id: 'q2', title: 'Q2 重要但不緊急', subtitle: '長期複利與關鍵成長', tone: 'sage' },
  { id: 'q3', title: 'Q3 緊急但不重要', subtitle: '快速處理或委派', tone: 'amber' },
  { id: 'q4', title: 'Q4 不緊急也不重要', subtitle: '有空再看或刪除', tone: 'neutral' },
]

export function TasksModule() {
  const { data, addTask, updateTask, updateTaskStatus, deleteTask } = useLifeOS()
  const [tab, setTab] = useState<TaskTab>('matrix')
  const [newTitle, setNewTitle] = useState('')
  const [newStatus, setNewStatus] = useState<TaskStatus>('q1')
  const [newDue, setNewDue] = useState('')
  const [newTarget, setNewTarget] = useState('')

  // Edit modal
  const [editing, setEditing] = useState<TaskItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edStatus, setEdStatus] = useState<TaskStatus>('q1')
  const [edDue, setEdDue] = useState('')
  const [edTarget, setEdTarget] = useState('')

  const today = getTodayISO()

  const inboxTasks = data.tasks.filter((t) => t.status === 'inbox')
  const twoMinTasks = data.tasks.filter((t) => t.status === 'two_min')
  const waitingTasks = data.tasks.filter((t) => t.status === 'waiting')
  const overdueTasks = data.tasks.filter((t) => t.status !== 'done' && isOverdue(t.due_date, today))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    addTask(newTitle, newStatus, newDue, newTarget)
    setNewTitle('')
    setNewDue('')
    setNewTarget('')
  }

  const openEdit = (t: TaskItem) => {
    setEditing(t)
    setEdTitle(t.title)
    setEdStatus(t.status)
    setEdDue(t.due_date)
    setEdTarget(t.target)
  }

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !edTitle.trim()) return
    updateTask(editing.id, {
      title: edTitle.trim(),
      status: edStatus,
      due_date: edDue,
      target: edTarget.trim(),
    })
    setEditing(null)
  }

  const renderTaskRow = (t: TaskItem, showQuickMove = false) => {
    const overdue = isOverdue(t.due_date, today)
    return (
      <div
        key={t.id}
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 transition-colors hover:border-[var(--border-strong)]"
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={() => updateTaskStatus(t.id, 'done')}
            className="mt-0.5 cursor-pointer text-[var(--text-muted)] hover:text-[var(--sage)]"
            aria-label={`完成任務：${t.title}`}
          >
            <Circle className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-[var(--text-primary)]">{t.title}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              {overdue && <Badge tone="rust">逾期自動順延</Badge>}
              {t.due_date && (
                <span className="font-mono-num text-[var(--text-muted)]">{t.due_date}</span>
              )}
              {t.target && <Badge tone="neutral">{t.target}</Badge>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => openEdit(t)}
              className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--accent)]"
              aria-label="編輯任務"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteTask(t.id)}
              className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--rust)]"
              aria-label="刪除任務"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showQuickMove && (
          <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[var(--border-subtle)] pt-2">
            {(
              [
                ['q1', 'Q1'],
                ['q2', 'Q2'],
                ['q3', 'Q3'],
                ['q4', 'Q4'],
                ['two_min', '2分鐘'],
                ['waiting', '等待'],
              ] as [TaskStatus, string][]
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                onClick={() => updateTaskStatus(t.id, st)}
                className="cursor-pointer rounded-md bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                → {label}
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="四象限待辦"
        subtitle="艾森豪矩陣、收件匣分類、兩分鐘快辦與委派等待清單（皆支援隨時編輯）"
      />

      {overdueTasks.length > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-4 py-2.5 text-sm text-[var(--rust)]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            偵測到 <strong>{overdueTasks.length}</strong> 項逾期未完成任務，已自動順延提醒。
          </span>
        </div>
      )}

      <Card className="mb-5">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-4"
            placeholder="輸入新任務名稱…"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <CustomSelect
            className="sm:col-span-3"
            value={newStatus}
            onChange={(v) => setNewStatus(v as TaskStatus)}
            options={TASK_STATUS_OPTIONS}
          />
          <DatePicker
            className="sm:col-span-2"
            value={newDue}
            onChange={setNewDue}
            placeholder="截止日"
          />
          <Input
            className="sm:col-span-2"
            placeholder="標籤 / 對象"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
          />
          <Button type="submit" variant="primary" className="sm:col-span-1">
            <Plus className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'matrix', label: '艾森豪矩陣' },
          { id: 'inbox', label: '收件匣分類', count: inboxTasks.length },
          { id: 'two_min', label: '兩分鐘快辦', count: twoMinTasks.length },
          { id: 'waiting', label: '等待清單', count: waitingTasks.length },
        ]}
      />

      {tab === 'matrix' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {QUADRANT_META.map((q) => {
            const list = data.tasks.filter((t) => t.status === q.id)
            return (
              <Card key={q.id}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">{q.title}</h2>
                    <p className="text-xs text-[var(--text-muted)]">{q.subtitle}</p>
                  </div>
                  <Badge tone={q.tone}>{list.length}</Badge>
                </div>
                {list.length === 0 ? (
                  <EmptyState text="此象限目前清空" />
                ) : (
                  <div className="space-y-2">{list.map((t) => renderTaskRow(t, false))}</div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'inbox' && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">待分類收件匣（點擊下方按鈕快速歸類）</h2>
          {inboxTasks.length === 0 ? (
            <EmptyState text="收件匣已全部清空歸類！" />
          ) : (
            <div className="space-y-2.5">{inboxTasks.map((t) => renderTaskRow(t, true))}</div>
          )}
        </Card>
      )}

      {tab === 'two_min' && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">兩分鐘內可立刻解決的微任務</h2>
          {twoMinTasks.length === 0 ? (
            <EmptyState text="目前沒有兩分鐘快辦項目" />
          ) : (
            <div className="space-y-2">
              {twoMinTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                >
                  <span className="truncate text-sm font-medium">{t.title}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--accent)]"
                      aria-label="編輯"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <Button size="sm" variant="primary" onClick={() => updateTaskStatus(t.id, 'done')}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> 完成
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'waiting' && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">委派與等待他人回覆清單</h2>
          {waitingTasks.length === 0 ? (
            <EmptyState text="目前沒有等待中的事項" />
          ) : (
            <div className="space-y-2.5">{waitingTasks.map((t) => renderTaskRow(t, true))}</div>
          )}
        </Card>
      )}

      {/* Edit Task Modal */}
      <Modal open={Boolean(editing)} title="編輯任務" onClose={() => setEditing(null)}>
        <form onSubmit={saveEdit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              任務名稱
            </label>
            <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                分類／象限
              </label>
              <CustomSelect
                value={edStatus}
                onChange={(v) => setEdStatus(v as TaskStatus)}
                options={TASK_STATUS_OPTIONS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                截止日期
              </label>
              <DatePicker value={edDue} onChange={setEdDue} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              標籤或對象
            </label>
            <Input value={edTarget} onChange={(e) => setEdTarget(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>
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
