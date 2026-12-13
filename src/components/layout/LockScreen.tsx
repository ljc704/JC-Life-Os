import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import {
  hasConfiguredPassword,
  setSitePassword,
  sha256Hex,
  verifySitePassword,
} from '../../lib/auth'
import {
  clearPendingPairing,
  getPendingPairing,
  type DevicePairingPayload,
} from '../../lib/pairing'
import { Button, Input } from '../ui/Primitives'

type FirstSetupMode = 'create' | 'link'

export function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const { updateSyncConfig, adoptRemotePairing, syncSitePasswordHash } = useLifeOS()
  const [pendingPair, setPendingPair] = useState<DevicePairingPayload | null>(() => getPendingPairing())
  const [isFirstSetup, setIsFirstSetup] = useState(() => !hasConfiguredPassword() && !getPendingPairing())
  const [setupMode, setSetupMode] = useState<FirstSetupMode>('link')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [appsScriptUrl, setAppsScriptUrl] = useState('')
  const [syncAsPassphrase, setSyncAsPassphrase] = useState(true)
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState('')
  const [infoNotice, setInfoNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfoNotice('')
    const trimmed = password.trim()

    // Case 1: Arrived via PC -> Phone QR Code / Pairing Link
    if (pendingPair) {
      if (!trimmed) {
        setError('請輸入與電腦相同的登入密碼。')
        return
      }
      setBusy(true)
      try {
        if (pendingPair.h) {
          const ok = await verifySitePassword(trimmed)
          if (!ok) {
            setError('密碼與電腦不一致，請輸入與電腦相同的登入密碼。')
            return
          }
        } else {
          await setSitePassword(trimmed)
        }

        const passphraseToUse = pendingPair.same ? trimmed : pendingPair.p || trimmed
        const res = await adoptRemotePairing(pendingPair.u, passphraseToUse, {
          themePreset: pendingPair.tp,
          themeMode: pendingPair.tm,
        })

        clearPendingPairing()
        setPendingPair(null)

        if (!res.ok) {
          // Even if cloud pull temporarily failed (e.g. offline), save the paired URL & unlock
          updateSyncConfig({
            appsScriptUrl: pendingPair.u,
            passphrase: passphraseToUse,
          })
        }
        onUnlocked()
      } finally {
        setBusy(false)
      }
      return
    }

    // Case 2: First-time setup on this device (either link to PC or create fresh)
    if (isFirstSetup) {
      if (setupMode === 'link') {
        const cleanUrl = appsScriptUrl.trim()
        if (!cleanUrl.startsWith('https://')) {
          setError('請貼上電腦使用的 Apps Script 網址（https://script.google.com/…）')
          return
        }
        if (!trimmed) {
          setError('請輸入與電腦相同的登入密碼／通關密語。')
          return
        }
        setBusy(true)
        try {
          const res = await adoptRemotePairing(cleanUrl, trimmed)
          if (!res.ok) {
            setError(res.message || '連線失敗，請確認 Apps Script 網址與密碼是否與電腦一致。')
            return
          }

          if (res.cloudAuthHash) {
            const inputHash = await sha256Hex(trimmed)
            if (inputHash === res.cloudAuthHash) {
              await verifySitePassword(trimmed)
              onUnlocked()
            } else {
              // Connected to Sheets, but PC uses a different site login password than Apps Script passphrase
              setIsFirstSetup(false)
              setPassword('')
              setInfoNotice('已成功連線電腦試算表並同步資料！請再輸入電腦的「進站登入密碼」解鎖。')
            }
          } else {
            const hash = await setSitePassword(trimmed)
            syncSitePasswordHash(hash)
            onUnlocked()
          }
        } finally {
          setBusy(false)
        }
        return
      }

      // Create fresh system on first device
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
        const hash = await setSitePassword(trimmed)
        syncSitePasswordHash(hash)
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

    // Case 3: Returning user unlock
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
            {pendingPair ? (
              <Smartphone className="h-5 w-5" />
            ) : isFirstSetup ? (
              <KeyRound className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <h1 className="mt-4 font-serif-editorial text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            JC Life OS
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {pendingPair
              ? '已掃描電腦配對碼，請輸入與電腦相同的登入密碼'
              : isFirstSetup
                ? '首次於此裝置開啟，請選擇同步電腦或建立新系統'
                : '請輸入個人密碼以解鎖生活管理系統'}
          </p>
        </div>

        {/* Paired via PC QR Code banner */}
        {pendingPair && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--sage)]/30 bg-[var(--sage-soft)] p-3.5 text-xs text-[var(--sage)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">已自動帶入電腦同步設定</div>
              <p className="mt-0.5 opacity-90">
                免重貼 Apps Script 網址，輸入與電腦相同的登入密碼後即自動同步全部資料與設定。
              </p>
            </div>
          </div>
        )}

        {/* First-time setup mode toggle: Link to PC vs Create New */}
        {isFirstSetup && !pendingPair && (
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              onClick={() => {
                setSetupMode('link')
                setError('')
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                setupMode === 'link'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              手機同步電腦
            </button>
            <button
              type="button"
              onClick={() => {
                setSetupMode('create')
                setError('')
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                setupMode === 'create'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              首次建立新系統
            </button>
          </div>
        )}

        {infoNotice && (
          <div className="mb-4 rounded-xl border border-[var(--sage)]/30 bg-[var(--sage-soft)] px-3 py-2 text-xs text-[var(--sage)]">
            {infoNotice}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {isFirstSetup && !pendingPair && setupMode === 'link' && (
            <div>
              <label
                htmlFor="input-gate-url"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                電腦使用的 Apps Script 網址
              </label>
              <Input
                id="input-gate-url"
                type="url"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={appsScriptUrl}
                onChange={(e) => setAppsScriptUrl(e.target.value)}
                required
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                💡 懶得貼網址？在電腦版「覆盤與系統」開啟 QR Code，用手機相機一掃即可免貼網址！
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="input-gate-password"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              {pendingPair
                ? '電腦登入密碼（同一組密碼）'
                : isFirstSetup && setupMode === 'create'
                  ? '設定進入密碼（至少 4 碼）'
                  : isFirstSetup && setupMode === 'link'
                    ? '登入密碼（與電腦相同）'
                    : '進入密碼'}
            </label>
            <div className="relative">
              <Input
                id="input-gate-password"
                type={showPwd ? 'text' : 'password'}
                autoFocus
                autoComplete={
                  isFirstSetup && setupMode === 'create' ? 'new-password' : 'current-password'
                }
                placeholder={
                  pendingPair || (isFirstSetup && setupMode === 'link')
                    ? '輸入與電腦相同的密碼…'
                    : isFirstSetup
                      ? '輸入你想設定的密碼…'
                      : '輸入密碼…'
                }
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

          {isFirstSetup && !pendingPair && setupMode === 'create' && (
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
                  htmlFor="input-gate-url-create"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Apps Script 網址（選填，之後也能在「覆盤與系統」設定）
                </label>
                <Input
                  id="input-gate-url-create"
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
            {busy
              ? '同步驗證中…'
              : pendingPair
                ? '解鎖並同步電腦資料'
                : isFirstSetup && setupMode === 'link'
                  ? '同步電腦資料並登入'
                  : isFirstSetup
                    ? '設定密碼並進入系統'
                    : '解鎖進入'}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--sage)]" />
          <span>密碼僅存 SHA-256 雜湊並跨裝置自動同步，不會明文上傳至 GitHub</span>
        </div>
      </div>
    </div>
  )
}
