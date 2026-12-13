import { CloudRain, Coffee, Disc3, Pause, Play, Timer, Volume2, VolumeX } from 'lucide-react'
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/utils'

type LoFiVibe = 'midnight' | 'rain_jazz' | 'cafe_beat'

const VIBE_OPTIONS: { id: LoFiVibe; label: string; bpm: number; icon: typeof Disc3 }[] = [
  { id: 'midnight', label: '深夜書房', bpm: 74, icon: Disc3 },
  { id: 'rain_jazz', label: '雨夜爵士', bpm: 68, icon: CloudRain },
  { id: 'cafe_beat', label: '午後咖啡', bpm: 82, icon: Coffee },
]

// Warm jazz 7th & 9th chord progressions (Hz)
const PROGRESSIONS: Record<LoFiVibe, number[][]> = {
  midnight: [
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
    [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
    [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  ],
  rain_jazz: [
    [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
    [110.0, 164.81, 196.0, 246.94, 261.63], // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [196.0, 246.94, 293.66, 349.23, 440.0], // G9sus
  ],
  cafe_beat: [
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [196.0, 246.94, 293.66, 329.63, 349.23], // G13
    [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
    [110.0, 164.81, 196.0, 261.63, 329.63], // Am7
  ],
}

interface LoFiContextValue {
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
}

const LoFiContext = createContext<LoFiContextValue | null>(null)

/**
 * Persistent Web Audio API Lo-Fi Study Beats Engine.
 * Synthesizes warm electric-piano jazz chords, vinyl crackle / soft rain,
 * and mellow boom-bap drums without external audio files or tab-switch interruption.
 */
export function LoFiProvider({ children }: { children: React.ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [vibe, setVibe] = useState<LoFiVibe>('midnight')
  const [volume, setVolume] = useState(0.35)
  const [muted, setMuted] = useState(false)
  const [timerSec, setTimerSec] = useState<number | null>(null)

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

  const triggerRhodesChord = (ctx: AudioContext, dest: AudioNode, freqs: number[], durationSec: number) => {
    const now = ctx.currentTime
    const chordGain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1050, now)
    filter.frequency.exponentialRampToValueAtTime(580, now + durationSec)

    chordGain.gain.setValueAtTime(0.0001, now)
    chordGain.gain.linearRampToValueAtTime(0.11, now + 0.09)
    chordGain.gain.exponentialRampToValueAtTime(0.055, now + durationSec * 0.65)
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    chordGain.connect(filter)
    filter.connect(dest)

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      osc.type = idx === 0 ? 'triangle' : 'sine'
      // Subtle vintage tape pitch drift
      const detuneCents = (idx % 2 === 0 ? 1 : -1) * (3 + idx * 1.4)
      osc.frequency.setValueAtTime(f, now)
      osc.detune.setValueAtTime(detuneCents, now)

      const noteGain = ctx.createGain()
      noteGain.gain.value = idx === 0 ? 0.34 : 0.22
      osc.connect(noteGain)
      noteGain.connect(chordGain)

      // Gentle strum stagger
      const offset = idx * 0.025
      osc.start(now + offset)
      osc.stop(now + durationSec + 0.08)
    })
  }

  const triggerKick = (ctx: AudioContext, dest: AudioNode) => {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(118, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14)
    gain.gain.setValueAtTime(0.28, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(now)
    osc.stop(now + 0.24)
  }

  const triggerSnare = (ctx: AudioContext, dest: AudioNode, noiseBuffer: AudioBuffer) => {
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1400
    filter.Q.value = 0.9
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.09, now)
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
    gain.gain.setValueAtTime(accent ? 0.042 : 0.022, now)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    src.start(now, Math.random() * 0.5, 0.05)
  }

  const startEngine = (selectedVibe: LoFiVibe) => {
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
        bedData[i] = pink * 0.45 + drop
      } else {
        // Gentle vinyl dust & rare soft pop
        const pop = Math.random() > 0.99965 ? (Math.random() - 0.5) * 0.45 : 0
        bedData[i] = pink * 0.14 + pop
      }
    }
    const bedSource = ctx.createBufferSource()
    bedSource.buffer = bedBuf
    bedSource.loop = true
    const bedFilter = ctx.createBiquadFilter()
    bedFilter.type = selectedVibe === 'rain_jazz' ? 'bandpass' : 'lowpass'
    bedFilter.frequency.value = selectedVibe === 'rain_jazz' ? 1200 : 1800
    const bedGain = ctx.createGain()
    bedGain.gain.value = selectedVibe === 'rain_jazz' ? 0.24 : 0.18
    bedSource.connect(bedFilter)
    bedFilter.connect(bedGain)
    bedGain.connect(master)
    bedSource.start()
    textureSourceRef.current = bedSource

    // Percussion white noise buffer
    const drumNoise = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate)
    const dn = drumNoise.getChannelData(0)
    for (let i = 0; i < dn.length; i++) dn[i] = Math.random() * 2 - 1

    const meta = VIBE_OPTIONS.find((v) => v.id === selectedVibe) ?? VIBE_OPTIONS[0]
    const chords = PROGRESSIONS[selectedVibe]
    const eighthNoteMs = (60 / meta.bpm / 2) * 1000
    const chordDurationSec = (eighthNoteMs * 8) / 1000

    stepCountRef.current = 0

    const runStep = () => {
      const step = stepCountRef.current
      const stepInBar = step % 8
      const barIndex = Math.floor(step / 8) % chords.length

      // Warm Rhodes chord on downbeat of every bar
      if (stepInBar === 0) {
        triggerRhodesChord(ctx, master, chords[barIndex], chordDurationSec * 0.96)
      }

      // Soft lo-fi boom-bap groove for midnight & cafe_beat (beatless for rain_jazz)
      if (selectedVibe !== 'rain_jazz') {
        if (stepInBar === 0 || stepInBar === 5) {
          triggerKick(ctx, master)
        }
        if (stepInBar === 2 || stepInBar === 6) {
          triggerSnare(ctx, master, drumNoise)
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
    if (isPlaying) {
      startEngine(vibe)
    } else {
      stopEngine()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, vibe])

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
      return
    }
    const id = window.setInterval(() => {
      setTimerSec((prev) => (prev !== null ? prev - 1 : null))
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerSec])

  const togglePlay = () => setIsPlaying((p) => !p)
  const togglePomodoro = () => {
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
      }}
    >
      {children}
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
  if (!ctx) return null

  const {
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
  } = ctx

  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1">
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
        <div className="flex items-center gap-1">
          {VIBE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setVibe(opt.id)}
              className={cn(
                'cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                vibe === opt.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
              )}
            >
              {opt.label.slice(0, 2)}
            </button>
          ))}
        </div>
        {timerSec !== null && (
          <span className="font-mono-num text-[11px] font-medium text-[var(--accent)]">
            {formatTimer(timerSec)}
          </span>
        )}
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
                : isPlaying
                  ? '爵士和弦＋黑膠 · 不斷線'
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

      <div className="mt-2.5 grid grid-cols-3 gap-1">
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

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMuted(!muted)}
          className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          aria-label={muted ? '取消靜音' : '靜音'}
        >
          {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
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
    </div>
  )
}
