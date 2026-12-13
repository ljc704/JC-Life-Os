import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { hasConfiguredPassword, setSitePassword, verifySitePassword } from '../../lib/auth'
import { Button, Input } from '../ui/Primitives'

export function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const { updateSyncConfig } = useLifeOS()
  const [isFirstSetup] = useState(() => !hasConfiguredPassword())
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [appsScriptUrl, setAppsScriptUrl] = useState('')
  const [syncAsPassphrase, setSyncAsPassphrase] = useState(true)
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmed = password.trim()

    if (isFirstSetup) {
      if (trimmed.length < 4) {
        setError('密碼請至少設定 4 個字元。')
        return
      }
      if (trimmed !== confirmPassword.trim()) {
        setError('兩次輸入的密碼不一致，請重新確認。')
        return
      }
      setBusy(true)
      try {
        await setSitePassword(trimmed)
        const patch: { passphrase?: string; appsScriptUrl?: string } = {}
        if (syncAsPassphrase) patch.passphrase = trimmed
        if (appsScriptUrl.trim()) patch.appsScriptUrl = appsScriptUrl.trim()
        if (Object.keys(patch).length > 0) {
          updateSyncConfig(patch)
        }
        onUnlocked()
      } finally {
        setBusy(false)
      }
      return
    }

    if (!trimmed) {
      setError('請輸入密碼。')
      return
    }
    setBusy(true)
    try {
      const ok = await verifySitePassword(trimmed)
      if (!ok) {
        setError('密碼錯誤，請再試一次。')
        return
      }
      onUnlocked()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="paper-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--accent)]">
            {isFirstSetup ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <h1 className="mt-4 font-serif-editorial text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            JC Life OS
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {isFirstSetup
              ? '首次於此裝置開啟，請先設定個人進入密碼'
              : '請輸入個人密碼以解鎖生活管理系統'}
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="input-gate-password"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              {isFirstSetup ? '設定進入密碼（至少 4 碼）' : '進入密碼'}
            </label>
            <div className="relative">
              <Input
                id="input-gate-password"
                type={showPwd ? 'text' : 'password'}
                autoFocus
                autoComplete={isFirstSetup ? 'new-password' : 'current-password'}
                placeholder={isFirstSetup ? '輸入你想設定的密碼…' : '輸入密碼…'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={showPwd ? '隱藏密碼' : '顯示密碼'}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {isFirstSetup && (
            <>
              <div>
                <label
                  htmlFor="input-gate-confirm"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  再次確認密碼
                </label>
                <Input
                  id="input-gate-confirm"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="再次輸入相同密碼…"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={syncAsPassphrase}
                  onChange={(e) => setSyncAsPassphrase(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  同時作為 <strong>Apps Script 同步通關密語</strong>（只需記一組密碼）
                </span>
              </label>

              <div>
                <label
                  htmlFor="input-gate-url"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Apps Script 網址（選填，之後也能在「覆盤與系統」設定）
                </label>
                <Input
                  id="input-gate-url"
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={appsScriptUrl}
                  onChange={(e) => setAppsScriptUrl(e.target.value)}
                />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-3 py-2 text-xs text-[var(--rust)]">
              {error}
            </div>
          )}

          <Button
            id="btn-gate-submit"
            type="submit"
            variant="primary"
            className="w-full py-2.5"
            disabled={busy}
          >
            {isFirstSetup ? '設定密碼並進入系統' : '解鎖進入'}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--sage)]" />
          <span>密碼經 SHA-256 雜湊僅存於本機瀏覽器，不會上傳至 GitHub</span>
        </div>
      </div>
    </div>
  )
}
