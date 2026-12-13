import { ExternalLink, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn } from '../../lib/utils'
import type { VocabItem } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type NewsTab = 'feed' | 'vocab'

function getSafeExternalUrl(raw: string): string | null {
  const cleaned = String(raw || '').trim()
  if (/^https?:\/\/.+/i.test(cleaned)) return cleaned
  return null
}

function detectNewsLang(item: { lang?: string; title?: string; summary?: string }): 'ZH' | 'EN' {
  const text = `${item.title || ''} ${item.summary || ''}`
  if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(text)) return 'ZH'
  if (/[A-Za-z]{3,}/.test(item.title || '')) return 'EN'
  return String(item.lang || '').trim().toUpperCase() === 'ZH' ? 'ZH' : 'EN'
}

export function NewsModule() {
  const {
    data,
    isSyncing,
    refreshRssNews,
    deleteFinanceNews,
    addVocab,
    updateVocab,
    deleteVocab,
    setActiveModule,
  } = useLifeOS()

  const [tab, setTab] = useState<NewsTab>('feed')
  const [langFilter, setLangFilter] = useState<'ALL' | 'ZH' | 'EN'>('ALL')

  const [vWord, setVWord] = useState('')
  const [vMeaning, setVMeaning] = useState('')
  const [vContext, setVContext] = useState('')
  const [vSearch, setVSearch] = useState('')

  const [editVocab, setEditVocab] = useState<VocabItem | null>(null)
  const [evWord, setEvWord] = useState('')
  const [evMeaning, setEvMeaning] = useState('')
  const [evContext, setEvContext] = useState('')

  const normalizedNews = data.financeNews.map((n) => ({
    ...n,
    detectedLang: detectNewsLang(n),
  }))
  const zhCount = normalizedNews.filter((n) => n.detectedLang === 'ZH').length
  const enCount = normalizedNews.filter((n) => n.detectedLang === 'EN').length

  const filteredNews =
    langFilter === 'ALL'
      ? normalizedNews
      : normalizedNews.filter((n) => n.detectedLang === langFilter)

  const filteredVocab = data.vocab.filter(
    (v) =>
      !vSearch.trim() ||
      v.word.toLowerCase().includes(vSearch.toLowerCase()) ||
      v.meaning.includes(vSearch)
  )

  const handleAddVocab = (e: React.FormEvent) => {
    e.preventDefault()
    if (!vWord.trim() || !vMeaning.trim()) return
    addVocab({
      word: vWord.trim(),
      meaning: vMeaning.trim(),
      context: vContext.trim(),
    })
    setVWord('')
    setVMeaning('')
    setVContext('')
  }

  return (
    <div>
      <PageHeader
        title="財經新聞"
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setActiveModule('system')}>
              RSS 來源
            </Button>
            <Button size="sm" variant="primary" onClick={() => void refreshRssNews()} disabled={isSyncing}>
              <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} /> 更新 RSS
            </Button>
          </div>
        }
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'feed', label: '財經快訊', count: data.financeNews.length },
          { id: 'vocab', label: '英文生字本', count: data.vocab.length },
        ]}
      />

      {tab === 'feed' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'ZH', 'EN'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangFilter(l)}
                  className={cn(
                    'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium',
                    langFilter === l
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  )}
                >
                  {l === 'ALL'
                    ? `全部 (${normalizedNews.length})`
                    : l === 'ZH'
                      ? `中文 (${zhCount})`
                      : `英文 (${enCount})`}
                </button>
              ))}
            </div>
          </div>

          {filteredNews.length === 0 ? (
            <EmptyState text="尚無新聞，點右上角「更新 RSS」抓取" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredNews.map((item) => {
                const safeUrl = getSafeExternalUrl(item.url)
                return (
                  <Card key={item.id} hover className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Badge tone={item.detectedLang === 'ZH' ? 'accent' : 'slate'}>
                            {item.detectedLang}
                          </Badge>
                          <Badge tone="neutral">{item.source}</Badge>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {item.published_at}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteFinanceNews(item.id)}
                            className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                            aria-label="移除快訊"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <h3 className="mt-2.5 text-sm font-semibold leading-snug text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      {item.summary && (
                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          閱讀原文 <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">無有效連結</span>
                      )}
                      {item.detectedLang === 'EN' && (
                        <button
                          type="button"
                          onClick={() => {
                            setVContext(item.title)
                            setTab('vocab')
                          }}
                          className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
                        >
                          + 隨手存生字
                        </button>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'vocab' && (
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 text-sm font-semibold">隨手記錄財經英文術語</h3>
            <form onSubmit={handleAddVocab} className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  placeholder="英文術語（例：Basis Points / CapEx）"
                  value={vWord}
                  onChange={(e) => setVWord(e.target.value)}
                  required
                />
                <Input
                  placeholder="中文解釋與重點"
                  value={vMeaning}
                  onChange={(e) => setVMeaning(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="例句或新聞語境（選填）"
                  value={vContext}
                  onChange={(e) => setVContext(e.target.value)}
                />
                <Button type="submit" variant="primary" className="shrink-0">
                  <Plus className="h-4 w-4" /> 儲存
                </Button>
              </div>
            </form>
          </Card>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              className="pl-10"
              placeholder="搜尋術語或中文釋義…"
              value={vSearch}
              onChange={(e) => setVSearch(e.target.value)}
            />
          </div>

          {filteredVocab.length === 0 ? (
            <EmptyState text="尚無生字" />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredVocab.map((v) => (
                <Card key={v.id}>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                      {v.word}
                    </h4>
                    <div className="flex items-center gap-1">
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        {v.created_at}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditVocab(v)
                          setEvWord(v.word)
                          setEvMeaning(v.meaning)
                          setEvContext(v.context)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="編輯生字"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteVocab(v.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除生字"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--text-primary)]">{v.meaning}</p>
                  {v.context && (
                    <p className="mt-2 rounded-lg bg-[var(--bg-canvas)] px-2.5 py-2 text-xs italic text-[var(--text-secondary)]">
                      "{v.context}"
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(editVocab)} title="編輯財經英文生字" onClose={() => setEditVocab(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editVocab) return
            updateVocab(editVocab.id, {
              word: evWord.trim(),
              meaning: evMeaning.trim(),
              context: evContext.trim(),
            })
            setEditVocab(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="英文術語" value={evWord} onChange={(e) => setEvWord(e.target.value)} required />
          <Input placeholder="中文釋義" value={evMeaning} onChange={(e) => setEvMeaning(e.target.value)} required />
          <Input placeholder="例句語境" value={evContext} onChange={(e) => setEvContext(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditVocab(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
