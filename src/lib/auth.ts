const AUTH_HASH_KEY = 'jc_life_os_auth_hash_v1'
const SESSION_UNLOCK_KEY = 'jc_life_os_session_unlocked_v1'

export async function sha256Hex(input: string): Promise<string> {
  const salted = `jc-life-os::v1::${input}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Deterministic fallback for non-secure local origins
  let h = 2166136261
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return `fnv_${(h >>> 0).toString(16)}`
}

export function hasConfiguredPassword(): boolean {
  try {
    return Boolean(localStorage.getItem(AUTH_HASH_KEY))
  } catch {
    return false
  }
}

export function isSessionUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1'
  } catch {
    return false
  }
}

export async function setSitePassword(password: string): Promise<void> {
  const hash = await sha256Hex(password)
  localStorage.setItem(AUTH_HASH_KEY, hash)
  sessionStorage.setItem(SESSION_UNLOCK_KEY, '1')
}

export async function verifySitePassword(password: string): Promise<boolean> {
  const saved = localStorage.getItem(AUTH_HASH_KEY)
  if (!saved) return false
  const hash = await sha256Hex(password)
  if (hash === saved) {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, '1')
    return true
  }
  return false
}

export function lockSession(): void {
  try {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY)
  } catch {
    // ignore
  }
}

export function clearSitePassword(): void {
  try {
    localStorage.removeItem(AUTH_HASH_KEY)
    sessionStorage.removeItem(SESSION_UNLOCK_KEY)
  } catch {
    // ignore
  }
}
