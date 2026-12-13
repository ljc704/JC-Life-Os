import type { LifeOSData, SyncConfig } from '../types/lifeos'

export interface SyncResponse {
  ok: boolean
  message: string
  data?: Partial<LifeOSData>
  geminiSyncedCount?: number
  added?: number
  syncedAt?: string
}

export function isRemoteConfigured(config: SyncConfig): boolean {
  return Boolean(config.appsScriptUrl.trim() && config.passphrase.trim())
}

/**
 * Security isolation:
 * Apps Script URL and passphrase are NEVER hardcoded in source code.
 * They are read strictly from browser localStorage via SyncConfig.
 */
export async function fetchFromAppsScript(
  config: SyncConfig,
  action: 'read_all' | 'fetch_rss' | 'ping' | 'send_briefing_now' | 'test_push_notification' = 'read_all'
): Promise<SyncResponse> {
  if (!isRemoteConfigured(config)) {
    return {
      ok: false,
      message: '尚未設定 Apps Script 網址或通關密語。',
    }
  }

  try {
    const url = new URL(config.appsScriptUrl.trim())
    url.searchParams.set('action', action)
    url.searchParams.set('passphrase', config.passphrase.trim())
    // Cache-busting timestamp so browser/CDN always fetches latest Google Sheets state
    url.searchParams.set('_t', String(Date.now()))

    const res = await fetch(url.toString(), { method: 'GET', cache: 'no-store' })
    if (!res.ok) {
      return { ok: false, message: `遠端回應錯誤（HTTP ${res.status}）` }
    }
    return (await res.json()) as SyncResponse
  } catch (err) {
    return {
      ok: false,
      message: `連線失敗：${err instanceof Error ? err.message : '無法觸及 Apps Script 端點'}`,
    }
  }
}

export async function pushSheetsBatchToAppsScript(
  config: SyncConfig,
  sheets: Partial<LifeOSData>
): Promise<SyncResponse> {
  if (!isRemoteConfigured(config)) {
    return { ok: true, message: '本機已儲存' }
  }

  try {
    const res = await fetch(config.appsScriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'upsert_sheets',
        passphrase: config.passphrase.trim(),
        sheets,
      }),
    })
    if (!res.ok) {
      return { ok: false, message: `自動寫入失敗（HTTP ${res.status}）` }
    }
    const json = (await res.json()) as SyncResponse

    // Backward compatibility: if user's deployed Apps Script is still on v1 (only supports singular upsert_sheet),
    // automatically fall back to sequential upsert_sheet writes so auto-sync succeeds immediately.
    if (!json.ok && String(json.message || '').includes('upsert_sheets')) {
      let lastSyncedAt: string | undefined
      const entries = Object.entries(sheets) as [keyof LifeOSData, unknown][]
      for (const [sheetKey, rows] of entries) {
        if (!Array.isArray(rows)) continue
        const singleRes = await fetch(config.appsScriptUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'upsert_sheet',
            passphrase: config.passphrase.trim(),
            sheetKey,
            rows,
          }),
        })
        if (!singleRes.ok) {
          return { ok: false, message: `自動寫入 ${sheetKey} 失敗（HTTP ${singleRes.status}）` }
        }
        const singleJson = (await singleRes.json()) as SyncResponse
        if (!singleJson.ok) return singleJson
        if (singleJson.syncedAt) lastSyncedAt = singleJson.syncedAt
      }
      return {
        ok: true,
        message: `已透過相容模式自動同步 ${entries.length} 張工作表`,
        syncedAt: lastSyncedAt,
      }
    }

    return json
  } catch (err) {
    return {
      ok: false,
      message: `背景同步暫時離線：${err instanceof Error ? err.message : '網路錯誤'}`,
    }
  }
}

export async function pushAllDataToAppsScript(
  config: SyncConfig,
  fullData: LifeOSData
): Promise<SyncResponse> {
  if (!isRemoteConfigured(config)) {
    return { ok: false, message: '請先填入 Apps Script 網址與通關密語。' }
  }

  try {
    const res = await fetch(config.appsScriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'sync_all',
        passphrase: config.passphrase.trim(),
        data: fullData,
      }),
    })
    if (!res.ok) {
      return { ok: false, message: `全量上傳失敗（HTTP ${res.status}）` }
    }
    return (await res.json()) as SyncResponse
  } catch (err) {
    return {
      ok: false,
      message: `全量上傳錯誤：${err instanceof Error ? err.message : '未知錯誤'}`,
    }
  }
}
