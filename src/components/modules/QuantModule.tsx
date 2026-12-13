import { Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import type { QuantDevItem } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type QuantTab = '策略開發' | '個人工具' | '程式碼片段'

const STATUS_OPTIONS = [
  { value: '構想', label: '構想' },
  { value: '回測中', label: '回測中' },
  { value: '運行中', label: '運行中' },
  { value: '已歸檔', label: '已歸檔' },
]

export function QuantModule() {
  const { data, addQuantDevItem, updateQuantDevItem, deleteQuantDevItem } = useLifeOS()
  const [tab, setTab] = useState<QuantTab>('策略開發')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<QuantDevItem['status']>('構想')
  const [notes, setNotes] = useState('')
  const [code, setCode] = useState('')

  const [editing, setEditing] = useState<QuantDevItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edStatus, setEdStatus] = useState<QuantDevItem['status']>('構想')
  const [edNotes, setEdNotes] = useState('')
  const [edCode, setEdCode] = useState('')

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
            <CustomSelect
              className="sm:col-span-3"
              value={status}
              onChange={(v) => setStatus(v as QuantDevItem['status'])}
              options={STATUS_OPTIONS}
            />
            <Button type="submit" variant="primary" className="sm:col-span-3">
              <Plus className="h-4 w-4" /> 新增紀錄
            </Button>
          </div>
          <Input
            placeholder="邏輯說明、回測檢討或工具筆記…"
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
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    更新：{item.updated_at}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item)
                      setEdTitle(item.title)
                      setEdStatus(item.status)
                      setEdNotes(item.log_notes)
                      setEdCode(item.code_snippet || '')
                    }}
                    className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                    aria-label="編輯紀錄"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuantDevItem(item.id)}
                    className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                    aria-label="刪除紀錄"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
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

      <Modal open={Boolean(editing)} title="編輯開發紀錄" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing) return
            updateQuantDevItem(editing.id, {
              title: edTitle.trim(),
              status: edStatus,
              log_notes: edNotes.trim(),
              code_snippet: edCode.trim() || undefined,
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <CustomSelect
            value={edStatus}
            onChange={(v) => setEdStatus(v as QuantDevItem['status'])}
            options={STATUS_OPTIONS}
          />
          <Input placeholder="說明筆記" value={edNotes} onChange={(e) => setEdNotes(e.target.value)} />
          <textarea
            rows={4}
            placeholder="程式碼片段"
            value={edCode}
            onChange={(e) => setEdCode(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
