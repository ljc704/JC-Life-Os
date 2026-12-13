import {
  CloudRain,
  Coffee,
  Disc3,
  Pause,
  Play,
  PlayCircle,
  Radio,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react'
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { hapticTap } from '../../lib/haptics'
import { playGentleChime, sendLocalNotification } from '../../lib/notifications'
import { cn } from '../../lib/utils'

type SourceMode = 'synth' | 'youtube'
type LoFiVibe = 'midnight' | 'rain_jazz' | 'cafe_beat'

const STORAGE_YT_KEY = 'jc_life_os_lofi_yt_v1'

const VIBE_OPTIONS: { id: LoFiVibe; label: string; bpm: number; icon: typeof Disc3 }[] = [
  { id: 'midnight', label: '深夜書房', bpm: 74, icon: Disc3 },
  { id: 'rain_jazz', label: '雨夜爵士', bpm: 68, icon: CloudRain },
  { id: 'cafe_beat', label: '午後咖啡', bpm: 82, icon: Coffee },
]

const YT_PRESETS = [
  { label: 'Lofi Girl', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' },
  { label: 'Chill Beats', url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY' },
]

interface ChordBar {
  bass: number
  chord: number[]
  melodyPool: number[]
}

// 8-bar A/B jazz progressions (bars 0-3 = A section, bars 4-7 = B variation)
const PROGRESSIONS: Record<LoFiVibe, ChordBar[]> = {
  midnight: [
    // Section A
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63, 392.0], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Fmaj9
    { bass: 82.41, chord: [164.81, 196.0, 246.94, 293.66, 392.0], melodyPool: [493.88, 587.33, 659.25, 783.99] }, // Em7
    { bass: 73.42, chord: [146.83, 220.0, 261.63, 329.63, 349.23], melodyPool: [523.25, 587.33, 659.25, 698.46] }, // Dm9
    { bass: 65.41, chord: [130.81, 196.0, 246.94, 293.66, 329.63], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Cmaj9
    // Section B (warmer turnaround variation)
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63, 440.0], melodyPool: [587.33, 659.25, 783.99, 880.0] }, // Fmaj7(13)
    { bass: 92.5, chord: [185.0, 220.0, 261.63, 329.63, 392.0], melodyPool: [523.25, 659.25, 783.99] }, // F#m7b5
    { bass: 73.42, chord: [146.83, 174.61, 220.0, 261.63, 329.63], melodyPool: [440.0, 523.25, 587.33, 659.25] }, // Dm9
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 329.63, 349.23], melodyPool: [493.88, 587.33, 659.25, 783.99] }, // G13
  ],
  rain_jazz: [
    // Section A
    { bass: 65.41, chord: [130.81, 164.81, 196.0, 246.94, 293.66], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Cmaj9
    { bass: 55.0, chord: [110.0, 164.81, 196.0, 246.94, 261.63], melodyPool: [493.88, 523.25, 659.25, 783.99] }, // Am9
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63, 392.0], melodyPool: [523.25, 587.33, 659.25, 880.0] }, // Fmaj9
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 349.23, 440.0], melodyPool: [587.33, 659.25, 783.99] }, // G9sus
    // Section B
    { bass: 82.41, chord: [164.81, 196.0, 246.94, 293.66, 329.63], melodyPool: [493.88, 587.33, 659.25, 783.99] }, // Em7
    { bass: 55.0, chord: [110.0, 174.61, 196.0, 246.94, 293.66], melodyPool: [440.0, 523.25, 587.33, 659.25] }, // A7sus/alt
    { bass: 73.42, chord: [146.83, 174.61, 220.0, 261.63, 329.63], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Dm9
    { bass: 98.0, chord: [196.0, 220.0, 261.63, 293.66, 329.63], melodyPool: [523.25, 587.33, 659.25] }, // G13sus4
  ],
  cafe_beat: [
    // Section A
    { bass: 73.42, chord: [146.83, 174.61, 220.0, 261.63, 329.63], melodyPool: [523.25, 587.33, 659.25, 880.0] }, // Dm9
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 329.63, 349.23], melodyPool: [587.33, 659.25, 783.99] }, // G13
    { bass: 65.41, chord: [130.81, 164.81, 196.0, 246.94, 293.66], melodyPool: [523.25, 659.25, 783.99, 987.77] }, // Cmaj9
    { bass: 55.0, chord: [110.0, 164.81, 196.0, 261.63, 329.63], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Am7
    // Section B
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63, 392.0], melodyPool: [523.25, 659.25, 783.99, 880.0] }, // Fmaj9
    { bass: 82.41, chord: [164.81, 207.65, 246.94, 293.66, 392.0], melodyPool: [493.88, 587.33, 659.25] }, // E7#9
    { bass: 55.0, chord: [110.0, 164.81, 196.0, 246.94, 261.63], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Am9
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 349.23, 392.0], melodyPool: [587.33, 659.25, 783.99] }, // G7
  ],
}

function parseYouTubeEmbedUrl(raw: string): string | null {
  const input = raw.trim()
  if (!input) return null

  // Raw 11-char video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return `https://www.youtube.com/embed/${input}?autoplay=1&loop=1&playlist=${input}&enablejsapi=1`
  }

  try {
    const url = new URL(input)
    const listId = url.searchParams.get('list')
    const vidFromQuery = url.searchParams.get('v')

    if (vidFromQuery) {
      const base = `https://www.youtube.com/embed/${vidFromQuery}?autoplay=1&enablejsapi=1`
      return listId ? `${base}&list=${listId}` : `${base}&loop=1&playlist=${vidFromQuery}`
    }

    if (listId && url.pathname.includes('playlist')) {
      return `https://www.youtube.com/embed/videoseries?list=${listId}&autoplay=1&enablejsapi=1`
    }

    // youtu.be/<id> or youtube.com/live/<id> or youtube.com/embed/<id>
    const match = url.pathname.match(/\/(?:live\/|embed\/)?([a-zA-Z0-9_-]{11})/)
    if (match && match[1]) {
      const id = match[1]
      return `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&enablejsapi=1`
    }
  } catch {
    return null
  }
  return null
}

interface LoFiContextValue {
  sourceMode: SourceMode
  setSourceMode: (m: SourceMode) => void
  isPlaying: boolean
  togglePlay: () => void
  vibe: LoFiVibe
  setVibe: (v: LoFiVibe) => void
  volume: number
  setVolume: (v: number) => void
  muted: boolean
  setMuted: (m: boolean) => void
  timerSec: number | null
  togglePomodoro: () => void
  ytUrl: string
  setYtUrl: (u: string) => void
  ytEmbedUrl: string | null
}

const LoFiContext = createContext<LoFiContextValue | null>(null)

/**
 * Persistent Dual-Mode Lo-Fi Focus Radio:
 * 1) Offline Web Audio API Jazz Synth (8-bar A/B variations, Sub Bass, Rhodes plucks, vinyl/rain, drums)
 * 2) Persistent YouTube Lo-Fi stream iframe mounted at root so switching modules never interrupts playback
 */
export function LoFiProvider({ children }: { children: React.ReactNode }) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('synth')
  const [isPlaying, setIsPlaying] = useState(false)
  const [vibe, setVibe] = useState<LoFiVibe>('midnight')
  const [volume, setVolume] = useState(0.35)
  const [muted, setMuted] = useState(false)
  const [timerSec, setTimerSec] = useState<number | null>(null)
  const [ytUrl, setYtUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_YT_KEY) || YT_PRESETS[0].url
    } catch {
      return YT_PRESETS[0].url
    }
  })

  const setYtUrl = (u: string) => {
    setYtUrlState(u)
    try {
      localStorage.setItem(STORAGE_YT_KEY, u)
    } catch {
      // ignore
    }
  }

  const ytEmbedUrl = parseYouTubeEmbedUrl(ytUrl)

  const ctxRef = useRef<AudioContext | null>(null)
  const masterGainRef = useRef<GainNode | null>(null)
  const textureSourceRef = useRef<AudioBufferSourceNode | null>(null)
  const stepTimerRef = useRef<number | null>(null)
  const stepCountRef = useRef(0)

  const stopEngine = () => {
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current)
      stepTimerRef.current = null
    }
    try {
      textureSourceRef.current?.stop()
      textureSourceRef.current?.disconnect()
    } catch {
      // ignore
    }
    textureSourceRef.current = null
  }

  const triggerRhodesChord = (
    ctx: AudioContext,
    dest: AudioNode,
    freqs: number[],
    durationSec: number
  ) => {
    const now = ctx.currentTime
    const chordGain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1120, now)
    filter.frequency.exponentialRampToValueAtTime(540, now + durationSec)

    chordGain.gain.setValueAtTime(0.0001, now)
    chordGain.gain.linearRampToValueAtTime(0.105, now + 0.08)
    chordGain.gain.exponentialRampToValueAtTime(0.05, now + durationSec * 0.65)
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    chordGain.connect(filter)
    filter.connect(dest)

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      osc.type = idx === 0 ? 'triangle' : 'sine'
      const detuneCents = (idx % 2 === 0 ? 1 : -1) * (2.5 + idx * 1.4)
      osc.frequency.setValueAtTime(f, now)
      osc.detune.setValueAtTime(detuneCents, now)

      const noteGain = ctx.createGain()
      noteGain.gain.value = idx === 0 ? 0.32 : 0.21
      osc.connect(noteGain)
      noteGain.connect(chordGain)

      const offset = idx * 0.024
      osc.start(now + offset)
      osc.stop(now + durationSec + 0.08)
    })
  }

  const triggerSubBass = (ctx: AudioContext, dest: AudioNode, freq: number, durationSec: number) => {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 180

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(dest)

    osc.start(now)
    osc.stop(now + durationSec + 0.04)
  }

  const triggerMelodyPluck = (ctx: AudioContext, dest: AudioNode, freq: number) => {
    const now = ctx.currentTime
    // Primary bell-like Rhodes pluck + subtle soft echo
    ;[
      { delay: 0, amp: 0.055, dur: 0.65 },
      { delay: 0.28, amp: 0.02, dur: 0.48 },
    ].forEach(({ delay, amp, dur }) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + delay)

      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 1600

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, now + delay)
      gain.gain.linearRampToValueAtTime(amp, now + delay + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(dest)

      osc.start(now + delay)
      osc.stop(now + delay + dur + 0.03)
    })
  }

  const triggerKick = (ctx: AudioContext, dest: AudioNode) => {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(115, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14)
    gain.gain.setValueAtTime(0.26, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(now)
    osc.stop(now + 0.24)
  }

  const triggerSnare = (ctx: AudioContext, dest: AudioNode, noiseBuffer: AudioBuffer, soft = false) => {
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = soft ? 1100 : 1450
    filter.Q.value = 0.9
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(soft ? 0.035 : 0.085, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    src.start(now, Math.random() * 0.5, 0.14)
  }

  const triggerHat = (ctx: AudioContext, dest: AudioNode, noiseBuffer: AudioBuffer, accent = false) => {
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 5200
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(accent ? 0.038 : 0.019, now)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    src.start(now, Math.random() * 0.5, 0.05)
  }

  const startSynthEngine = (selectedVibe: LoFiVibe) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx()
    }
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    stopEngine()

    const master = ctx.createGain()
    master.gain.value = muted ? 0 : volume
    master.connect(ctx.destination)
    masterGainRef.current = master

    // Ambient Vinyl Crackle or Soft Rain bed
    const bedLen = ctx.sampleRate * 4
    const bedBuf = ctx.createBuffer(1, bedLen, ctx.sampleRate)
    const bedData = bedBuf.getChannelData(0)
    let pink = 0
    for (let i = 0; i < bedLen; i++) {
      const white = Math.random() * 2 - 1
      pink = 0.96 * pink + 0.04 * white
      if (selectedVibe === 'rain_jazz') {
        const drop = Math.random() > 0.9992 ? Math.random() * 0.2 : 0
        bedData[i] = pink * 0.42 + drop
      } else {
        const pop = Math.random() > 0.99965 ? (Math.random() - 0.5) * 0.42 : 0
        bedData[i] = pink * 0.13 + pop
      }
    }
    const bedSource = ctx.createBufferSource()
    bedSource.buffer = bedBuf
    bedSource.loop = true
    const bedFilter = ctx.createBiquadFilter()
    bedFilter.type = selectedVibe === 'rain_jazz' ? 'bandpass' : 'lowpass'
    bedFilter.frequency.value = selectedVibe === 'rain_jazz' ? 1200 : 1800
    const bedGain = ctx.createGain()
    bedGain.gain.value = selectedVibe === 'rain_jazz' ? 0.22 : 0.16
    bedSource.connect(bedFilter)
    bedFilter.connect(bedGain)
    bedGain.connect(master)
    bedSource.start()
    textureSourceRef.current = bedSource

    const drumNoise = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate)
    const dn = drumNoise.getChannelData(0)
    for (let i = 0; i < dn.length; i++) dn[i] = Math.random() * 2 - 1

    const meta = VIBE_OPTIONS.find((v) => v.id === selectedVibe) ?? VIBE_OPTIONS[0]
    const bars = PROGRESSIONS[selectedVibe]
    const eighthNoteMs = (60 / meta.bpm / 2) * 1000
    const barDurationSec = (eighthNoteMs * 8) / 1000

    stepCountRef.current = 0

    const runStep = () => {
      const step = stepCountRef.current
      const stepInBar = step % 8
      const barIndex = Math.floor(step / 8) % bars.length
      const currentBar = bars[barIndex]

      // Bar downbeat: Lush Rhodes chord + Warm Sub Bass root
      if (stepInBar === 0) {
        triggerRhodesChord(ctx, master, currentBar.chord, barDurationSec * 0.95)
        triggerSubBass(ctx, master, currentBar.bass, barDurationSec * 0.72)
      }

      // Subtle passing bass 5th pickup at end of bar
      if (stepInBar === 6 && Math.random() > 0.35) {
        triggerSubBass(ctx, master, currentBar.bass * 1.498, (eighthNoteMs * 2) / 1000)
      }

      // Organic pentatonic Rhodes melody plucks (non-repetitive!)
      if ((stepInBar === 3 || stepInBar === 5 || stepInBar === 7) && Math.random() > 0.45) {
        const pool = currentBar.melodyPool
        const note = pool[Math.floor(Math.random() * pool.length)]
        triggerMelodyPluck(ctx, master, note)
      }

      // Soft lo-fi groove with subtle ghost snares (beatless for rain_jazz)
      if (selectedVibe !== 'rain_jazz') {
        if (stepInBar === 0 || stepInBar === 5) {
          triggerKick(ctx, master)
        }
        if (stepInBar === 2 || stepInBar === 6) {
          triggerSnare(ctx, master, drumNoise, false)
        } else if (stepInBar === 7 && barIndex % 2 === 1 && Math.random() > 0.4) {
          triggerSnare(ctx, master, drumNoise, true)
        }
        if (stepInBar % 2 === 0 || selectedVibe === 'cafe_beat') {
          triggerHat(ctx, master, drumNoise, stepInBar === 0 || stepInBar === 4)
        }
      }

      stepCountRef.current += 1
    }

    runStep()
    stepTimerRef.current = window.setInterval(runStep, eighthNoteMs)
  }

  useEffect(() => {
    if (isPlaying && sourceMode === 'synth') {
      startSynthEngine(vibe)
    } else {
      stopEngine()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, vibe, sourceMode])

  useEffect(() => {
    if (masterGainRef.current && ctxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(muted ? 0 : volume, ctxRef.current.currentTime, 0.06)
    }
  }, [volume, muted])

  useEffect(() => {
    return () => {
      stopEngine()
      void ctxRef.current?.close()
    }
  }, [])

  useEffect(() => {
    if (timerSec === null) return
    if (timerSec <= 0) {
      setIsPlaying(false)
      setTimerSec(null)
      playGentleChime()
      void sendLocalNotification(
        '🍅 JC Life OS · 專注 25 分鐘完成！',
        '做得好！起來喝口水、看遠方伸展 5 分鐘吧。',
        'jc-life-os-pomodoro'
      )
      return
    }
    const id = window.setInterval(() => {
      setTimerSec((prev) => (prev !== null ? prev - 1 : null))
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerSec])

  const togglePlay = () => {
    hapticTap()
    setIsPlaying((p) => !p)
  }
  const togglePomodoro = () => {
    hapticTap()
    if (timerSec !== null) {
      setTimerSec(null)
    } else {
      setTimerSec(25 * 60)
      setIsPlaying(true)
    }
  }

  return (
    <LoFiContext.Provider
      value={{
        sourceMode,
        setSourceMode,
        isPlaying,
        togglePlay,
        vibe,
        setVibe,
        volume,
        setVolume,
        muted,
        setMuted,
        timerSec,
        togglePomodoro,
        ytUrl,
        setYtUrl,
        ytEmbedUrl,
      }}
    >
      {children}

      {/* Persistent hidden YouTube audio iframe mounted at root so switching modules never cuts playback */}
      {sourceMode === 'youtube' && isPlaying && ytEmbedUrl && (
        <iframe
          key={ytEmbedUrl}
          src={ytEmbedUrl}
          title="JC Life OS YouTube Lo-Fi"
          allow="autoplay; encrypted-media"
          className="pointer-events-none fixed -bottom-96 -left-96 h-1 w-1 opacity-0"
        />
      )}
    </LoFiContext.Provider>
  )
}

function formatTimer(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function LoFiPlayer({ compact = false }: { compact?: boolean }) {
  const ctx = useContext(LoFiContext)
  const [showYtEditor, setShowYtEditor] = useState(false)

  if (!ctx) return null

  const {
    sourceMode,
    setSourceMode,
    isPlaying,
    togglePlay,
    vibe,
    setVibe,
    volume,
    setVolume,
    muted,
    setMuted,
    timerSec,
    togglePomodoro,
    ytUrl,
    setYtUrl,
    ytEmbedUrl,
  } = ctx

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1">
        <button
          type="button"
          id="btn-lofi-toggle-mobile"
          onClick={togglePlay}
          className={cn(
            'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors',
            isPlaying
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'bg-[var(--bg-surface-2)] text-[var(--text-primary)]'
          )}
          aria-label={isPlaying ? '暫停 Lo-Fi' : '播放 Lo-Fi'}
        >
          {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[0.5px]" />}
        </button>

        <button
          type="button"
          onClick={() => setSourceMode(sourceMode === 'synth' ? 'youtube' : 'synth')}
          className={cn(
            'cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
            sourceMode === 'youtube'
              ? 'bg-[var(--rust-soft)] text-[var(--rust)]'
              : 'bg-[var(--accent-soft)] text-[var(--accent)]'
          )}
          title="切換 離線合成 / YouTube 串流"
        >
          {sourceMode === 'youtube' ? 'YT' : '合成'}
        </button>

        {sourceMode === 'synth' ? (
          <div className="flex items-center gap-0.5">
            {VIBE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVibe(opt.id)}
                className={cn(
                  'cursor-pointer rounded-full px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                  vibe === opt.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)]'
                )}
              >
                {opt.label.slice(0, 2)}
              </button>
            ))}
          </div>
        ) : (
          <span className="max-w-[84px] truncate text-[11px] text-[var(--text-secondary)]">
            {ytEmbedUrl ? 'YouTube 串流' : '請設連結'}
          </span>
        )}

        <button
          type="button"
          id="btn-lofi-pomodoro-mobile"
          onClick={togglePomodoro}
          title={timerSec !== null ? '取消 25 分鐘專注倒數' : '啟動 25 分鐘番茄鐘'}
          className={cn(
            'flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium transition-colors',
            timerSec !== null
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
          )}
          aria-label={timerSec !== null ? '取消番茄鐘' : '啟動 25 分鐘番茄鐘'}
        >
          <Timer className="h-3 w-3" />
          <span className="font-mono-num">{timerSec !== null ? formatTimer(timerSec) : '25m'}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-lofi-toggle"
            onClick={togglePlay}
            className={cn(
              'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
              isPlaying
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
            )}
            aria-label={isPlaying ? '暫停 Lo-Fi 音樂' : '播放 Lo-Fi 專注音樂'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <span>Lo-Fi 專注電台</span>
              {isPlaying && (
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--sage)]" />
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {timerSec !== null
                ? `專注倒數 ${formatTimer(timerSec)}`
                : sourceMode === 'youtube'
                  ? isPlaying
                    ? 'YouTube 串流播放中'
                    : 'YouTube Lo-Fi 模式'
                  : isPlaying
                    ? 'A/B 爵士變奏 · 離線不斷線'
                    : '點擊播放 Lo-Fi Beats'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={togglePomodoro}
          title={timerSec !== null ? '取消 25 分鐘專注倒數' : '啟動 25 分鐘番茄鐘'}
          className={cn(
            'flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors',
            timerSec !== null
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          <Timer className="h-3 w-3" />
          <span className="font-mono-num">{timerSec !== null ? formatTimer(timerSec) : '25m'}</span>
        </button>
      </div>

      {/* Mode Switch: Offline Synth vs YouTube Stream */}
      <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-surface-2)] p-0.5">
        <button
          type="button"
          id="btn-lofi-mode-synth"
          onClick={() => setSourceMode('synth')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition-colors',
            sourceMode === 'synth'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <Radio className="h-3 w-3" />
          <span>離線合成</span>
        </button>
        <button
          type="button"
          id="btn-lofi-mode-youtube"
          onClick={() => setSourceMode('youtube')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition-colors',
            sourceMode === 'youtube'
              ? 'bg-[var(--bg-surface)] text-[var(--rust)] shadow-2xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <PlayCircle className="h-3 w-3" />
          <span>YouTube</span>
        </button>
      </div>

      {sourceMode === 'synth' ? (
        <>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {VIBE_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const active = vibe === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVibe(opt.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span>{opt.label.slice(0, 2)}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted(!muted)}
              className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label={muted ? '取消靜音' : '靜音'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false)
                setVolume(Number(e.target.value))
              }}
              aria-label="Lo-Fi 音量"
              className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
            />
          </div>
        </>
      ) : (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex gap-1">
              {YT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setYtUrl(preset.url)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                    ytUrl === preset.url
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowYtEditor((s) => !s)}
              className="cursor-pointer text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              {showYtEditor ? '收合' : '自訂'}
            </button>
          </div>

          {showYtEditor && (
            <input
              type="url"
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              placeholder="貼上 YouTube 影片或播放清單網址…"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          )}
          {!ytEmbedUrl && (
            <div className="text-[10px] text-[var(--rust)]">請貼上有效的 YouTube 影片或清單網址</div>
          )}
        </div>
      )}
    </div>
  )
}
