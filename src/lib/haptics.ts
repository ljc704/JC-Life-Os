/**
 * Lightweight Android / Samsung One UI tactile haptic feedback via Vibration API.
 * Silently no-ops on unsupported devices or desktop browsers.
 */
export function hapticTap(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12)
    }
  } catch {
    // ignore
  }
}

export function hapticSuccess(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([16, 36, 18])
    }
  } catch {
    // ignore
  }
}

export function hapticAlert(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([40, 60, 40, 60, 60])
    }
  } catch {
    // ignore
  }
}
