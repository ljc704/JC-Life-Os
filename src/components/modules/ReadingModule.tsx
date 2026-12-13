import { Plus, Quote, Search } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn } from '../../lib/utils'
import type { BookStatus } from '../../types/lifeos'
import { Badge, Button, Card, EmptyState, Input, PageHeader, ProgressBar, Select, SubTabs } from '../ui/Primitives'

type ReadingTab = 'books' | 'quotes'

const STATUS_META: Record<BookStatus, { label: string; tone: 'neutral' | 'accent' | 'sage' | 'amber' }> = {
  reading: { label: '在讀', tone: 'accent' },
  want: { label: '想讀', tone: 'neutral' },
  done: { label: '已讀完', tone: 'sage' },
  hold: { label: '擱置', tone: 'amber' },
}

export function ReadingModule() {
  const { data, addBook, updateBookProgress, addQuote } = useLifeOS()
  const [tab, setTab] = useState<ReadingTab>('books')
  const [statusFilter, setStatusFilter] = useState<BookStatus | 'all'>('all')

  // Add book form (純書名與頁數進度條)
  const [bTitle, setBTitle] = useState('')
  const [bStatus, setBStatus] = useState<BookStatus>('reading')
  const [bTotal, setBTotal] = useState('320')

  // Quotes state
  const [qSearch, setQSearch] = useState('')
  const [qText, setQText] = useState('')
  const [qSource, setQSource] = useState('')
  const [qTag, setQTag] = useState('思考')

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
              <Select
                className="sm:col-span-2"
                value={bStatus}
                onChange={(e) => setBStatus(e.target.value as BookStatus)}
              >
                <option value="reading">在讀</option>
                <option value="want">想讀</option>
                <option value="done">已讀完</option>
                <option value="hold">擱置</option>
              </Select>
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
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                )}
              >
                {st === 'all' ? '全部' : STATUS_META[st].label}
              </button>
            ))}
          </div>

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
                    <Select
                      value={book.status}
                      onChange={(e) =>
                        updateBookProgress(book.id, book.current_page, e.target.value as BookStatus)
                      }
                      className="px-2 py-1 text-xs"
                    >
                      <option value="reading">在讀</option>
                      <option value="want">想讀</option>
                      <option value="done">已讀完</option>
                      <option value="hold">擱置</option>
                    </Select>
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
            <EmptyState text="找不到符合條件的佳句" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredQuotes.map((q) => (
                <Card key={q.id} className="flex flex-col justify-between">
                  <div className="flex items-start gap-2.5">
                    <Quote className="mt-1 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <p className="font-serif-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                      「{q.quote}」
                    </p>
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
    </div>
  )
}
