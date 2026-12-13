import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { addDaysISO, diffDays, getTodayISO } from '../../lib/utils'
import type { GradResearchItem } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  SubTabs,
} from '../ui/Primitives'

type TrackTab = '研究所備考' | '研究計畫' | '證照與檢定'

const STATUS_LABEL: Record<GradResearchItem['status'], { text: string; tone: 'neutral' | 'amber' | 'sage' }> = {
  todo: { text: '未開始', tone: 'neutral' },
  doing: { text: '進行中', tone: 'amber' },
  done: { text: '已完成', tone: 'sage' },
}

export function ResearchModule() {
  const {
    data,
    addGradResearch,
    updateGradResearch,
    deleteGradResearch,
    cycleGradResearchStatus,
  } = useLifeOS()
  const [tab, setTab] = useState<TrackTab>('研究所備考')
  const today = getTodayISO()

  const [milestone, setMilestone] = useState('')
  const [targetDate, setTargetDate] = useState(addDaysISO(today, 30))
  const [notes, setNotes] = useState('')

  const [editing, setEditing] = useState<GradResearchItem | null>(null)
  const [edMilestone, setEdMilestone] = useState('')
  const [edDate, setEdDate] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const items = data.gradResearch.filter((g) => g.track === tab)
  const doneCount = items.filter((i) => i.status === 'done').length
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!milestone.trim()) return
    addGradResearch({
      track: tab,
      milestone: milestone.trim(),
      target_date: targetDate,
      status: 'todo',
      notes: notes.trim(),
    })
    setMilestone('')
    setNotes('')
  }

  return (
    <div>
      <PageHeader
        title="升學與研究"
        subtitle="研究所長期里程碑、專題／研究計畫進度與證照檢定備考時程"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          {
            id: '研究所備考',
            label: '研究所備考',
            count: data.gradResearch.filter((g) => g.track === '研究所備考').length,
          },
          {
            id: '研究計畫',
            label: '研究計畫',
            count: data.gradResearch.filter((g) => g.track === '研究計畫').length,
          },
          {
            id: '證照與檢定',
            label: '證照與檢定',
            count: data.gradResearch.filter((g) => g.track === '證照與檢定').length,
          },
        ]}
      />

      <Card className="mb-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--text-secondary)]">{tab} 里程碑進度</span>
          <span className="font-mono-num font-semibold text-[var(--accent)]">
            {doneCount} / {items.length}（{pct}%）
          </span>
        </div>
        <ProgressBar value={pct} tone="sage" />

        <form onSubmit={handleAdd} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-5"
            placeholder={`新增「${tab}」里程碑…`}
            value={milestone}
            onChange={(e) => setMilestone(e.target.value)}
            required
          />
          <DatePicker className="sm:col-span-2" value={targetDate} onChange={setTargetDate} />
          <Input
            className="sm:col-span-3"
            placeholder="備考策略或備註"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Button type="submit" variant="primary" className="sm:col-span-2">
            <Plus className="h-4 w-4" /> 新增
          </Button>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState text="此軌道尚未新增里程碑" />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const st = STATUS_LABEL[item.status]
            const days = diffDays(today, item.target_date)
            return (
              <Card key={item.id} hover className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cycleGradResearchStatus(item.id)}
                      className="cursor-pointer"
                      title="點擊切換狀態（未開始 → 進行中 → 已完成）"
                    >
                      <Badge tone={st.tone}>{st.text}</Badge>
                    </button>
                    <span
                      className={
                        item.status === 'done'
                          ? 'text-sm font-medium text-[var(--text-muted)] line-through'
                          : 'text-sm font-semibold'
                      }
                    >
                      {item.milestone}
                    </span>
                  </div>
                  {item.notes && (
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                      {item.status === 'done'
                        ? '已達成'
                        : item.target_date
                          ? days >= 0
                            ? `剩 ${days} 天`
                            : `已過 ${Math.abs(days)} 天`
                          : '無期限'}
                    </div>
                    {item.target_date && (
                      <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        目標 {item.target_date}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item)
                        setEdMilestone(item.milestone)
                        setEdDate(item.target_date)
                        setEdNotes(item.notes)
                      }}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                      aria-label="編輯里程碑"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGradResearch(item.id)}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      aria-label="刪除里程碑"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯里程碑" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing) return
            updateGradResearch(editing.id, {
              milestone: edMilestone.trim(),
              target_date: edDate,
              notes: edNotes.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edMilestone} onChange={(e) => setEdMilestone(e.target.value)} required />
          <DatePicker value={edDate} onChange={setEdDate} />
          <Input placeholder="備註" value={edNotes} onChange={(e) => setEdNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
