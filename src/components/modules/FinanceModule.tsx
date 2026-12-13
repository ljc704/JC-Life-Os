import { Plus } from 'lucide-react'
import { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLifeOS } from '../../context/LifeOSContext'
import { formatCurrencyTWD } from '../../lib/utils'
import { Badge, Button, Card, Input, PageHeader, Select, SubTabs } from '../ui/Primitives'

type FinanceTab = 'networth' | 'watchlist' | 'dividends'

export function FinanceModule() {
  const { data, addNetWorthRow, addWatchlistItem } = useLifeOS()
  const [tab, setTab] = useState<FinanceTab>('networth')

  // Net worth input
  const [month, setMonth] = useState('2027-01')
  const [cash, setCash] = useState('178000')
  const [twStock, setTwStock] = useState('290000')
  const [usStock, setUsStock] = useState('218000')
  const [nwNotes, setNwNotes] = useState('')

  // Watchlist input
  const [ticker, setTicker] = useState('')
  const [market, setMarket] = useState<'TW' | 'US'>('TW')
  const [name, setName] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  const [thesis, setThesis] = useState('')

  const latest = data.netWorth[data.netWorth.length - 1]
  const prev = data.netWorth[data.netWorth.length - 2]
  const momDelta = latest && prev ? latest.total - prev.total : 0

  const cashPct = latest ? Math.round((latest.cash / Math.max(1, latest.total)) * 100) : 0
  const twPct = latest ? Math.round((latest.tw_stock / Math.max(1, latest.total)) * 100) : 0
  const usPct = latest ? Math.max(0, 100 - cashPct - twPct) : 0

  const totalDividends = data.dividends.reduce((s, d) => s + d.amount_twd, 0)

  const handleAddNetWorth = (e: React.FormEvent) => {
    e.preventDefault()
    const c = Number(cash) || 0
    const tw = Number(twStock) || 0
    const us = Number(usStock) || 0
    addNetWorthRow({
      month,
      cash: c,
      tw_stock: tw,
      us_stock: us,
      total: c + tw + us,
      notes: nwNotes.trim(),
    })
    setNwNotes('')
  }

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticker.trim() || !name.trim()) return
    addWatchlistItem({
      ticker: ticker.trim().toUpperCase(),
      market,
      name: name.trim(),
      target_price: targetPrice.trim() || '持續觀察',
      thesis: thesis.trim(),
    })
    setTicker('')
    setName('')
    setTargetPrice('')
    setThesis('')
  }

  return (
    <div>
      <PageHeader
        title="財務與資產"
        subtitle="個人淨值月度趨勢（現金、台股、美股）、自選股觀察清單與股息紀錄"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'networth', label: '個人淨值趨勢' },
          { id: 'watchlist', label: '持股與觀察清單', count: data.watchlist.length },
          { id: 'dividends', label: '股息紀錄', count: data.dividends.length },
        ]}
      />

      {tab === 'networth' && latest && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">最新總淨值（{latest.month}）</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--accent)]">
                {formatCurrencyTWD(latest.total)}
              </div>
              <div className="font-mono-num mt-1 text-xs text-[var(--sage)]">
                較上月 {momDelta >= 0 ? '+' : ''}
                {formatCurrencyTWD(momDelta)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">現金（{cashPct}%）</div>
              <div className="font-mono-num mt-1 text-xl font-semibold">
                {formatCurrencyTWD(latest.cash)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">台股部位（{twPct}%）</div>
              <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--sage)]">
                {formatCurrencyTWD(latest.tw_stock)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">美股部位（{usPct}%）</div>
              <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--slate)]">
                {formatCurrencyTWD(latest.us_stock)}
              </div>
            </Card>
          </div>

          {/* Allocation Ratio Bar */}
          <Card>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold">資產配置比例</span>
              <span className="font-mono-num text-[var(--text-muted)]">
                現金 {cashPct}% · 台股 {twPct}% · 美股 {usPct}%
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-2)]">
              <div style={{ width: `${cashPct}%`, backgroundColor: 'var(--amber)' }} />
              <div style={{ width: `${twPct}%`, backgroundColor: 'var(--sage)' }} />
              <div style={{ width: `${usPct}%`, backgroundColor: 'var(--slate)' }} />
            </div>
          </Card>

          {/* Stacked Area Chart */}
          <Card>
            <h2 className="mb-4 text-sm font-semibold">月度淨值成長趨勢圖（新台幣）</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.netWorth} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 10000)}萬`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => formatCurrencyTWD(Number(value))}
                  />
                  <Area type="monotone" dataKey="cash" name="現金" stackId="1" stroke="#A37230" fill="#A37230" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="tw_stock" name="台股" stackId="1" stroke="#4A6F5A" fill="#4A6F5A" fillOpacity={0.42} />
                  <Area type="monotone" dataKey="us_stock" name="美股" stackId="1" stroke="#496675" fill="#496675" fillOpacity={0.45} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Add Monthly Snapshot */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold">記錄月份淨值快照</h3>
            <form onSubmit={handleAddNetWorth} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-2" value={month} onChange={(e) => setMonth(e.target.value)} placeholder="YYYY-MM" required />
              <Input className="sm:col-span-2" type="number" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="現金" />
              <Input className="sm:col-span-2" type="number" value={twStock} onChange={(e) => setTwStock(e.target.value)} placeholder="台股" />
              <Input className="sm:col-span-2" type="number" value={usStock} onChange={(e) => setUsStock(e.target.value)} placeholder="美股" />
              <Input className="sm:col-span-2" value={nwNotes} onChange={(e) => setNwNotes(e.target.value)} placeholder="備註" />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 儲存月結
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'watchlist' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddWatch} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Select className="sm:col-span-2" value={market} onChange={(e) => setMarket(e.target.value as 'TW' | 'US')}>
                <option value="TW">台股 TW</option>
                <option value="US">美股 US</option>
              </Select>
              <Input className="sm:col-span-2" placeholder="代號 (2330 / VOO)" value={ticker} onChange={(e) => setTicker(e.target.value)} required />
              <Input className="sm:col-span-3" placeholder="標的名稱" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input className="sm:col-span-2" placeholder="觀察價位／紀律" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} />
              <Input className="sm:col-span-2" placeholder="投資論點筆記" value={thesis} onChange={(e) => setThesis(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {data.watchlist.map((w) => (
              <Card key={w.id}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge tone={w.market === 'TW' ? 'sage' : 'slate'}>{w.market}</Badge>
                    <span className="font-mono-num text-sm font-bold">{w.ticker}</span>
                    <span className="text-sm font-medium">{w.name}</span>
                  </div>
                  <Badge tone="accent">{w.target_price}</Badge>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {w.thesis || '尚未撰寫觀察論點'}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'dividends' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">近年股息入帳紀錄</h2>
            <Badge tone="sage">累計 {formatCurrencyTWD(totalDividends)}</Badge>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.dividends.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">{d.date}</span>
                  <Badge tone={d.market === 'TW' ? 'sage' : 'slate'}>{d.ticker}</Badge>
                  <span className="font-medium">{d.name}</span>
                </div>
                <span className="font-mono-num font-semibold text-[var(--sage)]">
                  +{formatCurrencyTWD(d.amount_twd)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
