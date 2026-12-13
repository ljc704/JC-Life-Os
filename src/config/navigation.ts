import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Compass,
  GraduationCap,
  Hourglass,
  LayoutDashboard,
  Newspaper,
  NotebookPen,
  Settings2,
  Sparkles,
  Volleyball,
  Wallet,
} from 'lucide-react'
import type { ModuleId } from '../types/lifeos'

export interface NavItem {
  id: ModuleId
  number: number
  label: string
  shortLabel: string
  group: '核心日常' | '學習與成長' | '財經與資產' | '生活與系統'
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'today', number: 1, label: '今日總覽', shortLabel: '今日', group: '核心日常', icon: LayoutDashboard },
  { id: 'calendar', number: 2, label: '日曆排程', shortLabel: '日曆', group: '核心日常', icon: CalendarDays },
  { id: 'tasks', number: 3, label: '四象限待辦', shortLabel: '待辦', group: '核心日常', icon: CheckSquare },
  { id: 'notes', number: 4, label: '想法與筆記', shortLabel: '筆記', group: '核心日常', icon: NotebookPen },

  { id: 'study', number: 5, label: '課業與考試', shortLabel: '課業', group: '學習與成長', icon: GraduationCap },
  { id: 'research', number: 6, label: '升學與研究', shortLabel: '升學', group: '學習與成長', icon: Sparkles },
  { id: 'reading', number: 7, label: '閱讀與書摘', shortLabel: '閱讀', group: '學習與成長', icon: BookOpen },

  { id: 'news', number: 8, label: '財經新聞', shortLabel: '財經', group: '財經與資產', icon: Newspaper },
  { id: 'finance', number: 9, label: '財務與資產', shortLabel: '資產', group: '財經與資產', icon: Wallet },

  { id: 'counters', number: 10, label: '倒數與累積', shortLabel: '倒數', group: '生活與系統', icon: Hourglass },
  { id: 'sports', number: 11, label: '排球紀錄', shortLabel: '排球', group: '生活與系統', icon: Volleyball },
  { id: 'life', number: 12, label: '生活與交通', shortLabel: '交通', group: '生活與系統', icon: Compass },
  { id: 'system', number: 13, label: '系統', shortLabel: '系統', group: '生活與系統', icon: Settings2 },
]

export const MOBILE_PRIMARY_IDS: ModuleId[] = ['today', 'calendar', 'tasks', 'news']
