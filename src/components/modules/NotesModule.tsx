import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn } from '../../lib/utils'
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
} from '../ui/Primitives'

type NoteTag = '想法' | '生活' | '學習' | '待查'

const TAG_OPTIONS: { value: NoteTag; label: string }[] = [
  { value: '想法', label: '想法' },
  { value: '生活', label: '生活' },
  { value: '學習', label: '學習' },
  { value: '待查', label: '待查' },
]

export function NotesModule() {
  const { data, addQuantDevItem, updateQuantDevItem, deleteQuantDevItem } = useLifeOS()

  const [tagFilter, setTagFilter] = useState<string>('全部')
  const [search, setSearch] = useState('')

  const [title, setTitle] = useState('')
  const [tag, setTag] = useState<NoteTag>('想法')
  const [content, setContent] = useState('')

  const [editing, setEditing] = useState<QuantDevItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edTag, setEdTag] = useState<NoteTag>('想法')
  const [edContent, setEdContent] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.quantDev.filter((item) => {
      if (tagFilter !== '全部' && item.area !== tagFilter) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.log_notes.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q)
      )
    })
  }, [data.quantDev, tagFilter, search])

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addQuantDevItem({
      area: tag,
      title: title.trim(),
      status: '構想',
      log_notes: content.trim(),
    })
    setTitle('')
    setContent('')
  }

  return (
    <div>
      <PageHeader title="想法與筆記" />

      <Card className="mb-5">
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <Input
              className="sm:col-span-7"
              placeholder="記下靈感、想法或備忘標題…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <CustomSelect
              className="sm:col-span-3"
              value={tag}
              onChange={(v) => setTag(v as NoteTag)}
              options={TAG_OPTIONS}
            />
            <Button type="submit" variant="primary" className="sm:col-span-2">
              <Plus className="h-4 w-4" /> 新增
            </Button>
          </div>
          <textarea
            rows={2}
            placeholder="詳細內容（選填）…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </form>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {['全部', '想法', '生活', '學習', '待查'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter(t)}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium',
                tagFilter === t
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            className="pl-9 text-xs"
            placeholder="搜尋筆記…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState text="尚無筆記" />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.id} hover className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="accent">{item.area || '想法'}</Badge>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {item.updated_at}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item)
                        setEdTitle(item.title)
                        setEdTag(
                          (['想法', '生活', '學習', '待查'].includes(item.area)
                            ? item.area
                            : '想法') as NoteTag
                        )
                        setEdContent(item.log_notes)
                      }}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                      aria-label="編輯筆記"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuantDevItem(item.id)}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      aria-label="刪除筆記"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                {item.log_notes && (
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.log_notes}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯筆記" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing || !edTitle.trim()) return
            updateQuantDevItem(editing.id, {
              title: edTitle.trim(),
              area: edTag,
              log_notes: edContent.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <CustomSelect
            value={edTag}
            onChange={(v) => setEdTag(v as NoteTag)}
            options={TAG_OPTIONS}
          />
          <textarea
            rows={4}
            value={edContent}
            onChange={(e) => setEdContent(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button type="submit" variant="primary">
              儲存
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
