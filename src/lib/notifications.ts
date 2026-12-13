import { hapticAlert } from './haptics'

export type NotifPermissionState = NotificationPermission | 'unsupported'

export function getNotificationPermission(): NotifPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotifPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  if (Notification.permission === 'granted') return 'granted'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/**
 * Play a soft warm chime via Web Audio API for Pomodoro completion / reminders.
 */
export function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.14)
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14)
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.14 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.65)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.7)
    })
    window.setTimeout(() => void ctx.close(), 1500)
  } catch {
    // ignore autoplay restriction
  }
}

/**
 * Dispatch a native Android Chrome / Desktop notification.
 * Prefers ServiceWorkerRegistration.showNotification() which is required on Android Chrome PWA.
 */
export async function sendLocalNotification(
  title: string,
  body: string,
  tag = 'jc-life-os'
): Promise<boolean> {
  hapticAlert()
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission !== 'granted') return false

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: './icon.svg',
          badge: './icon.svg',
          tag,
        })
        return true
      }
    }
    new Notification(title, { body, icon: './icon.svg', tag })
    return true
  } catch {
    return false
  }
}
