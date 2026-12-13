import {
  Check,
  CheckCheck,
  Loader2,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import {
  buildAiContextSnapshot,
  executeAiAction,
  getActionBadgeMeta,
} from '../../lib/aiActions'
import {
  isRemoteConfigured,
  sendAiChatToAppsScript,
  type AiActionItem,
} from '../../lib/api'
import { hapticTap } from '../../lib/haptics'
import { cn, getTodayISO, getTodayWeekday, getWeekdayName } from '../../lib/utils'
import { Badge, Button } from '../ui/Primitives'

interface ProposedAction extends AiActionItem {
  _key: string
  _status: 'pending' | 'applied' | 'dismissed' | 'error'
  _result?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  actions?: ProposedAction[]
  isError?: boolean
}

const EXAMPLE_PROMPTS = [
  '幫我看看這週有哪些行程和待辦，哪天比較空？',
  '把收件匣裡最重要的任務移到 Q1 並設明天截止',
  '把明天最早的那個行程改到後天同一時間',
  '幫我今天全部微習慣打卡，並新增明天 20:00 運動 1 小時',
]

export function AiAssistantDrawer({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const ctx = useLifeOS()
  const { syncConfig, data, setActiveModule, showToast } = ctx

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [autoApplySafe, setAutoApplySafe] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const connected = isRemoteConfigured(syncConfig)

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 80)
    }
  }, [open])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, sending])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const applyOneAction = (msgId: string, actionKey: string) => {
    const targetMsg = messages.find((m) => m.id === msgId)
    const targetAct = targetMsg?.actions?.find((a) => a._key === actionKey)
    if (!targetAct || targetAct._status !== 'pending') return

    const res = executeAiAction(targetAct, ctx)
    hapticTap()
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : {
              ...m,
              actions: m.actions?.map((a) =>
                a._key !== actionKey
                  ? a
                  : {
                      ...a,
                      _status: res.ok ? 'applied' : 'error',
                      _result: res.message,
                    }
              ),
            }
      )
    )
    if (res.ok) {
      showToast(res.message, 'success')
    } else {
      showToast(res.message, 'warn')
    }
  }

  const dismissOneAction = (msgId: string, actionKey: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : {
              ...m,
              actions: m.actions?.map((a) =>
                a._key !== actionKey ? a : { ...a, _status: 'dismissed' }
              ),
            }
      )
    )
  }

  const applyAllInMessage = (msgId: string) => {
    const targetMsg = messages.find((m) => m.id === msgId)
    if (!targetMsg?.actions) return
    const pending = targetMsg.actions.filter((a) => a._status === 'pending')
    if (pending.length === 0) return

    const results = new Map<string, { ok: boolean; message: string }>()
    let okCount = 0
    pending.forEach((act) => {
      const res = executeAiAction(act, ctx)
      results.set(act._key, res)
      if (res.ok) okCount++
    })

    hapticTap()
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : {
              ...m,
              actions: m.actions?.map((a) => {
                const r = results.get(a._key)
                if (!r) return a
                return { ...a, _status: r.ok ? 'applied' : 'error', _result: r.message }
              }),
            }
      )
    )
    showToast(`已套用 ${okCount} / ${pending.length} 項變更並自動同步`, okCount > 0 ? 'success' : 'warn')
  }

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim()
    if (!text || sending) return

    hapticTap()
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
    }
    const nextHistory = [...messages, userMsg]
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }))

    setMessages((prev) => [...prev, userMsg])
    if (!overrideText) setInput('')
    setSending(true)

    const today = getTodayISO()
    const weekday = getWeekdayName(getTodayWeekday())
    const snapshot = buildAiContextSnapshot(data, today)

    const res = await sendAiChatToAppsScript(syncConfig, {
      message: text,
      history: nextHistory.slice(0, -1),
      contextSnapshot: snapshot,
      today,
      weekday,
    })

    setSending(false)

    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: res.message || '呼叫 AI 失敗，請確認 Apps Script 設定。',
          isError: true,
        },
      ])
      return
    }

    const rawActions = Array.isArray(res.actions) ? res.actions : []
    const proposed: ProposedAction[] = rawActions.map((act, idx) => {
      const base: ProposedAction = {
        ...act,
        _key: `act_${Date.now()}_${idx}`,
        _status: 'pending',
      }
      if (autoApplySafe && !getActionBadgeMeta(act.op).isDestructive) {
        const r = executeAiAction(act, ctx)
        base._status = r.ok ? 'applied' : 'error'
        base._result = r.message
      }
      return base
    })

    if (autoApplySafe && proposed.some((p) => p._status === 'applied')) {
      const appliedCount = proposed.filter((p) => p._status === 'applied').length
      showToast(`AI 已自動套用 ${appliedCount} 項變更並同步`, 'success')
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply || '已完成分析。',
        actions: proposed.length > 0 ? proposed : undefined,
      },
    ])
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  if (!open) return null

  return (
    <div
      id="ai-assistant-drawer"
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/40 backdrop-blur-[2px] sm:items-stretch"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <section
        aria-label="JC Life OS AI 秘書"
        className="pb-safe relative z-10 flex h-[86dvh] w-full flex-col rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl sm:h-full sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Life OS AI 秘書
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                直接說要新增、改期、移動、完成或刪除
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="清除對話紀錄"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--rust)]"
                aria-label="清除對話"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose()
                setActiveModule('system')
              }}
              title="前往 AI 與系統設定"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]"
              aria-label="AI 設定"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              id="btn-close-ai-drawer"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="關閉 AI 秘書"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Auto-apply toggle strip */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/60 px-4 py-2 text-[11px] text-[var(--text-secondary)]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={autoApplySafe}
              onChange={(e) => setAutoApplySafe(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>新增／修改直接套用（刪除一律需手動確認）</span>
          </label>
          <span className="font-mono-num hidden text-[10px] text-[var(--text-muted)] sm:inline">
            Ctrl+J
          </span>
        </div>

        {/* Messages Body */}
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {!connected && (
            <div className="rounded-2xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-3.5 text-xs text-[var(--text-primary)]">
              <div className="font-semibold text-[var(--amber)]">尚未綁定 Apps Script 後端</div>
              <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                請先到「覆盤與系統」填入 Apps Script 網址與通關密語，並在 Apps Script 指令碼屬性新增免費的{' '}
                <code className="rounded bg-[var(--bg-surface)] px-1 py-0.5 font-mono-num text-[11px]">
                  GEMINI_API_KEY
                </code>
                ，即可啟用站內 AI 秘書。
              </p>
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="mt-2.5"
                onClick={() => {
                  onClose()
                  setActiveModule('system')
                }}
              >
                前往設定 AI 連線
              </Button>
            </div>
          )}

          {messages.length === 0 && (
            <div className="space-y-3 pt-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  我會讀取你目前的課表、行程、待辦、專案、習慣與書單，直接幫你修改！
                </p>
                <p className="mt-1">
                  每次修改都會先顯示「變更提案卡」，你按確認就會立即更新並自動同步到 Google Sheets 與 S25+ 手機。
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">試試這樣說：</div>
                {EXAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    disabled={sending}
                    className="block w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 disabled:opacity-50"
                  >
                    「{prompt}」
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const pendingCount = msg.actions?.filter((a) => a._status === 'pending').length || 0
            return (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col gap-2',
                  msg.role === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed',
                    msg.role === 'user'
                      ? 'rounded-br-md bg-[var(--accent)] text-[var(--accent-fg)]'
                      : msg.isError
                        ? 'rounded-bl-md border border-[var(--rust)]/30 bg-[var(--rust-soft)] text-[var(--rust)]'
                        : 'rounded-bl-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  )}
                >
                  {msg.text}
                </div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="w-full space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        變更提案（{msg.actions.length} 項）
                      </span>
                      {pendingCount > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => applyAllInMessage(msg.id)}
                        >
                          <CheckCheck className="h-3 w-3" /> 全部套用（{pendingCount}）
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {msg.actions.map((act) => {
                        const meta = getActionBadgeMeta(act.op)
                        return (
                          <div
                            key={act._key}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <Badge tone={meta.tone}>{meta.label}</Badge>
                                  {act._status === 'applied' && (
                                    <span className="text-[11px] font-medium text-[var(--sage)]">
                                      ✓ 已套用
                                    </span>
                                  )}
                                  {act._status === 'dismissed' && (
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      已略過
                                    </span>
                                  )}
                                  {act._status === 'error' && (
                                    <span className="text-[11px] text-[var(--rust)]">
                                      {act._result || '套用失敗'}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 font-medium text-[var(--text-primary)]">
                                  {act.summary}
                                </div>
                              </div>

                              {act._status === 'pending' && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={meta.isDestructive ? 'danger' : 'primary'}
                                    onClick={() => applyOneAction(msg.id, act._key)}
                                  >
                                    <Check className="h-3 w-3" /> 確認
                                  </Button>
                                  <button
                                    type="button"
                                    onClick={() => dismissOneAction(msg.id, act._key)}
                                    className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)]"
                                    aria-label="略過此變更"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {sending && (
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
              <span>AI 正在比對你的課表與待辦並規劃變更…</span>
            </div>
          )}
        </div>

        {/* Input Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleSend()
          }}
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              id="input-ai-chat"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="告訴我怎麼改（例：把明天開會改到週四 10:00、把統計作業移到 Q1）…"
              className="max-h-32 flex-1 resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <Button
              type="submit"
              id="btn-ai-send"
              variant="primary"
              disabled={sending || !input.trim()}
              className="h-10 shrink-0 px-3.5"
              aria-label="送出給 AI 秘書"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
