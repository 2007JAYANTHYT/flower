// Clean Web Audio SFX & Soundgarden Synthesizer for Flower Love U
// Background BGM is exclusively the looping Premikula Roju track (YouTubeBgmPlayer).
// This module powers interactive chimes, heartbeats, wax-seal sparkles, fireworks & Soundgarden notes.

let ctx = null
let master = null
let analyser = null
let dryBus = null
let reverbNode = null
let reverbSend = null
let sfxBus = null

export const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77,
  1174.66, 1318.51,
]

function buildWarmHallImpulse(audioCtx, seconds = 2.0, decay = 2.6) {
  const rate = audioCtx.sampleRate
  const len = Math.floor(rate * seconds)
  const buf = audioCtx.createBuffer(2, len, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.02)))
      const white = Math.random() * 2 - 1
      lp = lp * 0.8 + white * 0.2
      data[i] = lp * env * 0.5
    }
  }
  return buf
}

export function ensureAudio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()

    master = ctx.createGain()
    master.gain.value = 0.9

    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.84

    dryBus = ctx.createGain()
    dryBus.gain.value = 0.88

    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.34
    reverbNode = ctx.createConvolver()
    reverbNode.buffer = buildWarmHallImpulse(ctx, 2.0, 2.6)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.55
    reverbSend.connect(reverbNode).connect(reverbOut).connect(analyser)

    dryBus.connect(analyser)

    sfxBus = ctx.createGain()
    sfxBus.gain.value = 1
    sfxBus.connect(dryBus)

    analyser.connect(master).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

export function getAudioAnalyser() {
  return analyser
}

function schedulePluck(time, freq, volume = 0.16, dur = 1.9, panVal = 0) {
  if (!ctx || !sfxBus) return
  const o1 = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const o2g = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const g = ctx.createGain()
  const p = ctx.createStereoPanner()
  p.pan.value = Math.max(-0.85, Math.min(0.85, panVal))

  o1.type = 'triangle'
  o2.type = 'sine'
  o1.frequency.setValueAtTime(freq, time)
  o2.frequency.setValueAtTime(freq * 2.0, time)
  o2g.gain.setValueAtTime(0.22, time)
  o2g.gain.exponentialRampToValueAtTime(0.01, time + 0.28)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(2600, freq * 5.0), time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.3), time + 0.45)

  g.gain.setValueAtTime(0.0001, time)
  g.gain.linearRampToValueAtTime(volume, time + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  o1.connect(filter)
  o2.connect(o2g).connect(filter)
  filter.connect(g).connect(p).connect(sfxBus)

  const wet = ctx.createGain()
  wet.gain.value = 0.28
  p.connect(wet).connect(reverbSend)

  o1.start(time)
  o2.start(time)
  o1.stop(time + dur + 0.04)
  o2.stop(time + dur + 0.04)
}

export function playChime(noteIndexOrFreq = 0, volume = 0.18, duration = 2.0, pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const freq =
    noteIndexOrFreq > 40
      ? noteIndexOrFreq
      : PENTATONIC_HZ[((Math.round(noteIndexOrFreq) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length]
  schedulePluck(c.currentTime + 0.005, freq, volume, duration, pan)
}

export function playHeartbeat() {
  const c = ensureAudio()
  if (!c) return
  const t = c.currentTime
  ;[0, 0.22].forEach((offset, i) => {
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = 'sine'
    const startF = i === 0 ? 78 : 66
    osc.frequency.setValueAtTime(startF, t + offset)
    osc.frequency.exponentialRampToValueAtTime(36, t + offset + 0.16)
    g.gain.setValueAtTime(0.001, t + offset)
    g.gain.exponentialRampToValueAtTime(i === 0 ? 0.32 : 0.2, t + offset + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.24)
    osc.connect(g).connect(sfxBus)
    osc.start(t + offset)
    osc.stop(t + offset + 0.26)
  })
  playChime(5 + Math.floor(Math.random() * 4), 0.14, 1.9)
}

export function playSparkleBurst() {
  const c = ensureAudio()
  if (!c) return
  const base = c.currentTime + 0.01
  ;[0, 2, 4, 5, 7, 9].forEach((noteIdx, i) => {
    const freq = PENTATONIC_HZ[noteIdx]
    schedulePluck(base + i * 0.075, freq, 0.12, 1.8, (i / 5 - 0.5) * 0.85)
  })
}

export function playFireworkPop(pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const t = c.currentTime
  const osc = c.createOscillator()
  const g = c.createGain()
  const p = c.createStereoPanner()
  p.pan.value = Math.max(-0.9, Math.min(0.9, pan))
  osc.type = 'sine'
  osc.frequency.setValueAtTime(120, t)
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.28)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
  osc.connect(g).connect(p).connect(sfxBus)
  p.connect(reverbSend)
  osc.start(t)
  osc.stop(t + 0.36)

  const start = Math.floor(Math.random() * 4) + 4
  ;[0, 2, 4].forEach((offset, i) => {
    const freq = PENTATONIC_HZ[(start + offset) % PENTATONIC_HZ.length]
    schedulePluck(t + 0.04 + i * 0.08, freq, 0.1, 1.5, pan)
  })
}
