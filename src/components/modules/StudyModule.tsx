import {
  Award,
  BookOpenCheck,
  Brain,
  CalendarClock,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import {
  applyReviewRating,
  EBBINGHAUS_INTERVALS,
  encodeStudyMeta,
  enrichStudyRows,
  findNextClassDate,
  parseStudyMeta,
  type EnrichedStudyRow,
  type ReviewRating,
} from '../../lib/studyEngine'
import {
  addDaysISO,
  cn,
  diffDays,
  getTodayISO,
  getWeekdayName,
  scoreToGPA40,
  scoreToGPA43,
} from '../../lib/utils'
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

type StudyTab = 'plan' | 'log' | 'matrix' | 'cert' | 'timetable' | 'deadlines' | 'gpa'

const REQ_OPTIONS = [
  { value: 'req', label: '必修' },
  { value: 'elec', label: '選修' },
]

function getWeekdayShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const js = new Date(y, m - 1, d).getDay()
  return ['日', '一', '二', '三', '四', '五', '六'][js]
}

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
    showToast,
  } = useLifeOS()

  const [tab, setTab] = useState<StudyTab>('plan')
  const [courseFilter, setCourseFilter] = useState('ALL')
  const today = getTodayISO()

  // 7-day plan selected date
  const [planDay, setPlanDay] = useState(today)

  // Class progress log form
  const [logCourse, setLogCourse] = useState('')
  const [logDate, setLogDate] = useState(today)
  const [logChapter, setLogChapter] = useState('')
  const [logPreviewTopic, setLogPreviewTopic] = useState('')
  const [logNotes, setLogNotes] = useState('')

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
  const [emPreview, setEmPreview] = useState('')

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

  // Enriched study rows with Ebbinghaus retention & due status
  const enrichedRows = useMemo(
    () => enrichStudyRows(data.studyMatrix, today),
    [data.studyMatrix, today]
  )

  const dueReviews = useMemo(
    () =>
      enrichedRows
        .filter((e) => e.isDueToday)
        .sort((a, b) => a.retentionPct - b.retentionPct),
    [enrichedRows]
  )

  const pendingPreviews = useMemo(
    () =>
      enrichedRows
        .filter((e) => e.needsPreview)
        .sort((a, b) => (a.meta.previewDate || '9999').localeCompare(b.meta.previewDate || '9999')),
    [enrichedRows]
  )

  const masteredCount = enrichedRows.filter((e) => e.isMastered).length

  // Next 7 days review & preview schedule
  const next7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(today, i)
      const reviews = enrichedRows.filter((e) => {
        if (e.isMastered || !e.meta.nextReviewDate) return false
        return i === 0 ? e.meta.nextReviewDate <= today : e.meta.nextReviewDate === iso
      })
      const previews = enrichedRows.filter((e) => {
        if (!e.needsPreview || !e.meta.previewDate) return false
        // Suggest previewing the day before class or on class day
        const previewDue = addDaysISO(e.meta.previewDate, -1)
        return i === 0 ? previewDue <= today : previewDue === iso || e.meta.previewDate === iso
      })
      return { iso, reviews, previews }
    })
  }, [enrichedRows, today])

  const selectedDayPlan = next7Days.find((d) => d.iso === planDay) ?? next7Days[0]

  // Suggested courses from timetable + existing studyMatrix
  const suggestedCourses = useMemo(() => {
    const set = new Set<string>()
    data.scheduleBase.forEach((s) => {
      if (s.course_name.trim()) set.add(s.course_name.trim())
    })
    data.studyMatrix.forEach((r) => {
      if (r.course.trim()) set.add(r.course.trim())
    })
    return Array.from(set)
  }, [data.scheduleBase, data.studyMatrix])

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

  const filteredEnriched = useMemo(
    () =>
      courseFilter === 'ALL'
        ? enrichedRows
        : enrichedRows.filter((e) => e.row.course === courseFilter),
    [enrichedRows, courseFilter]
  )

  const classLogs = useMemo(
    () =>
      filteredEnriched
        .slice()
        .sort((a, b) => (b.meta.classDate || '0000').localeCompare(a.meta.classDate || '0000')),
    [filteredEnriched]
  )

  const matrixStats = useMemo(() => {
    const totalChecks = filteredEnriched.length * 4
    const doneChecks = filteredEnriched.reduce(
      (acc, { row: r }) =>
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
  }, [filteredEnriched])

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

  // Record a class session -> auto-enroll into Ebbinghaus curve (+1d) & auto-schedule next preview
  const handleAddClassLog = (e: React.FormEvent) => {
    e.preventDefault()
    if (!logCourse.trim() || !logChapter.trim()) return
    const cDate = logDate || today
    const nextClass = logPreviewTopic.trim()
      ? findNextClassDate(logCourse.trim(), data.scheduleBase, cDate)
      : ''
    const meta = encodeStudyMeta({
      text: logNotes.trim(),
      classDate: cDate,
      reviewStage: 0,
      nextReviewDate: addDaysISO(cDate, EBBINGHAUS_INTERVALS[0]),
      lastReviewedAt: '',
      reviewHistory: [],
      previewTopic: logPreviewTopic.trim(),
      previewDate: nextClass,
      previewDone: false,
    })
    addStudyMatrixRow({
      course: logCourse.trim(),
      chapter: logChapter.trim(),
      read_1: false,
      read_2: false,
      past_exam: false,
      mock_exam: false,
      notes: meta,
    })
    setLogChapter('')
    setLogPreviewTopic('')
    setLogNotes('')
    showToast(`已紀錄進度，明天（${addDaysISO(cDate, 1)}）自動排入第 1 次複習`, 'success')
  }

  // Rate a review item on the Ebbinghaus curve
  const handleReviewRate = (item: EnrichedStudyRow, rating: ReviewRating) => {
    const nextMeta = applyReviewRating(item.meta, rating, today)
    updateStudyMatrixRow(item.row.id, {
      read_1: item.row.read_1 || nextMeta.reviewStage >= 1,
      read_2: item.row.read_2 || nextMeta.reviewStage >= 2,
      notes: encodeStudyMeta(nextMeta),
    })
    if (nextMeta.reviewStage >= EBBINGHAUS_INTERVALS.length) {
      showToast(`「${item.row.chapter}」已完成 6 階遺忘曲線複習！`, 'success')
    } else {
      const label = rating === 'forgot' ? '已重置，明天重新複習' : `下次複習：${nextMeta.nextReviewDate}`
      showToast(`已複習「${item.row.chapter}」（${label}）`, 'success')
    }
  }

  // Enroll a legacy matrix chapter into the Ebbinghaus curve starting tomorrow
  const handleStartCurve = (item: EnrichedStudyRow) => {
    const nextMeta = {
      ...item.meta,
      classDate: item.meta.classDate || today,
      nextReviewDate: addDaysISO(today, 1),
    }
    updateStudyMatrixRow(item.row.id, { notes: encodeStudyMeta(nextMeta) })
    showToast(`已啟動「${item.row.chapter}」遺忘曲線（明天第 1 次複習）`, 'success')
  }

  const handleTogglePreviewDone = (item: EnrichedStudyRow) => {
    const nextMeta = { ...item.meta, previewDone: !item.meta.previewDone }
    updateStudyMatrixRow(item.row.id, { notes: encodeStudyMeta(nextMeta) })
    if (nextMeta.previewDone) {
      showToast(`已完成預習：${item.meta.previewTopic}`, 'success')
    }
  }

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
    const meta = encodeStudyMeta({
      text: mNotes.trim(),
      classDate: today,
      reviewStage: 0,
      nextReviewDate: addDaysISO(today, 1),
      lastReviewedAt: '',
      reviewHistory: [],
      previewTopic: '',
      previewDate: '',
      previewDone: false,
    })
    addStudyMatrixRow({
      course: mCourse.trim() || '未分類科目',
      chapter: mChapter.trim(),
      read_1: false,
      read_2: false,
      past_exam: false,
      mock_exam: false,
      notes: meta,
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
          { id: 'plan', label: '今日讀書', count: dueReviews.length + pendingPreviews.length },
          { id: 'log', label: '上課進度', count: data.studyMatrix.length },
          { id: 'matrix', label: '複習矩陣' },
          { id: 'cert', label: '證照檢定', count: certExams.length },
          { id: 'timetable', label: '週課表' },
          { id: 'deadlines', label: '死線看板', count: deadlines.length },
          { id: 'gpa', label: 'GPA 試算', count: data.grades.length },
        ]}
      />

      {/* Tab 1: Daily Ebbinghaus Review & Preview Plan */}
      {tab === 'plan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">今日待複習</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--rust)]">
                {dueReviews.length}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">待預習課程</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent)]">
                {pendingPreviews.length}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">已長期記憶</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--sage)]">
                {masteredCount}
              </div>
            </Card>
          </div>

          {/* Due Ebbinghaus Reviews */}
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Brain className="h-4 w-4 text-[var(--accent)]" />
                遺忘曲線・今日待複習（1 → 2 → 4 → 7 → 15 → 30 天）
              </h2>
              <Button size="sm" onClick={() => setTab('log')}>
                <Plus className="h-3.5 w-3.5" /> 記一堂上課進度
              </Button>
            </div>

            {dueReviews.length === 0 ? (
              <EmptyState text="今日複習已清空！" />
            ) : (
              <div className="space-y-2.5">
                {dueReviews.map((item) => {
                  const tone =
                    item.retentionPct >= 70
                      ? 'sage'
                      : item.retentionPct >= 45
                        ? 'amber'
                        : 'rust'
                  const overdueDays = item.daysUntilReview !== null ? -item.daysUntilReview : 0
                  return (
                    <div
                      key={item.row.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="accent">{item.row.course}</Badge>
                            <Badge tone={tone}>記憶 {item.retentionPct}%</Badge>
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              第 {item.meta.reviewStage + 1}/6 輪
                              {overdueDays > 0 ? ` · 逾期 ${overdueDays} 天` : ''}
                            </span>
                          </div>
                          <div className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                            {item.row.chapter}
                          </div>
                          {item.meta.text && (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              {item.meta.text}
                            </p>
                          )}
                          <div className="mt-2 max-w-xs">
                            <ProgressBar
                              value={item.retentionPct}
                              tone={tone === 'rust' ? 'accent' : tone}
                            />
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleReviewRate(item, 'forgot')}
                          >
                            <RotateCcw className="h-3 w-3" /> 忘記
                          </Button>
                          <Button size="sm" onClick={() => handleReviewRate(item, 'fuzzy')}>
                            模糊
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleReviewRate(item, 'good')}
                          >
                            <Check className="h-3 w-3" /> 記得
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Upcoming Class Previews */}
          <Card>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <BookOpenCheck className="h-4 w-4 text-[var(--slate)]" />
              待預習課程清單
            </h2>
            {pendingPreviews.length === 0 ? (
              <EmptyState text="尚無待預習項目（於「上課進度」填入下次教的內容會自動排入）" />
            ) : (
              <div className="space-y-2">
                {pendingPreviews.map((item) => {
                  const daysLeft = item.meta.previewDate
                    ? diffDays(today, item.meta.previewDate)
                    : null
                  return (
                    <div
                      key={item.row.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="slate">{item.row.course}</Badge>
                          {item.meta.previewDate && (
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              下次上課 {item.meta.previewDate}
                              {daysLeft !== null && daysLeft >= 0 ? `（剩 ${daysLeft} 天）` : ''}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                          預習：{item.meta.previewTopic}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleTogglePreviewDone(item)}
                      >
                        <Check className="h-3.5 w-3.5" /> 完成預習
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* 7-Day Study Forecast */}
          <Card>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
              未來 7 天預習與複習排程
            </h2>
            <div className="grid grid-cols-7 gap-1.5">
              {next7Days.map((day, idx) => {
                const selected = day.iso === planDay
                const total = day.reviews.length + day.previews.length
                return (
                  <button
                    key={day.iso}
                    type="button"
                    onClick={() => setPlanDay(day.iso)}
                    className={cn(
                      'flex cursor-pointer flex-col items-center rounded-xl border px-1 py-2 text-center transition-colors',
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    )}
                  >
                    <span className="text-[10px]">
                      {idx === 0 ? '今天' : `週${getWeekdayShort(day.iso)}`}
                    </span>
                    <span className="font-mono-num mt-0.5 text-xs font-semibold">
                      {day.iso.slice(8)}
                    </span>
                    <span
                      className={cn(
                        'font-mono-num mt-1 rounded-full px-1.5 py-0.5 text-[10px]',
                        total > 0
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)]'
                      )}
                    >
                      {total}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3 text-xs">
              <div className="mb-2 font-semibold text-[var(--text-primary)]">
                {selectedDayPlan.iso} 排程（複習 {selectedDayPlan.reviews.length} · 預習{' '}
                {selectedDayPlan.previews.length}）
              </div>
              {selectedDayPlan.reviews.length === 0 && selectedDayPlan.previews.length === 0 ? (
                <p className="text-[var(--text-muted)]">這天沒有排定複習或預習</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDayPlan.reviews.map((e) => (
                    <div key={`r_${e.row.id}`} className="flex items-center gap-2">
                      <Badge tone="amber">複習</Badge>
                      <span className="font-medium text-[var(--text-primary)]">
                        [{e.row.course}] {e.row.chapter}
                      </span>
                    </div>
                  ))}
                  {selectedDayPlan.previews.map((e) => (
                    <div key={`p_${e.row.id}`} className="flex items-center gap-2">
                      <Badge tone="slate">預習</Badge>
                      <span className="font-medium text-[var(--text-primary)]">
                        [{e.row.course}] {e.meta.previewTopic}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 2: Class Progress Log */}
      {tab === 'log' && (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              紀錄本次上課進度（自動排入明天第 1 次遺忘曲線複習）
            </h2>

            {suggestedCourses.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {suggestedCourses.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setLogCourse(c)}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                      logCourse === c
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleAddClassLog} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-3"
                placeholder="科目名稱"
                value={logCourse}
                onChange={(e) => setLogCourse(e.target.value)}
                required
              />
              <DatePicker className="sm:col-span-2" value={logDate} onChange={setLogDate} />
              <Input
                className="sm:col-span-5"
                placeholder="本次上課進度（例：Ch.3 條件機率 p.42–58）"
                value={logChapter}
                onChange={(e) => setLogChapter(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 紀錄進度
              </Button>
              <Input
                className="sm:col-span-6"
                placeholder="下次上課預習範圍（選填，將依週課表自動排預習）"
                value={logPreviewTopic}
                onChange={(e) => setLogPreviewTopic(e.target.value)}
              />
              <Input
                className="sm:col-span-6"
                placeholder="課堂重點／作業備註（選填）"
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
              />
            </form>
          </Card>

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">各科上課進度與記憶狀態</h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCourseFilter('ALL')}
                  className={cn(
                    'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                    courseFilter === 'ALL'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                  )}
                >
                  全部
                </button>
                {courses.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCourseFilter(c)}
                    className={cn(
                      'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                      courseFilter === c
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {classLogs.length === 0 ? (
              <EmptyState text="尚無上課進度紀錄" />
            ) : (
              <div className="space-y-2.5">
                {classLogs.map((item) => {
                  const tone = item.isMastered
                    ? 'sage'
                    : item.retentionPct >= 70
                      ? 'sage'
                      : item.retentionPct >= 45
                        ? 'amber'
                        : 'rust'
                  return (
                    <div
                      key={item.row.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="accent">{item.row.course}</Badge>
                          {item.meta.classDate && (
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              {item.meta.classDate}
                            </span>
                          )}
                          {item.isMastered ? (
                            <Badge tone="sage">已長期記憶</Badge>
                          ) : item.meta.nextReviewDate ? (
                            <Badge tone={tone}>
                              記憶 {item.retentionPct}% · 下次 {item.meta.nextReviewDate}
                            </Badge>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartCurve(item)}
                              className="cursor-pointer rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                            >
                              + 啟動遺忘曲線
                            </button>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                          {item.row.chapter}
                        </div>
                        {item.meta.text && (
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {item.meta.text}
                          </p>
                        )}
                        {item.meta.previewTopic && (
                          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--slate)]">
                            <span>
                              下次預習：{item.meta.previewTopic}
                              {item.meta.previewDate ? `（${item.meta.previewDate}）` : ''}
                            </span>
                            {item.meta.previewDone && <Badge tone="sage">已預習</Badge>}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditMatrix(item.row)
                            setEmCourse(item.row.course)
                            setEmChapter(item.row.chapter)
                            setEmNotes(item.meta.text)
                            setEmPreview(item.meta.previewTopic)
                          }}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          aria-label="編輯進度"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudyMatrixRow(item.row.id)}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除進度"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: Study Matrix */}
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

            {filteredEnriched.length === 0 ? (
              <EmptyState text="尚無複習章節" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-left text-xs text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3 font-medium">章節</th>
                      <th className="w-24 py-2.5 text-center font-medium">記憶度</th>
                      <th className="w-20 py-2.5 text-center font-medium">第一次讀</th>
                      <th className="w-20 py-2.5 text-center font-medium">第二次讀</th>
                      <th className="w-20 py-2.5 text-center font-medium">考古題</th>
                      <th className="w-20 py-2.5 text-center font-medium">模擬考題</th>
                      <th className="py-2.5 pl-3 font-medium">備註</th>
                      <th className="w-16 py-2.5 text-right font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredEnriched.map((item) => {
                      const row = item.row
                      return (
                        <tr key={row.id} className="hover:bg-[var(--bg-surface-2)]/40">
                          <td className="py-3 pr-3">
                            <div className="text-[11px] text-[var(--text-muted)]">{row.course}</div>
                            <div className="font-medium text-[var(--text-primary)]">{row.chapter}</div>
                          </td>
                          <td className="py-3 text-center">
                            {item.isMastered ? (
                              <Badge tone="sage">已掌握</Badge>
                            ) : item.meta.nextReviewDate ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <Badge
                                  tone={
                                    item.retentionPct >= 70
                                      ? 'sage'
                                      : item.retentionPct >= 45
                                        ? 'amber'
                                        : 'rust'
                                  }
                                >
                                  {item.retentionPct}%
                                </Badge>
                                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                                  {item.meta.nextReviewDate.slice(5)}
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStartCurve(item)}
                                className="cursor-pointer text-[11px] text-[var(--accent)] hover:underline"
                              >
                                啟動曲線
                              </button>
                            )}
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
                            {item.meta.text || '—'}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditMatrix(row)
                                  setEmCourse(row.course)
                                  setEmChapter(row.chapter)
                                  setEmNotes(item.meta.text)
                                  setEmPreview(item.meta.previewTopic)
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
                      )
                    })}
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
                placeholder="章節名稱"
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

      {/* Tab 4: Certification Exams */}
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

      {/* Tab 5: Weekly Timetable */}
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
          ) : (
            (() => {
              const hasWeekend = data.scheduleBase.some(
                (s) => s.day_of_week === 6 || s.day_of_week === 7
              )
              const days: (1 | 2 | 3 | 4 | 5 | 6 | 7)[] = hasWeekend
                ? [7, 1, 2, 3, 4, 5, 6]
                : [1, 2, 3, 4, 5]
              return (
                <div
                  className={cn(
                    'grid grid-cols-1 gap-3',
                    hasWeekend ? 'md:grid-cols-7' : 'md:grid-cols-5'
                  )}
                >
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
            })()
          )}
        </Card>
      )}

      {/* Tab 6: Deadlines */}
      {tab === 'deadlines' && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">考試與作業死線</h2>
          {deadlines.length === 0 ? (
            <EmptyState text="尚無死線" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {deadlines.map((d) => {
                const days = diffDays(today, d.date)
                return (
                  <div key={d.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone={d.tag === '考試' || d.tag === '證照檢定' ? 'rust' : 'slate'}>
                          {d.tag}
                        </Badge>
                        <span className="text-sm font-semibold">{d.title}</span>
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

      {/* Tab 7: GPA */}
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

      {/* Edit Matrix / Class Progress Modal (preserves Ebbinghaus metadata!) */}
      <Modal open={Boolean(editMatrix)} title="編輯進度與章節" onClose={() => setEditMatrix(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editMatrix) return
            const prevMeta = parseStudyMeta(editMatrix)
            updateStudyMatrixRow(editMatrix.id, {
              course: emCourse.trim(),
              chapter: emChapter.trim(),
              notes: encodeStudyMeta({
                ...prevMeta,
                text: emNotes.trim(),
                previewTopic: emPreview.trim(),
              }),
            })
            setEditMatrix(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="科目" value={emCourse} onChange={(e) => setEmCourse(e.target.value)} required />
          <Input placeholder="章節／進度" value={emChapter} onChange={(e) => setEmChapter(e.target.value)} required />
          <Input placeholder="下次預習範圍（選填）" value={emPreview} onChange={(e) => setEmPreview(e.target.value)} />
          <Input placeholder="重點備註" value={emNotes} onChange={(e) => setEmNotes(e.target.value)} />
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
