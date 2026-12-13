import { Check, Copy, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import type { QuantDevItem } from '../../types/lifeos'
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select, SubTabs } from '../ui/Primitives'

type QuantTab = '策略開發' | '個人工具' | '程式碼片段'

export function QuantModule() {
  const { data, addQuantDevItem } = useLifeOS()
  const [tab, setTab] = useState<QuantTab>('策略開發')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<QuantDevItem['status']>('構想')
  const [notes, setNotes] = useState('')
  const [code, setCode] = useState('')

  const items = data.quantDev.filter((q) => q.area === tab)

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addQuantDevItem({
      area: tab,
      title: title.trim(),
      status,
      log_notes: notes.trim(),
      code_snippet: code.trim() || undefined,
    })
    setTitle('')
    setNotes('')
    setCode('')
  }

  const copyCode = async (id: string, snippet: string) => {
    await navigator.clipboard.writeText(snippet)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1800)
  }

  return (
    <div>
      <PageHeader
        title="程式與量化"
        subtitle="交易策略邏輯與回測檢討、個人網頁與工具進度、常用程式碼片段庫"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: '策略開發', label: '策略開發日誌', count: data.quantDev.filter((q) => q.area === '策略開發').length },
          { id: '個人工具', label: '個人網頁與工具', count: data.quantDev.filter((q) => q.area === '個人工具').length },
          { id: '程式碼片段', label: '程式碼片段庫', count: data.quantDev.filter((q) => q.area === '程式碼片段').length },
        ]}
      />

      <Card className="mb-5">
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <Input
              className="sm:col-span-6"
              placeholder={`新增「${tab}」標題…`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Select
              className="sm:col-span-3"
              value={status}
              onChange={(e) => setStatus(e.target.value as QuantDevItem['status'])}
            >
              <option value="構想">構想</option>
              <option value="回測中">回測中</option>
              <option value="運行中">運行中</option>
              <option value="已歸檔">已歸檔</option>
            </Select>
            <Button type="submit" variant="primary" className="sm:col-span-3">
              <Plus className="h-4 w-4" /> 新增紀錄
            </Button>
          </div>
          <Input
            placeholder="邏輯說明、回測 Sharpe / MDD 檢討或工具筆記…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <textarea
            rows={3}
            placeholder="程式碼片段（選填，支援一鍵複製）"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState text="此分區尚無紀錄" />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      item.status === '運行中'
                        ? 'sage'
                        : item.status === '回測中'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {item.status}
                  </Badge>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                </div>
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  更新：{item.updated_at}
                </span>
              </div>

              {item.log_notes && (
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.log_notes}
                </p>
              )}

              {item.code_snippet && (
                <div className="relative mt-3">
                  <button
                    type="button"
                    onClick={() => void copyCode(item.id, item.code_snippet!)}
                    className="absolute top-2 right-2 flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)]"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3 w-3" /> 已複製
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> 複製
                      </>
                    )}
                  </button>
                  <pre className="font-mono-num overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 pr-20 text-xs leading-relaxed text-[var(--text-primary)]">
                    {item.code_snippet}
                  </pre>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
