import { Award, Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn, diffDays, getTodayISO, getWeekdayName, scoreToGPA40, scoreToGPA43 } from '../../lib/utils'
import type { GradeRow, StudyMatrixRow } from '../../types/lifeos'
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

type StudyTab = 'matrix' | 'cert' | 'timetable' | 'deadlines' | 'gpa'

const REQ_OPTIONS = [
  { value: 'req', label: '必修' },
  { value: 'elec', label: '選修' },
]

export function StudyModule() {
  const {
    data,
    setActiveModule,
    toggleStudyMatrixCell,
    addStudyMatrixRow,
    updateStudyMatrixRow,
    deleteStudyMatrixRow,
    addGradeRow,
    updateGradeRow,
    deleteGradeRow,
    addGradResearch,
    cycleGradResearchStatus,
    deleteGradResearch,
  } = useLifeOS()

  const [tab, setTab] = useState<StudyTab>('matrix')
  const [courseFilter, setCourseFilter] = useState('ALL')

  // Certification exam form
  const [certName, setCertName] = useState('')
  const [certDate, setCertDate] = useState('')
  const [certNotes, setCertNotes] = useState('')

  // Add Study Matrix chapter form
  const [mCourse, setMCourse] = useState('')
  const [mChapter, setMChapter] = useState('')
  const [mNotes, setMNotes] = useState('')

  // Edit Matrix modal
  const [editMatrix, setEditMatrix] = useState<StudyMatrixRow | null>(null)
  const [emCourse, setEmCourse] = useState('')
  const [emChapter, setEmChapter] = useState('')
  const [emNotes, setEmNotes] = useState('')

  // Add GPA row form
  const [gSem, setGSem] = useState('114-1')
  const [gCourse, setGCourse] = useState('')
  const [gCredits, setGCredits] = useState('3')
  const [gScore, setGScore] = useState('85')
  const [gReq, setGReq] = useState('req')

  // Edit GPA modal
  const [editGrade, setEditGrade] = useState<GradeRow | null>(null)
  const [egSem, setEgSem] = useState('')
  const [egCourse, setEgCourse] = useState('')
  const [egCredits, setEgCredits] = useState('3')
  const [egScore, setEgScore] = useState('85')
  const [egReq, setEgReq] = useState('req')

  const today = getTodayISO()

  const certExams = useMemo(
    () =>
      data.gradResearch
        .filter((g) => g.track === '證照與檢定')
        .sort((a, b) => (a.target_date || '9999').localeCompare(b.target_date || '9999')),
    [data.gradResearch]
  )

  const courses = useMemo(
    () => Array.from(new Set(data.studyMatrix.map((r) => r.course))),
    [data.studyMatrix]
  )

  const filteredMatrix = useMemo(
    () =>
      courseFilter === 'ALL'
        ? data.studyMatrix
        : data.studyMatrix.filter((r) => r.course === courseFilter),
    [data.studyMatrix, courseFilter]
  )

  const matrixStats = useMemo(() => {
    const totalChecks = filteredMatrix.length * 4
    const doneChecks = filteredMatrix.reduce(
      (acc, r) =>
        acc +
        (r.read_1 ? 1 : 0) +
        (r.read_2 ? 1 : 0) +
        (r.past_exam ? 1 : 0) +
        (r.mock_exam ? 1 : 0),
      0
    )
    return {
      pct: totalChecks === 0 ? 0 : Math.round((doneChecks / totalChecks) * 100),
    }
  }, [filteredMatrix])

  const deadlines = useMemo(() => {
    const fromCal = data.calendar
      .filter((c) => c.category === '考試' || c.category === '課業')
      .map((c) => ({ id: c.id, title: c.title, date: c.date, tag: c.category, notes: c.notes }))
    const fromTasks = data.tasks
      .filter((t) => t.status !== 'done' && t.due_date)
      .map((t) => ({ id: t.id, title: t.title, date: t.due_date, tag: t.target || '作業', notes: '' }))
    const fromCerts = certExams
      .filter((c) => c.status !== 'done' && c.target_date)
      .map((c) => ({ id: c.id, title: c.milestone, date: c.target_date, tag: '證照檢定', notes: c.notes }))
    return [...fromCal, ...fromTasks, ...fromCerts].sort((a, b) => a.date.localeCompare(b.date))
  }, [data.calendar, data.tasks, certExams])

  const gpaStats = useMemo(() => {
    const totalCredits = data.grades.reduce((s, g) => s + g.credits, 0)
    if (totalCredits === 0) return { credits: 0, gpa43: 0, gpa40: 0, avgScore: 0 }
    const sum43 = data.grades.reduce((s, g) => s + scoreToGPA43(g.score) * g.credits, 0)
    const sum40 = data.grades.reduce((s, g) => s + scoreToGPA40(g.score) * g.credits, 0)
    const sumScore = data.grades.reduce((s, g) => s + g.score * g.credits, 0)
    return {
      credits: totalCredits,
      gpa43: sum43 / totalCredits,
      gpa40: sum40 / totalCredits,
      avgScore: sumScore / totalCredits,
    }
  }, [data.grades])

  const handleAddCert = (e: React.FormEvent) => {
    e.preventDefault()
    if (!certName.trim()) return
    addGradResearch({
      track: '證照與檢定',
      milestone: certName.trim(),
      target_date: certDate.trim(),
      status: 'doing',
      notes: certNotes.trim(),
    })
    setCertName('')
    setCertDate('')
    setCertNotes('')
  }

  const handleAddMatrix = (e: React.FormEvent) => {
    e.preventDefault()
    if (!mChapter.trim()) return
    addStudyMatrixRow({
      course: mCourse.trim() || '未分類科目',
      chapter: mChapter.trim(),
      read_1: false,
      read_2: false,
      past_exam: false,
      mock_exam: false,
      notes: mNotes.trim(),
    })
    setMChapter('')
    setMNotes('')
  }

  const handleAddGrade = (e: React.FormEvent) => {
    e.preventDefault()
    if (!gCourse.trim()) return
    addGradeRow({
      semester: gSem.trim(),
      course: gCourse.trim(),
      credits: Number(gCredits) || 3,
      score: Math.max(0, Math.min(100, Number(gScore) || 0)),
      is_required: gReq === 'req',
    })
    setGCourse('')
  }

  return (
    <div>
      <PageHeader title="課業與考試" />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'matrix', label: '複習矩陣', count: data.studyMatrix.length },
          { id: 'cert', label: '證照檢定', count: certExams.length },
          { id: 'timetable', label: '週課表' },
          { id: 'deadlines', label: '死線看板', count: deadlines.length },
          { id: 'gpa', label: 'GPA 試算', count: data.grades.length },
        ]}
      />

      {tab === 'matrix' && (
        <div className="space-y-4">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCourseFilter('ALL')}
                  className={cn(
                    'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium',
                    courseFilter === 'ALL'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                  )}
                >
                  全部科目
                </button>
                {courses.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCourseFilter(c)}
                    className={cn(
                      'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium',
                      courseFilter === c
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <div className="w-32">
                  <ProgressBar value={matrixStats.pct} tone="sage" />
                </div>
                <span className="font-mono-num text-xs font-semibold text-[var(--sage)]">
                  完成度 {matrixStats.pct}%
                </span>
              </div>
            </div>

            {filteredMatrix.length === 0 ? (
              <EmptyState text="尚無複習章節" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-left text-xs text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3 font-medium">章節</th>
                      <th className="w-20 py-2.5 text-center font-medium">第一次讀</th>
                      <th className="w-20 py-2.5 text-center font-medium">第二次讀</th>
                      <th className="w-20 py-2.5 text-center font-medium">考古題</th>
                      <th className="w-20 py-2.5 text-center font-medium">模擬考題</th>
                      <th className="py-2.5 pl-3 font-medium">重點備註</th>
                      <th className="w-16 py-2.5 text-right font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredMatrix.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--bg-surface-2)]/40">
                        <td className="py-3 pr-3">
                          <div className="text-[11px] text-[var(--text-muted)]">{row.course}</div>
                          <div className="font-medium text-[var(--text-primary)]">{row.chapter}</div>
                        </td>
                        {(['read_1', 'read_2', 'past_exam', 'mock_exam'] as const).map((field) => {
                          const checked = row[field]
                          return (
                            <td key={field} className="py-3 text-center">
                              <button
                                type="button"
                                onClick={() => toggleStudyMatrixCell(row.id, field)}
                                className={cn(
                                  'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors',
                                  checked
                                    ? 'border-[var(--sage)] bg-[var(--sage)] text-[var(--accent-fg)]'
                                    : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-transparent hover:border-[var(--accent)]'
                                )}
                                aria-label={`${row.chapter} ${field}`}
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            </td>
                          )
                        })}
                        <td className="py-3 pl-3 text-xs text-[var(--text-secondary)]">
                          {row.notes || '—'}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditMatrix(row)
                                setEmCourse(row.course)
                                setEmChapter(row.chapter)
                                setEmNotes(row.notes)
                              }}
                              className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                              aria-label="編輯章節"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteStudyMatrixRow(row.id)}
                              className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                              aria-label="刪除章節"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增複習章節</h3>
            <form onSubmit={handleAddMatrix} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-3"
                placeholder="科目名稱"
                value={mCourse}
                onChange={(e) => setMCourse(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-4"
                placeholder="章節名稱（例：Ch.1 機率公理）"
                value={mChapter}
                onChange={(e) => setMChapter(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-3"
                placeholder="重點備註（選填）"
                value={mNotes}
                onChange={(e) => setMNotes(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'cert' && (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <Award className="h-4 w-4 text-[var(--accent)]" />
              新增證照／檢定考試
            </h2>
            <form onSubmit={handleAddCert} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-4"
                placeholder="證照名稱（例：多益金色、證券商業務員、CFA L1）"
                value={certName}
                onChange={(e) => setCertName(e.target.value)}
                required
              />
              <DatePicker className="sm:col-span-3" value={certDate} onChange={setCertDate} placeholder="考試日期" />
              <Input
                className="sm:col-span-3"
                placeholder="目標分數／備註"
                value={certNotes}
                onChange={(e) => setCertNotes(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增
              </Button>
            </form>
          </Card>

          {certExams.length === 0 ? (
            <EmptyState text="尚無證照檢定" />
          ) : (
            <div className="space-y-2.5">
              {certExams.map((c) => {
                const daysLeft = c.target_date ? diffDays(today, c.target_date) : null
                return (
                  <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => cycleGradResearchStatus(c.id)}
                          className="cursor-pointer"
                          title="點擊切換狀態"
                        >
                          <Badge
                            tone={
                              c.status === 'done'
                                ? 'sage'
                                : c.status === 'doing'
                                  ? 'accent'
                                  : 'neutral'
                            }
                          >
                            {c.status === 'done' ? '已通過' : c.status === 'doing' ? '備考中' : '規劃中'}
                          </Badge>
                        </button>
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {c.milestone}
                        </span>
                      </div>
                      {c.notes && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{c.notes}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {c.target_date && (
                        <span className="font-mono-num text-xs text-[var(--text-muted)]">
                          {c.target_date}
                        </span>
                      )}
                      {daysLeft !== null && c.status !== 'done' && (
                        <Badge tone={daysLeft <= 14 ? 'rust' : 'amber'}>
                          {daysLeft >= 0 ? `剩 ${daysLeft} 天` : `已過 ${Math.abs(daysLeft)} 天`}
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteGradResearch(c.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除證照"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'timetable' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">固定週課表</h2>
            <Button size="sm" onClick={() => setActiveModule('calendar')}>
              前往日曆編輯課表
            </Button>
          </div>
          {data.scheduleBase.length === 0 ? (
            <EmptyState text="尚無課表" />
          ) : (() => {
            const hasWeekend = data.scheduleBase.some((s) => s.day_of_week === 6 || s.day_of_week === 7)
            const days: (1 | 2 | 3 | 4 | 5 | 6 | 7)[] = hasWeekend
              ? [7, 1, 2, 3, 4, 5, 6]
              : [1, 2, 3, 4, 5]
            return (
              <div className={cn('grid grid-cols-1 gap-3', hasWeekend ? 'md:grid-cols-7' : 'md:grid-cols-5')}>
                {days.map((day) => {
                  const slots = data.scheduleBase
                    .filter((s) => s.day_of_week === day)
                    .sort((a, b) => a.start_time.localeCompare(b.start_time))
                  return (
                    <div
                      key={day}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3"
                    >
                      <div className="mb-2.5 border-b border-[var(--border-subtle)] pb-2 text-center text-sm font-semibold">
                        {getWeekdayName(day)}
                      </div>
                      <div className="space-y-2">
                        {slots.length === 0 ? (
                          <p className="py-4 text-center text-xs text-[var(--text-muted)]">無課程</p>
                        ) : (
                          slots.map((s) => (
                            <div
                              key={s.id}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                            >
                              <div className="font-mono-num text-[11px] text-[var(--accent)]">
                                {s.start_time}–{s.end_time}
                              </div>
                              <div className="mt-0.5 text-xs font-semibold">{s.course_name}</div>
                              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                                {[s.room, s.instructor].filter(Boolean).join(' · ')}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </Card>
      )}

      {tab === 'deadlines' && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">考試與作業死線看板</h2>
          {deadlines.length === 0 ? (
            <EmptyState text="尚無死線" />
          ) : (
            <div className="space-y-2.5">
              {deadlines.map((d) => {
                const days = diffDays(today, d.date)
                return (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone={days <= 3 ? 'rust' : 'slate'}>{d.tag}</Badge>
                        <span className="text-sm font-medium">{d.title}</span>
                      </div>
                      {d.notes && (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{d.notes}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                        {days < 0 ? `逾期 ${Math.abs(days)} 天` : days === 0 ? '就是今天' : `剩 ${days} 天`}
                      </div>
                      <div className="font-mono-num text-[11px] text-[var(--text-muted)]">{d.date}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {tab === 'gpa' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">4.3 制 GPA</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent)]">
                {gpaStats.gpa43.toFixed(2)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">4.0 制 GPA</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--sage)]">
                {gpaStats.gpa40.toFixed(2)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">加權平均分數</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">
                {gpaStats.avgScore.toFixed(1)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">已採計學分</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">{gpaStats.credits}</div>
            </Card>
          </div>

          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增課程試算</h3>
            <form onSubmit={handleAddGrade} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-2"
                placeholder="學期 (114-1)"
                value={gSem}
                onChange={(e) => setGSem(e.target.value)}
              />
              <Input
                className="sm:col-span-3"
                placeholder="課程名稱"
                value={gCourse}
                onChange={(e) => setGCourse(e.target.value)}
                required
              />
              <Input
                type="number"
                className="sm:col-span-2"
                placeholder="學分"
                min={1}
                max={6}
                value={gCredits}
                onChange={(e) => setGCredits(e.target.value)}
              />
              <Input
                type="number"
                className="sm:col-span-2"
                placeholder="分數"
                min={0}
                max={100}
                value={gScore}
                onChange={(e) => setGScore(e.target.value)}
              />
              <CustomSelect
                className="sm:col-span-2"
                value={gReq}
                onChange={setGReq}
                options={REQ_OPTIONS}
              />
              <Button type="submit" variant="primary" className="sm:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <Card>
            {data.grades.length === 0 ? (
              <EmptyState text="尚無成績紀錄" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-left text-xs text-[var(--text-muted)]">
                      <th className="py-2">學期</th>
                      <th className="py-2">課程名稱</th>
                      <th className="py-2 text-center">修別</th>
                      <th className="py-2 text-right">學分</th>
                      <th className="py-2 text-right">分數</th>
                      <th className="py-2 text-right">4.3 積點</th>
                      <th className="w-16 py-2 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.grades.map((g) => (
                      <tr key={g.id}>
                        <td className="font-mono-num py-2.5 text-xs text-[var(--text-muted)]">
                          {g.semester}
                        </td>
                        <td className="py-2.5 font-medium">{g.course}</td>
                        <td className="py-2.5 text-center">
                          <Badge tone={g.is_required ? 'accent' : 'neutral'}>
                            {g.is_required ? '必修' : '選修'}
                          </Badge>
                        </td>
                        <td className="font-mono-num py-2.5 text-right">{g.credits}</td>
                        <td className="font-mono-num py-2.5 text-right font-semibold">{g.score}</td>
                        <td className="font-mono-num py-2.5 text-right text-[var(--sage)]">
                          {scoreToGPA43(g.score).toFixed(1)}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditGrade(g)
                                setEgSem(g.semester)
                                setEgCourse(g.course)
                                setEgCredits(String(g.credits))
                                setEgScore(String(g.score))
                                setEgReq(g.is_required ? 'req' : 'elec')
                              }}
                              className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                              aria-label="編輯成績"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteGradeRow(g.id)}
                              className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                              aria-label="刪除成績"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Edit Matrix Modal */}
      <Modal open={Boolean(editMatrix)} title="編輯複習章節" onClose={() => setEditMatrix(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editMatrix) return
            updateStudyMatrixRow(editMatrix.id, {
              course: emCourse.trim(),
              chapter: emChapter.trim(),
              notes: emNotes.trim(),
            })
            setEditMatrix(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="科目" value={emCourse} onChange={(e) => setEmCourse(e.target.value)} required />
          <Input placeholder="章節" value={emChapter} onChange={(e) => setEmChapter(e.target.value)} required />
          <Input placeholder="備註" value={emNotes} onChange={(e) => setEmNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditMatrix(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Grade Modal */}
      <Modal open={Boolean(editGrade)} title="編輯成績" onClose={() => setEditGrade(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editGrade) return
            updateGradeRow(editGrade.id, {
              semester: egSem.trim(),
              course: egCourse.trim(),
              credits: Number(egCredits) || 3,
              score: Math.max(0, Math.min(100, Number(egScore) || 0)),
              is_required: egReq === 'req',
            })
            setEditGrade(null)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="學期" value={egSem} onChange={(e) => setEgSem(e.target.value)} />
            <CustomSelect value={egReq} onChange={setEgReq} options={REQ_OPTIONS} />
          </div>
          <Input placeholder="課程名稱" value={egCourse} onChange={(e) => setEgCourse(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input type="number" placeholder="學分" value={egCredits} onChange={(e) => setEgCredits(e.target.value)} />
            <Input type="number" placeholder="分數" value={egScore} onChange={(e) => setEgScore(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditGrade(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
