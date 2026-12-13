import { ExternalLink, Loader2, Pencil, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { isRemoteConfigured, sendAiChatToAppsScript } from '../../lib/api'
import { cn, getTodayISO, getTodayWeekday, getWeekdayName } from '../../lib/utils'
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
type NewsCategory = '全部' | '台股' | '美股' | '科技AI' | '總經央行' | '債市匯率' | '其他'

const CATEGORIES: NewsCategory[] = ['全部', '台股', '美股', '科技AI', '總經央行', '債市匯率', '其他']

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

function classifyNewsCategory(
  item: { title?: string; summary?: string; source?: string },
  lang: 'ZH' | 'EN'
): Exclude<NewsCategory, '全部'> {
  const text = `${item.title || ''} ${item.summary || ''} ${item.source || ''}`
  const lower = text.toLowerCase()

  if (
    /\b(ai|nvidia|nvda|tsmc|amd|apple|aapl|msft|google|meta|openai|semiconductor|chip)\b/i.test(lower) ||
    /(台積電|輝達|晶片|半導體|人工智慧|AI|伺服器|科技股|矽光子|算力)/.test(text)
  ) {
    return '科技AI'
  }
  if (
    /\b(fed|fomc|cpi|pce|gdp|inflation|powell|rate cut|tariff|central bank|jobs report|payroll)\b/i.test(lower) ||
    /(聯準會|央行|升息|降息|通膨|利率|關稅|GDP|CPI|總經|經濟成長|景氣)/.test(text)
  ) {
    return '總經央行'
  }
  if (
    /\b(treasury|bond|yield|dollar|forex|fx|yen|oil|gold|crypto|bitcoin|btc)\b/i.test(lower) ||
    /(美債|公債|殖利率|台幣|美元|匯率|日圓|黃金|原油|比特幣)/.test(text)
  ) {
    return '債市匯率'
  }
  if (
    /(台股|加權|上市|上櫃|外資|投信|除權息|ETF|0050|聯發科|鴻海|經濟日報|Yahoo)/.test(text) ||
    lang === 'ZH'
  ) {
    return '台股'
  }
  if (
    /\b(s&p|nasdaq|dow|wall street|nyse|earnings|stock|cnbc|marketwatch)\b/i.test(lower) ||
    lang === 'EN'
  ) {
    return '美股'
  }
  return '其他'
}

export function NewsModule() {
  const {
    data,
    syncConfig,
    isSyncing,
    refreshRssNews,
    deleteFinanceNews,
    addVocab,
    updateVocab,
    deleteVocab,
    setActiveModule,
    showToast,
  } = useLifeOS()

  const [tab, setTab] = useState<NewsTab>('feed')
  const [langFilter, setLangFilter] = useState<'ALL' | 'ZH' | 'EN'>('ALL')
  const [catFilter, setCatFilter] = useState<NewsCategory>('全部')

  // AI Summary state
  const [aiSummary, setAiSummary] = useState<string>('')
  const [aiLoading, setAiLoading] = useState(false)

  const [vWord, setVWord] = useState('')
  const [vMeaning, setVMeaning] = useState('')
  const [vContext, setVContext] = useState('')
  const [vSearch, setVSearch] = useState('')

  const [editVocab, setEditVocab] = useState<VocabItem | null>(null)
  const [evWord, setEvWord] = useState('')
  const [evMeaning, setEvMeaning] = useState('')
  const [evContext, setEvContext] = useState('')

  const normalizedNews = useMemo(
    () =>
      data.financeNews.map((n) => {
        const detectedLang = detectNewsLang(n)
        const category = classifyNewsCategory(n, detectedLang)
        return { ...n, detectedLang, category }
      }),
    [data.financeNews]
  )

  const zhCount = normalizedNews.filter((n) => n.detectedLang === 'ZH').length
  const enCount = normalizedNews.filter((n) => n.detectedLang === 'EN').length

  const catCounts = useMemo(() => {
    const map: Record<string, number> = { 全部: normalizedNews.length }
    normalizedNews.forEach((n) => {
      map[n.category] = (map[n.category] || 0) + 1
    })
    return map
  }, [normalizedNews])

  const filteredNews = useMemo(
    () =>
      normalizedNews.filter((n) => {
        if (langFilter !== 'ALL' && n.detectedLang !== langFilter) return false
        if (catFilter !== '全部' && n.category !== catFilter) return false
        return true
      }),
    [normalizedNews, langFilter, catFilter]
  )

  // Instant digest grouped by category (always available before clicking AI)
  const quickDigest = useMemo(() => {
    const groups: { category: string; headlines: string[] }[] = []
    ;(['台股', '美股', '科技AI', '總經央行', '債市匯率'] as const).forEach((cat) => {
      const items = normalizedNews.filter((n) => n.category === cat).slice(0, 2)
      if (items.length > 0) {
        groups.push({ category: cat, headlines: items.map((i) => i.title) })
      }
    })
    return groups
  }, [normalizedNews])

  const handleGenerateAiSummary = async () => {
    if (!isRemoteConfigured(syncConfig)) {
      showToast('請先至「系統」設定 Apps Script 與 GEMINI_API_KEY', 'warn')
      return
    }
    if (normalizedNews.length === 0) {
      showToast('目前沒有新聞可摘要', 'warn')
      return
    }
    setAiLoading(true)
    const topItems = normalizedNews.slice(0, 20).map((n) => `[${n.category}/${n.detectedLang}] ${n.title}`)
    const res = await sendAiChatToAppsScript(syncConfig, {
      message:
        '請用繁體中文把以下最新財經頭條濃縮成 4～5 點「今日財經重點摘要」（分台股、美股、科技AI、總經），每點一行簡潔扼要，不要回傳任何 actions：\n' +
        topItems.join('\n'),
      history: [],
      contextSnapshot: {},
      today: getTodayISO(),
      weekday: getWeekdayName(getTodayWeekday()),
    })
    setAiLoading(false)
    if (res.ok && res.reply) {
      setAiSummary(res.reply)
    } else {
      showToast(res.message || 'AI 摘要生成失敗', 'warn')
    }
  }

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
          {/* Top Summary Card FIRST */}
          {normalizedNews.length > 0 && (
            <Card className="border-[var(--accent)]/25 bg-[var(--accent-soft)]/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  今日重點摘要
                </h2>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => void handleGenerateAiSummary()}
                  disabled={aiLoading}
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{aiLoading ? '整理中…' : 'AI 統整摘要'}</span>
                </Button>
              </div>

              {aiSummary ? (
                <div className="mt-2.5 whitespace-pre-wrap rounded-xl bg-[var(--bg-surface)]/90 p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  {aiSummary}
                </div>
              ) : (
                <div className="mt-2.5 space-y-1.5 text-xs">
                  {quickDigest.map((g) => (
                    <div key={g.category} className="flex flex-wrap items-baseline gap-1.5">
                      <Badge tone="accent">{g.category}</Badge>
                      <span className="text-[var(--text-primary)]">{g.headlines.join(' ／ ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Language + Fine-Grained Category Filters */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'ZH', 'EN'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangFilter(l)}
                  className={cn(
                    'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium',
                    langFilter === l
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  )}
                >
                  {l === 'ALL' ? `全部 (${normalizedNews.length})` : l === 'ZH' ? `中文 (${zhCount})` : `英文 (${enCount})`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const count = catCounts[cat] || 0
                if (cat !== '全部' && count === 0) return null
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                      catFilter === cat
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {cat} {count > 0 ? `(${count})` : ''}
                  </button>
                )
              })}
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={item.detectedLang === 'ZH' ? 'accent' : 'slate'}>
                            {item.detectedLang}
                          </Badge>
                          <Badge tone="amber">{item.category}</Badge>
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
                          + 存生字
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
            <h3 className="mb-3 text-sm font-semibold">新增英文財經生字</h3>
            <form onSubmit={handleAddVocab} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-3"
                placeholder="單字／術語"
                value={vWord}
                onChange={(e) => setVWord(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-3"
                placeholder="中文意思"
                value={vMeaning}
                onChange={(e) => setVMeaning(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-4"
                placeholder="例句或新聞出處（選填）"
                value={vContext}
                onChange={(e) => setVContext(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 收藏
              </Button>
            </form>
          </Card>

          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              className="pl-9 text-xs"
              placeholder="搜尋生字…"
              value={vSearch}
              onChange={(e) => setVSearch(e.target.value)}
            />
          </div>

          {filteredVocab.length === 0 ? (
            <EmptyState text="尚無生字" />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredVocab.map((v) => (
                <Card key={v.id} hover>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">{v.word}</div>
                      <div className="mt-0.5 text-xs font-medium text-[var(--accent)]">{v.meaning}</div>
                    </div>
                    <div className="flex gap-0.5">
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
                  {v.context && (
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">{v.context}</p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(editVocab)} title="編輯生字" onClose={() => setEditVocab(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editVocab || !evWord.trim()) return
            updateVocab(editVocab.id, {
              word: evWord.trim(),
              meaning: evMeaning.trim(),
              context: evContext.trim(),
            })
            setEditVocab(null)
          }}
          className="space-y-3"
        >
          <Input value={evWord} onChange={(e) => setEvWord(e.target.value)} required />
          <Input value={evMeaning} onChange={(e) => setEvMeaning(e.target.value)} required />
          <Input value={evContext} onChange={(e) => setEvContext(e.target.value)} placeholder="出處或例句" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditVocab(null)}>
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
