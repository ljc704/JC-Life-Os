import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getTodayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysISO(baseISO: string, deltaDays: number): string {
  const [y, m, d] = baseISO.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + deltaDays)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

/** Returns target - base in whole days */
export function diffDays(baseISO: string, targetISO: string): number {
  if (!baseISO || !targetISO) return 0
  const [y1, m1, d1] = baseISO.split('-').map(Number)
  const [y2, m2, d2] = targetISO.split('-').map(Number)
  const t1 = Date.UTC(y1, m1 - 1, d1)
  const t2 = Date.UTC(y2, m2 - 1, d2)
  return Math.round((t2 - t1) / 86400000)
}

export function isOverdue(dueDate: string, todayISO = getTodayISO()): boolean {
  if (!dueDate) return false
  return diffDays(todayISO, dueDate) < 0
}

export function getWeekdayName(day: number): string {
  const map: Record<number, string> = {
    1: '週一',
    2: '週二',
    3: '週三',
    4: '週四',
    5: '週五',
    6: '週六',
    7: '週日',
  }
  return map[day] || ''
}

export function getTodayWeekday(): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const jsDay = new Date().getDay()
  return (jsDay === 0 ? 7 : jsDay) as 1 | 2 | 3 | 4 | 5 | 6 | 7
}

export function scoreToGPA43(score: number): number {
  if (score >= 90) return 4.3
  if (score >= 85) return 4.0
  if (score >= 80) return 3.7
  if (score >= 77) return 3.3
  if (score >= 73) return 3.0
  if (score >= 70) return 2.7
  if (score >= 67) return 2.3
  if (score >= 63) return 2.0
  if (score >= 60) return 1.7
  return 0
}

export function scoreToGPA40(score: number): number {
  if (score >= 80) return 4.0
  if (score >= 70) return 3.0
  if (score >= 60) return 2.0
  if (score >= 50) return 1.0
  return 0
}

export function formatCurrencyTWD(val: number): string {
  return `NT$ ${Math.round(val).toLocaleString('zh-TW')}`
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}
