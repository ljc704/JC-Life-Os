import { useState } from 'react'
import { AppShell } from './components/layout/AppShell'
import { LockScreen } from './components/layout/LockScreen'
import { LoFiProvider } from './components/layout/LoFiPlayer'
import { CalendarModule } from './components/modules/CalendarModule'
import { CountersModule } from './components/modules/CountersModule'
import { FinanceModule } from './components/modules/FinanceModule'
import { LifeModule } from './components/modules/LifeModule'
import { NewsModule } from './components/modules/NewsModule'
import { ProjectsModule } from './components/modules/ProjectsModule'
import { QuantModule } from './components/modules/QuantModule'
import { ReadingModule } from './components/modules/ReadingModule'
import { ResearchModule } from './components/modules/ResearchModule'
import { SportsModule } from './components/modules/SportsModule'
import { StudyModule } from './components/modules/StudyModule'
import { SystemModule } from './components/modules/SystemModule'
import { TasksModule } from './components/modules/TasksModule'
import { TodayModule } from './components/modules/TodayModule'
import { LifeOSProvider, useLifeOS } from './context/LifeOSContext'
import { isSessionUnlocked, lockSession } from './lib/auth'

function ActiveModuleView() {
  const { activeModule } = useLifeOS()

  switch (activeModule) {
    case 'today':
      return <TodayModule />
    case 'calendar':
      return <CalendarModule />
    case 'tasks':
      return <TasksModule />
    case 'projects':
      return <ProjectsModule />
    case 'study':
      return <StudyModule />
    case 'research':
      return <ResearchModule />
    case 'reading':
      return <ReadingModule />
    case 'news':
      return <NewsModule />
    case 'finance':
      return <FinanceModule />
    case 'quant':
      return <QuantModule />
    case 'counters':
      return <CountersModule />
    case 'sports':
      return <SportsModule />
    case 'life':
      return <LifeModule />
    case 'system':
      return <SystemModule />
    default:
      return <TodayModule />
  }
}

export default function App() {
  const [unlocked, setUnlocked] = useState(() => isSessionUnlocked())

  const handleLock = () => {
    lockSession()
    setUnlocked(false)
  }

  return (
    <LifeOSProvider>
      {unlocked ? (
        <LoFiProvider>
          <AppShell onLock={handleLock}>
            <ActiveModuleView />
          </AppShell>
        </LoFiProvider>
      ) : (
        <LockScreen onUnlocked={() => setUnlocked(true)} />
      )}
    </LifeOSProvider>
  )
}
