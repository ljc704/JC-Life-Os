import { lazy, Suspense, useEffect, useState } from 'react'
import { AppShell } from './components/layout/AppShell'
import { LockScreen } from './components/layout/LockScreen'
import { TodayModule } from './components/modules/TodayModule'
import { LifeOSProvider, useLifeOS } from './context/LifeOSContext'
import { isSessionUnlocked, lockSession, setSitePasswordHash } from './lib/auth'
import { consumePairingFromUrl } from './lib/pairing'

const CalendarModule = lazy(() =>
  import('./components/modules/CalendarModule').then((m) => ({ default: m.CalendarModule }))
)
const TasksModule = lazy(() =>
  import('./components/modules/TasksModule').then((m) => ({ default: m.TasksModule }))
)
const NotesModule = lazy(() =>
  import('./components/modules/NotesModule').then((m) => ({ default: m.NotesModule }))
)
const StudyModule = lazy(() =>
  import('./components/modules/StudyModule').then((m) => ({ default: m.StudyModule }))
)
const ResearchModule = lazy(() =>
  import('./components/modules/ResearchModule').then((m) => ({ default: m.ResearchModule }))
)
const ReadingModule = lazy(() =>
  import('./components/modules/ReadingModule').then((m) => ({ default: m.ReadingModule }))
)
const NewsModule = lazy(() =>
  import('./components/modules/NewsModule').then((m) => ({ default: m.NewsModule }))
)
const FinanceModule = lazy(() =>
  import('./components/modules/FinanceModule').then((m) => ({ default: m.FinanceModule }))
)
const CountersModule = lazy(() =>
  import('./components/modules/CountersModule').then((m) => ({ default: m.CountersModule }))
)
const SportsModule = lazy(() =>
  import('./components/modules/SportsModule').then((m) => ({ default: m.SportsModule }))
)
const LifeModule = lazy(() =>
  import('./components/modules/LifeModule').then((m) => ({ default: m.LifeModule }))
)
const SystemModule = lazy(() =>
  import('./components/modules/SystemModule').then((m) => ({ default: m.SystemModule }))
)

function ModuleFallback() {
  return (
    <div className="space-y-4 py-4">
      <div className="h-8 w-44 animate-pulse rounded-xl bg-[var(--bg-surface-2)]" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="paper-card h-44 animate-pulse rounded-2xl" />
        <div className="paper-card h-44 animate-pulse rounded-2xl" />
      </div>
    </div>
  )
}

function ActiveModuleView() {
  const { activeModule } = useLifeOS()

  if (activeModule === 'today') {
    return <TodayModule />
  }

  return (
    <Suspense fallback={<ModuleFallback />}>
      {activeModule === 'calendar' && <CalendarModule />}
      {activeModule === 'tasks' && <TasksModule />}
      {activeModule === 'notes' && <NotesModule />}
      {activeModule === 'study' && <StudyModule />}
      {activeModule === 'research' && <ResearchModule />}
      {activeModule === 'reading' && <ReadingModule />}
      {activeModule === 'news' && <NewsModule />}
      {activeModule === 'finance' && <FinanceModule />}
      {activeModule === 'counters' && <CountersModule />}
      {activeModule === 'sports' && <SportsModule />}
      {activeModule === 'life' && <LifeModule />}
      {activeModule === 'system' && <SystemModule />}
    </Suspense>
  )
}

export default function App() {
  const [pairVersion, setPairVersion] = useState(0)
  const [unlocked, setUnlocked] = useState(() => {
    const incomingPair = consumePairingFromUrl()
    if (incomingPair) {
      if (incomingPair.h) {
        setSitePasswordHash(incomingPair.h)
      }
      lockSession()
      return false
    }
    return isSessionUnlocked()
  })

  useEffect(() => {
    const onHashChange = () => {
      const incomingPair = consumePairingFromUrl()
      if (incomingPair) {
        if (incomingPair.h) {
          setSitePasswordHash(incomingPair.h)
        }
        lockSession()
        setUnlocked(false)
        setPairVersion((v) => v + 1)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const handleLock = () => {
    lockSession()
    setUnlocked(false)
  }

  return (
    <LifeOSProvider>
      {unlocked ? (
        <AppShell onLock={handleLock}>
          <ActiveModuleView />
        </AppShell>
      ) : (
        <LockScreen key={pairVersion} onUnlocked={() => setUnlocked(true)} />
      )}
    </LifeOSProvider>
  )
}
