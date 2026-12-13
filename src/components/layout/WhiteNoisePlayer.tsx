import { CloudRain, Coffee, Pause, Play, Timer, Volume2, VolumeX, Waves } from 'lucide-react'
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/utils'

type SoundMode = 'brown' | 'rain' | 'cafe'

const SOUND_OPTIONS: { id: SoundMode; label: string; icon: typeof Waves }[] = [
  { id: 'brown', label: '暖木白噪', icon: Waves },
  { id: 'rain', label: '窗外微雨', icon: CloudRain },
  { id: 'cafe', label: '書房低噪', icon: Coffee },
]

interface WhiteNoiseContextValue {
  isPlaying: boolean
  togglePlay: () => void
  soundMode: SoundMode
  setSoundMode: (m: SoundMode) => void
  volume: number
  setVolume: (v: number) => void
  muted: boolean
  setMuted: (m: boolean) => void
  timerSec: number | null
  togglePomodoro: () => void
}

const WhiteNoiseContext = createContext<WhiteNoiseContextValue | null>(null)

export function WhiteNoiseProvider({ children }: { children: React.ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [soundMode, setSoundMode] = useState<SoundMode>('brown')
  const [volume, setVolume] = useState(0.32)
  const [muted, setMuted] = useState(false)
  const [timerSec, setTimerSec] = useState<number | null>(null)

  const ctxRef = useRef<AudioContext | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)

  const stopAudio = () => {
    try {
      sourceRef.current?.stop()
      sourceRef.current?.disconnect()
    } catch {
      // already stopped
    }
    sourceRef.current = null
  }

  const startAudio = (mode: SoundMode) => {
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

    stopAudio()

    const bufferSize = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const output = buffer.getChannelData(0)

    if (mode === 'brown') {
      let lastOut = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        output[i] = (lastOut + 0.02 * white) / 1.02
        lastOut = output[i]
        output[i] *= 3.2
      }
    } else if (mode === 'rain') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.969 * b2 + white * 0.153852
        b3 = 0.8665 * b3 + white * 0.3104856
        b4 = 0.55 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.016898
        const droplet = Math.random() > 0.9994 ? Math.random() * 0.35 : 0
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055 + droplet
        b6 = white * 0.115926
      }
    } else {
      let last = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        last = 0.94 * last + 0.06 * white
        const hum = Math.sin((2 * Math.PI * 110 * i) / ctx.sampleRate) * 0.012
        output[i] = last * 1.45 + hum
      }
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = mode === 'rain' ? 'bandpass' : 'lowpass'
    filter.frequency.value = mode === 'brown' ? 420 : mode === 'rain' ? 1150 : 680
    filter.Q.value = mode === 'rain' ? 0.55 : 0.7

    const gain = ctx.createGain()
    gain.gain.value = muted ? 0 : volume

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    source.start()

    sourceRef.current = source
    gainRef.current = gain
  }

  useEffect(() => {
    if (isPlaying) {
      startAudio(soundMode)
    } else {
      stopAudio()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, soundMode])

  useEffect(() => {
    if (gainRef.current && ctxRef.current) {
      gainRef.current.gain.setTargetAtTime(muted ? 0 : volume, ctxRef.current.currentTime, 0.06)
    }
  }, [volume, muted])

  useEffect(() => {
    return () => {
      stopAudio()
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
    <WhiteNoiseContext.Provider
      value={{
        isPlaying,
        togglePlay,
        soundMode,
        setSoundMode,
        volume,
        setVolume,
        muted,
        setMuted,
        timerSec,
        togglePomodoro,
      }}
    >
      {children}
    </WhiteNoiseContext.Provider>
  )
}

function formatTimer(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function WhiteNoisePlayer({ compact = false }: { compact?: boolean }) {
  const ctx = useContext(WhiteNoiseContext)
  if (!ctx) return null

  const {
    isPlaying,
    togglePlay,
    soundMode,
    setSoundMode,
    volume,
    setVolume,
    muted,
    setMuted,
    timerSec,
    togglePomodoro,
  } = ctx

  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 shadow-sm">
        <button
          type="button"
          id="btn-whitenoise-toggle-mobile"
          onClick={togglePlay}
          className={cn(
            'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors',
            isPlaying
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'bg-[var(--bg-surface-2)] text-[var(--text-primary)]'
          )}
          aria-label={isPlaying ? '暫停白噪音' : '播放白噪音'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>
        <div className="flex items-center gap-1">
          {SOUND_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSoundMode(opt.id)}
              className={cn(
                'cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                soundMode === opt.id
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
            id="btn-whitenoise-toggle"
            onClick={togglePlay}
            className={cn(
              'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
              isPlaying
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
            )}
            aria-label={isPlaying ? '暫停白噪音' : '播放專注白噪音'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <span>專注白噪音</span>
              {isPlaying && (
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--sage)]" />
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {timerSec !== null ? `專注倒數 ${formatTimer(timerSec)}` : isPlaying ? '切換分頁不斷線' : '點擊開始專注'}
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
        {SOUND_OPTIONS.map((opt) => {
          const Icon = opt.icon
          const active = soundMode === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSoundMode(opt.id)}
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
          max={0.8}
          step={0.02}
          value={muted ? 0 : volume}
          onChange={(e) => {
            setMuted(false)
            setVolume(Number(e.target.value))
          }}
          aria-label="白噪音音量"
          className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
        />
      </div>
    </div>
  )
}
