import { Pencil, Plus, Quote, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn } from '../../lib/utils'
import type { BookItem, BookStatus, QuoteItem } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  SubTabs,
} from '../ui/Primitives'

type ReadingTab = 'books' | 'quotes'

const STATUS_META: Record<BookStatus, { label: string; tone: 'neutral' | 'accent' | 'sage' | 'amber' }> = {
  reading: { label: '在讀', tone: 'accent' },
  want: { label: '想讀', tone: 'neutral' },
  done: { label: '已讀完', tone: 'sage' },
  hold: { label: '擱置', tone: 'amber' },
}

const BOOK_STATUS_OPTIONS = [
  { value: 'reading', label: '在讀' },
  { value: 'want', label: '想讀' },
  { value: 'done', label: '已讀完' },
  { value: 'hold', label: '擱置' },
]

export function ReadingModule() {
  const {
    data,
    addBook,
    updateBook,
    updateBookProgress,
    deleteBook,
    addQuote,
    updateQuote,
    deleteQuote,
  } = useLifeOS()

  const [tab, setTab] = useState<ReadingTab>('books')
  const [statusFilter, setStatusFilter] = useState<BookStatus | 'all'>('all')

  const [bTitle, setBTitle] = useState('')
  const [bStatus, setBStatus] = useState<BookStatus>('reading')
  const [bTotal, setBTotal] = useState('300')

  const [editBook, setEditBook] = useState<BookItem | null>(null)
  const [ebTitle, setEbTitle] = useState('')
  const [ebStatus, setEbStatus] = useState<BookStatus>('reading')
  const [ebCurrent, setEbCurrent] = useState('0')
  const [ebTotal, setEbTotal] = useState('300')

  const [qSearch, setQSearch] = useState('')
  const [qText, setQText] = useState('')
  const [qSource, setQSource] = useState('')
  const [qTag, setQTag] = useState('')

  const [editQuote, setEditQuote] = useState<QuoteItem | null>(null)
  const [eqText, setEqText] = useState('')
  const [eqSource, setEqSource] = useState('')
  const [eqTag, setEqTag] = useState('')

  const filteredBooks =
    statusFilter === 'all' ? data.books : data.books.filter((b) => b.status === statusFilter)

  const filteredQuotes = data.quotes.filter(
    (q) =>
      !qSearch.trim() ||
      q.quote.includes(qSearch) ||
      q.source.includes(qSearch) ||
      q.tag.includes(qSearch)
  )

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault()
    if (!bTitle.trim()) return
    addBook({
      title: bTitle.trim(),
      status: bStatus,
      current_page: bStatus === 'done' ? Number(bTotal) || 300 : 0,
      total_pages: Math.max(1, Number(bTotal) || 300),
    })
    setBTitle('')
  }

  const handleAddQuote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!qText.trim()) return
    addQuote({
      quote: qText.trim(),
      source: qSource.trim() || '個人筆記',
      tag: qTag.trim() || '摘錄',
    })
    setQText('')
    setQSource('')
    setQTag('')
  }

  return (
    <div>
      <PageHeader
        title="閱讀與書摘"
        subtitle="純書名與頁數進度條追蹤，以及連動首頁輪播的佳句收藏庫"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'books', label: '書單進度追蹤', count: data.books.length },
          { id: 'quotes', label: '佳句收藏庫', count: data.quotes.length },
        ]}
      />

      {tab === 'books' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddBook} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-6"
                placeholder="輸入書名…"
                value={bTitle}
                onChange={(e) => setBTitle(e.target.value)}
                required
              />
              <CustomSelect
                className="sm:col-span-2"
                value={bStatus}
                onChange={(v) => setBStatus(v as BookStatus)}
                options={BOOK_STATUS_OPTIONS}
              />
              <Input
                type="number"
                className="sm:col-span-2"
                placeholder="總頁數"
                min={1}
                value={bTotal}
                onChange={(e) => setBTotal(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入書單
              </Button>
            </form>
          </Card>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'reading', 'want', 'done', 'hold'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium',
                  statusFilter === st
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                )}
              >
                {st === 'all' ? '全部' : STATUS_META[st].label}
              </button>
            ))}
          </div>

          {filteredBooks.length === 0 ? (
            <EmptyState text="尚無書籍紀錄" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredBooks.map((book) => {
                const pct = Math.round((book.current_page / Math.max(1, book.total_pages)) * 100)
                const meta = STATUS_META[book.status]
                return (
                  <Card key={book.id}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {book.title}
                      </h3>
                      <div className="flex shrink-0 items-center gap-1">
                        <CustomSelect
                          className="w-24"
                          size="sm"
                          value={book.status}
                          onChange={(v) =>
                            updateBookProgress(book.id, book.current_page, v as BookStatus)
                          }
                          options={BOOK_STATUS_OPTIONS}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setEditBook(book)
                            setEbTitle(book.title)
                            setEbStatus(book.status)
                            setEbCurrent(String(book.current_page))
                            setEbTotal(String(book.total_pages))
                          }}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          aria-label="編輯書籍"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBook(book.id)}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除書籍"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="font-mono-num flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>
                          目前頁數 {book.current_page} / {book.total_pages} 頁
                        </span>
                        <Badge tone={meta.tone}>{pct}%</Badge>
                      </div>
                      <ProgressBar value={pct} tone={book.status === 'done' ? 'sage' : 'accent'} />
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        更新：{book.updated_at}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => updateBookProgress(book.id, book.current_page + 10)}
                        >
                          +10 頁
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => updateBookProgress(book.id, book.current_page + 25)}
                        >
                          +25 頁
                        </Button>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'quotes' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddQuote} className="space-y-2.5">
              <Input
                placeholder="輸入想收藏的佳句全文…"
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                required
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <Input
                  className="sm:col-span-6"
                  placeholder="出處（書名或作者）"
                  value={qSource}
                  onChange={(e) => setQSource(e.target.value)}
                />
                <Input
                  className="sm:col-span-4"
                  placeholder="分類標籤（如：習慣、投資）"
                  value={qTag}
                  onChange={(e) => setQTag(e.target.value)}
                />
                <Button type="submit" variant="primary" className="sm:col-span-2">
                  <Plus className="h-4 w-4" /> 收藏
                </Button>
              </div>
            </form>
          </Card>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              className="pl-10"
              placeholder="搜尋佳句內容、出處或標籤…"
              value={qSearch}
              onChange={(e) => setQSearch(e.target.value)}
            />
          </div>

          {filteredQuotes.length === 0 ? (
            <EmptyState text="尚未收藏佳句或查無符合項目" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredQuotes.map((q) => (
                <Card key={q.id} className="flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <Quote className="mt-1 h-4 w-4 shrink-0 text-[var(--accent)]" />
                      <p className="font-serif-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                        「{q.quote}」
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditQuote(q)
                          setEqText(q.quote)
                          setEqSource(q.source)
                          setEqTag(q.tag)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="編輯佳句"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuote(q.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除佳句"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                    <span>— {q.source}</span>
                    <Badge tone="neutral">{q.tag}</Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Book Modal */}
      <Modal open={Boolean(editBook)} title="編輯書籍與頁數" onClose={() => setEditBook(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editBook) return
            const total = Math.max(1, Number(ebTotal) || 1)
            const cur = Math.max(0, Math.min(total, Number(ebCurrent) || 0))
            updateBook(editBook.id, {
              title: ebTitle.trim(),
              status: ebStatus,
              current_page: cur,
              total_pages: total,
            })
            setEditBook(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="書名" value={ebTitle} onChange={(e) => setEbTitle(e.target.value)} required />
          <CustomSelect
            value={ebStatus}
            onChange={(v) => setEbStatus(v as BookStatus)}
            options={BOOK_STATUS_OPTIONS}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">目前頁數</label>
              <Input type="number" min={0} value={ebCurrent} onChange={(e) => setEbCurrent(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">總頁數</label>
              <Input type="number" min={1} value={ebTotal} onChange={(e) => setEbTotal(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditBook(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Quote Modal */}
      <Modal open={Boolean(editQuote)} title="編輯佳句" onClose={() => setEditQuote(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editQuote) return
            updateQuote(editQuote.id, {
              quote: eqText.trim(),
              source: eqSource.trim(),
              tag: eqTag.trim(),
            })
            setEditQuote(null)
          }}
          className="space-y-3"
        >
          <Input value={eqText} onChange={(e) => setEqText(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="出處" value={eqSource} onChange={(e) => setEqSource(e.target.value)} />
            <Input placeholder="標籤" value={eqTag} onChange={(e) => setEqTag(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditQuote(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
