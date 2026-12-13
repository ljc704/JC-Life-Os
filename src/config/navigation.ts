import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Code2,
  Compass,
  Dumbbell,
  FolderKanban,
  GraduationCap,
  Hourglass,
  LayoutDashboard,
  Newspaper,
  Settings2,
  Sparkles,
  Wallet,
} from 'lucide-react'
import type { ModuleId } from '../types/lifeos'

export interface NavItem {
  id: ModuleId
  number: number
  label: string
  shortLabel: string
  group: '核心日常' | '學習與成長' | '財經與量化' | '生活與系統'
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'today', number: 1, label: '今日總覽', shortLabel: '今日', group: '核心日常', icon: LayoutDashboard },
  { id: 'calendar', number: 2, label: '日曆排程', shortLabel: '日曆', group: '核心日常', icon: CalendarDays },
  { id: 'tasks', number: 3, label: '四象限待辦', shortLabel: '待辦', group: '核心日常', icon: CheckSquare },
  { id: 'projects', number: 4, label: '專案與目標', shortLabel: '專案', group: '核心日常', icon: FolderKanban },

  { id: 'study', number: 5, label: '課業與考試', shortLabel: '課業', group: '學習與成長', icon: GraduationCap },
  { id: 'research', number: 6, label: '升學與研究', shortLabel: '升學', group: '學習與成長', icon: Sparkles },
  { id: 'reading', number: 7, label: '閱讀與書摘', shortLabel: '閱讀', group: '學習與成長', icon: BookOpen },

  { id: 'news', number: 8, label: '財經新聞', shortLabel: '財經', group: '財經與量化', icon: Newspaper },
  { id: 'finance', number: 9, label: '財務與資產', shortLabel: '資產', group: '財經與量化', icon: Wallet },
  { id: 'quant', number: 10, label: '程式與量化', shortLabel: '量化', group: '財經與量化', icon: Code2 },

  { id: 'counters', number: 11, label: '倒數與累積', shortLabel: '倒數', group: '生活與系統', icon: Hourglass },
  { id: 'sports', number: 12, label: '運動與訓練', shortLabel: '運動', group: '生活與系統', icon: Dumbbell },
  { id: 'life', number: 13, label: '生活與交通', shortLabel: '生活', group: '生活與系統', icon: Compass },
  { id: 'system', number: 14, label: '覆盤與系統', shortLabel: '系統', group: '生活與系統', icon: Settings2 },
]

export const MOBILE_PRIMARY_IDS: ModuleId[] = ['today', 'calendar', 'tasks', 'projects']
