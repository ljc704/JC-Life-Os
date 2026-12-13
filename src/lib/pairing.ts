import type { ThemeMode, ThemePreset } from '../types/lifeos'

const PENDING_PAIR_KEY = 'jc_life_os_pending_pair_v1'

export interface DevicePairingPayload {
  v: 1
  /** Apps Script Web App URL */
  u: string
  /** SHA-256 hash of site login password (never plaintext) */
  h?: string
  /** True when Apps Script passphrase === site login password */
  same?: boolean
  /** Optional passphrase when user uses a separate passphrase from site login password */
  p?: string
  /** Theme preset & mode to mirror PC look on phone */
  tp?: ThemePreset
  tm?: ThemeMode
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

/**
 * Build a client-side-only pairing URL using URL hash fragment (#pair=...).
 * Hash fragments are never transmitted to GitHub Pages or any HTTP server.
 */
export function buildPairingUrl(payload: DevicePairingPayload): string {
  const encoded = toBase64Url(JSON.stringify(payload))
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#pair=${encoded}`
}

/**
 * Inspect window.location.hash for a #pair= payload on page load.
 * Immediately strips the hash from the address bar so credentials never linger in history.
 */
export function consumePairingFromUrl(): DevicePairingPayload | null {
  try {
    const hash = window.location.hash || ''
    if (!hash.startsWith('#pair=')) return null
    const raw = hash.slice('#pair='.length)
    // Wipe hash from address bar right away
    window.history.replaceState(null, '', window.location.pathname + window.location.search)

    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<DevicePairingPayload>
    if (parsed.v !== 1 || typeof parsed.u !== 'string' || !parsed.u.startsWith('http')) {
      return null
    }
    const payload: DevicePairingPayload = {
      v: 1,
      u: parsed.u.trim(),
      h: typeof parsed.h === 'string' && parsed.h ? parsed.h : undefined,
      same: Boolean(parsed.same),
      p: typeof parsed.p === 'string' && parsed.p ? parsed.p : undefined,
      tp: parsed.tp === 'mono' ? 'mono' : parsed.tp === 'paper' ? 'paper' : undefined,
      tm: parsed.tm === 'dark' ? 'dark' : parsed.tm === 'light' ? 'light' : undefined,
    }
    sessionStorage.setItem(PENDING_PAIR_KEY, JSON.stringify(payload))
    return payload
  } catch {
    return null
  }
}

export function getPendingPairing(): DevicePairingPayload | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PAIR_KEY)
    if (!raw) return null
    return JSON.parse(raw) as DevicePairingPayload
  } catch {
    return null
  }
}

export function clearPendingPairing(): void {
  try {
    sessionStorage.removeItem(PENDING_PAIR_KEY)
  } catch {
    // ignore
  }
}
