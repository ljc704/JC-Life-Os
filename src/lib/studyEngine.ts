import type { ScheduleBaseSlot, StudyMatrixRow } from '../types/lifeos'
import { addDaysISO, diffDays, getTodayISO } from './utils'

/**
 * Standard Ebbinghaus spaced-repetition review intervals (in days):
 * Stage 0 -> +1d, Stage 1 -> +2d, Stage 2 -> +4d, Stage 3 -> +7d, Stage 4 -> +15d, Stage 5 -> +30d
 */
export const EBBINGHAUS_INTERVALS = [1, 2, 4, 7, 15, 30] as const

// Memory stability S (in days) per completed review stage for R(t) = exp(-t / S)
const STABILITY_DAYS = [1.2, 2.8, 6, 12, 25, 50, 120]

export interface StudyMeta {
  /** Plain user notes */
  text: string
  /** Date the class / study session occurred (YYYY-MM-DD) */
  classDate: string
  /** Completed Ebbinghaus review count (0..6) */
  reviewStage: number
  /** Next scheduled review date (YYYY-MM-DD), empty if mastered or not scheduled */
  nextReviewDate: string
  /** Last reviewed date (YYYY-MM-DD) */
  lastReviewedAt: string
  /** History of completed review dates */
  reviewHistory: string[]
  /** Next class topic to preview before next session */
  previewTopic: string
  /** Target date for preview (usually next class date from scheduleBase) */
  previewDate: string
  /** Whether preview for next class is completed */
  previewDone: boolean
}

const META_PREFIX = '__JC_STUDY_V2__:'

export function parseStudyMeta(row: StudyMatrixRow): StudyMeta {
  const raw = row.notes || ''
  if (raw.startsWith(META_PREFIX)) {
    try {
      const p = JSON.parse(raw.slice(META_PREFIX.length)) as Partial<StudyMeta>
      return {
        text: typeof p.text === 'string' ? p.text : '',
        classDate: typeof p.classDate === 'string' ? p.classDate : '',
        reviewStage: Math.max(0, Math.min(EBBINGHAUS_INTERVALS.length, Number(p.reviewStage) || 0)),
        nextReviewDate: typeof p.nextReviewDate === 'string' ? p.nextReviewDate : '',
        lastReviewedAt: typeof p.lastReviewedAt === 'string' ? p.lastReviewedAt : '',
        reviewHistory: Array.isArray(p.reviewHistory) ? p.reviewHistory.filter((x) => typeof x === 'string') : [],
        previewTopic: typeof p.previewTopic === 'string' ? p.previewTopic : '',
        previewDate: typeof p.previewDate === 'string' ? p.previewDate : '',
        previewDone: Boolean(p.previewDone),
      }
    } catch {
      // fall through to legacy plain text
    }
  }
  return {
    text: raw,
    classDate: '',
    reviewStage: row.read_2 ? 2 : row.read_1 ? 1 : 0,
    nextReviewDate: '',
    lastReviewedAt: '',
    reviewHistory: [],
    previewTopic: '',
    previewDate: '',
    previewDone: false,
  }
}

export function encodeStudyMeta(meta: StudyMeta): string {
  return META_PREFIX + JSON.stringify(meta)
}

/**
 * Estimate current memory retention percentage (0..100) using Ebbinghaus exponential decay R(t) = e^(-t/S).
 */
export function calcRetentionPct(meta: StudyMeta, today = getTodayISO()): number {
  const anchor = meta.lastReviewedAt || meta.classDate
  if (!anchor) return meta.reviewStage > 0 ? 75 : 0
  const elapsed = Math.max(0, diffDays(anchor, today))
  const stability = STABILITY_DAYS[Math.min(meta.reviewStage, STABILITY_DAYS.length - 1)]
  const r = Math.exp(-elapsed / stability)
  return Math.max(5, Math.min(100, Math.round(r * 100)))
}

export type ReviewRating = 'forgot' | 'fuzzy' | 'good'

/**
 * Advance Ebbinghaus spaced-repetition schedule based on recall quality.
 */
export function applyReviewRating(
  meta: StudyMeta,
  rating: ReviewRating,
  today = getTodayISO()
): StudyMeta {
  const history = meta.reviewHistory.includes(today)
    ? meta.reviewHistory
    : [...meta.reviewHistory.slice(-11), today]

  if (rating === 'forgot') {
    return {
      ...meta,
      reviewStage: 0,
      lastReviewedAt: today,
      nextReviewDate: addDaysISO(today, EBBINGHAUS_INTERVALS[0]),
      reviewHistory: history,
    }
  }

  if (rating === 'fuzzy') {
    const interval = EBBINGHAUS_INTERVALS[Math.min(meta.reviewStage, EBBINGHAUS_INTERVALS.length - 1)]
    return {
      ...meta,
      lastReviewedAt: today,
      nextReviewDate: addDaysISO(today, Math.max(1, Math.round(interval * 0.7))),
      reviewHistory: history,
    }
  }

  // rating === 'good'
  const nextStage = Math.min(EBBINGHAUS_INTERVALS.length, meta.reviewStage + 1)
  const isMastered = nextStage >= EBBINGHAUS_INTERVALS.length
  const nextInterval = isMastered ? 0 : EBBINGHAUS_INTERVALS[nextStage]
  return {
    ...meta,
    reviewStage: nextStage,
    lastReviewedAt: today,
    nextReviewDate: isMastered ? '' : addDaysISO(today, nextInterval),
    reviewHistory: history,
  }
}

/**
 * Given a course name and the weekly timetable (scheduleBase), compute the next class date after `fromDate`.
 */
export function findNextClassDate(
  courseName: string,
  scheduleBase: ScheduleBaseSlot[],
  fromDate = getTodayISO()
): string {
  const norm = courseName.trim().toLowerCase()
  if (!norm) return addDaysISO(fromDate, 7)

  const matchingDays = new Set<number>()
  scheduleBase.forEach((slot) => {
    const c = slot.course_name.trim().toLowerCase()
    if (c && (c === norm || c.includes(norm) || norm.includes(c))) {
      matchingDays.add(slot.day_of_week) // 1=Mon..7=Sun
    }
  })

  if (matchingDays.size === 0) return addDaysISO(fromDate, 7)

  for (let offset = 1; offset <= 7; offset++) {
    const candidate = addDaysISO(fromDate, offset)
    const [y, m, d] = candidate.split('-').map(Number)
    const jsDay = new Date(y, m - 1, d).getDay()
    const dow = jsDay === 0 ? 7 : jsDay
    if (matchingDays.has(dow)) return candidate
  }
  return addDaysISO(fromDate, 7)
}

export interface EnrichedStudyRow {
  row: StudyMatrixRow
  meta: StudyMeta
  retentionPct: number
  isDueToday: boolean
  isMastered: boolean
  daysUntilReview: number | null
  needsPreview: boolean
}

export function enrichStudyRows(
  rows: StudyMatrixRow[],
  today = getTodayISO()
): EnrichedStudyRow[] {
  return rows.map((row) => {
    const meta = parseStudyMeta(row)
    const isMastered = meta.reviewStage >= EBBINGHAUS_INTERVALS.length
    const daysUntilReview = meta.nextReviewDate ? diffDays(today, meta.nextReviewDate) : null
    const isDueToday = !isMastered && daysUntilReview !== null && daysUntilReview <= 0
    const needsPreview = Boolean(meta.previewTopic && !meta.previewDone)
    return {
      row,
      meta,
      retentionPct: calcRetentionPct(meta, today),
      isDueToday,
      isMastered,
      daysUntilReview,
      needsPreview,
    }
  })
}
