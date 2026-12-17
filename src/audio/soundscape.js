// Procedural Web Audio API engine for Flower Love U:
// - Warm ambient pad progression (Dmaj9 -> F#m7 -> Gmaj7 -> Asus4)
// - Dreamy pentatonic music-box / celesta chimes
// - Heartbeat pulse, wax-seal sparkle cascade, firework bloom chimes
// - Shared AnalyserNode for Soundgarden real-time 3D reactivity

let ctx = null
let master = null
let analyser = null
let ambientGain = null
let ambientRunning = false
let chordTimer = null
let ambientNodes = []

// D major pentatonic across 3 octaves (every note harmonizes!)
export const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.00, 493.88,
  587.33, 659.25, 739.99, 880.00, 987.77,
  1174.66, 1318.51,
]

const CHORDS = [
  [146.83, 220.00, 277.18, 329.63, 369.99], // Dmaj9
  [185.00, 220.00, 277.18, 329.63, 440.00], // F#m7
  [196.00, 246.94, 293.66, 369.99, 440.00], // Gmaj9
  [164.81, 220.00, 293.66, 329.63, 440.00], // A6sus4
]

export function ensureAudio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
    master = ctx.createGain()
    master.gain.value = 0.85

    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.82

    ambientGain = ctx.createGain()
    ambientGain.gain.value = 0

    ambientGain.connect(analyser)
    analyser.connect(master)
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

export function getAudioAnalyser() {
  return analyser
}

export function setAmbientMusic(on) {
  const c = ensureAudio()
  if (!c) return
  const t = c.currentTime
  ambientGain.gain.cancelScheduledValues(t)
  ambientGain.gain.setValueAtTime(ambientGain.gain.value, t)
  ambientGain.gain.linearRampToValueAtTime(on ? 0.22 : 0, t + 1.4)

  if (on && !ambientRunning) {
    ambientRunning = true
    let idx = 0
    const playChord = () => {
      if (!ambientRunning || !ctx) return
      const notes = CHORDS[idx % CHORDS.length]
      idx++
      const now = ctx.currentTime
      const dur = 5.4
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const osc2 = ctx.createOscillator()
        const filter = ctx.createBiquadFilter()
        const g = ctx.createGain()

        osc.type = 'sine'
        osc2.type = 'triangle'
        osc.frequency.value = freq
        osc2.frequency.value = freq * 1.0025

        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(480 + i * 90, now)
        filter.frequency.linearRampToValueAtTime(920, now + dur * 0.45)
        filter.frequency.linearRampToValueAtTime(420, now + dur)

        g.gain.setValueAtTime(0.0001, now)
        g.gain.linearRampToValueAtTime(0.11 / notes.length, now + 1.5)
        g.gain.linearRampToValueAtTime(0.08 / notes.length, now + dur - 1.5)
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.3)

        osc.connect(filter)
        osc2.connect(filter)
        filter.connect(g)
        g.connect(ambientGain)

        osc.start(now)
        osc2.start(now)
        osc.stop(now + dur + 0.4)
        osc2.stop(now + dur + 0.4)
        ambientNodes.push(osc, osc2)
      })
      if (ambientNodes.length > 40) ambientNodes.splice(0, ambientNodes.length - 40)
      chordTimer = setTimeout(playChord, 4200)
    }
    playChord()
  } else if (!on && ambientRunning) {
    ambientRunning = false
    if (chordTimer) {
      clearTimeout(chordTimer)
      chordTimer = null
    }
  }
}

export function playChime(noteIndexOrFreq = 0, volume = 0.22, duration = 2.1, pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const freq =
    noteIndexOrFreq > 40
      ? noteIndexOrFreq
      : PENTATONIC_HZ[((Math.round(noteIndexOrFreq) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length]
  const t = c.currentTime

  const osc1 = c.createOscillator()
  const osc2 = c.createOscillator()
  const g = c.createGain()
  const p = c.createStereoPanner()
  p.pan.value = Math.max(-0.9, Math.min(0.9, pan))

  osc1.type = 'sine'
  osc2.type = 'triangle'
  osc1.frequency.setValueAtTime(freq, t)
  osc2.frequency.setValueAtTime(freq * 2.0, t)

  const over = c.createGain()
  over.gain.setValueAtTime(0.22, t)
  over.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.35)

  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(volume, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)

  osc1.connect(g)
  osc2.connect(over).connect(g)
  g.connect(p).connect(analyser)

  osc1.start(t)
  osc2.start(t)
  osc1.stop(t + duration + 0.05)
  osc2.stop(t + duration + 0.05)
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
    g.gain.exponentialRampToValueAtTime(i === 0 ? 0.36 : 0.24, t + offset + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.24)
    osc.connect(g).connect(analyser)
    osc.start(t + offset)
    osc.stop(t + offset + 0.26)
  })
  playChime(5 + Math.floor(Math.random() * 4), 0.14, 1.8)
}

export function playSparkleBurst() {
  const c = ensureAudio()
  if (!c) return
  for (let i = 0; i < 6; i++) {
    setTimeout(() => {
      playChime(4 + i, 0.12, 1.5, (i / 5 - 0.5) * 1.2)
    }, i * 65)
  }
}

export function playFireworkPop(pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const t = c.currentTime
  // warm distant boom
  const osc = c.createOscillator()
  const g = c.createGain()
  const p = c.createStereoPanner()
  p.pan.value = Math.max(-0.9, Math.min(0.9, pan))
  osc.type = 'sine'
  osc.frequency.setValueAtTime(125, t)
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.28)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(0.28, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
  osc.connect(g).connect(p).connect(analyser)
  osc.start(t)
  osc.stop(t + 0.38)

  // shimmer chimes
  const base = Math.floor(Math.random() * 5) + 4
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      playChime(base + i * 2, 0.09, 1.4, pan + (Math.random() - 0.5) * 0.4)
    }, 30 + i * 75)
  }
}
