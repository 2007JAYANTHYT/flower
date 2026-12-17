// Expressive Procedural Web Audio Music & Soundscape Engine for Flower Love U
// Features:
// - Warm wooden concert-hall ConvolverNode reverb + damped stereo ping-pong delay
// - Expressive Felt Piano, Warm String Pad, Deep Bass, and Celesta/Harp voices
// - 3 multi-bar romantic compositions: Starlight Nocturne, Sakura Waltz, Midnight Bloom
// - Shared AnalyserNode for Soundgarden real-time 3D reactivity

let ctx = null
let master = null
let compressor = null
let analyser = null
let dryBus = null
let reverbNode = null
let reverbSend = null
let delaySend = null
let musicBus = null
let sfxBus = null

let isPlaying = false
let currentTrackId = 'nocturne'
let stepTimer = null
let stepCount = 0

// D major pentatonic across 3 octaves (every note harmonizes!)
export const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.00, 493.88,
  587.33, 659.25, 739.99, 880.00, 987.77,
  1174.66, 1318.51,
]

// Note name -> Hz lookup
const NOTE_HZ = {
  D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, Bb5: 932.33, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66, E6: 1318.51,
}

export const MUSIC_TRACKS = [
  {
    id: 'nocturne',
    title: 'Starlight Nocturne',
    subtitle: 'Felt piano, warm strings & harp',
    stepMs: 420,
    stepsPerBar: 8,
    bars: [
      // Bar 1: Dmaj9
      {
        pad: ['D3', 'A3', 'Cs4', 'E4', 'Fs4'],
        bass: 'D2',
        melody: ['Fs5', null, 'A5', 'E5', 'Fs5', null, 'D5', 'Cs5'],
        arp: ['D4', 'A4', 'E5', 'Fs5', 'A4', 'Cs5', 'E5', 'A5'],
      },
      // Bar 2: Bm9
      {
        pad: ['B2', 'Fs3', 'A3', 'Cs4', 'D4'],
        bass: 'B2',
        melody: ['D5', null, 'Fs5', 'Cs5', 'D5', null, 'B4', 'A4'],
        arp: ['B3', 'Fs4', 'Cs5', 'D5', 'Fs4', 'A4', 'Cs5', 'Fs5'],
      },
      // Bar 3: Gmaj7
      {
        pad: ['G2', 'D3', 'Fs3', 'B3', 'D4'],
        bass: 'G2',
        melody: ['B4', null, 'D5', 'Fs5', 'G5', 'Fs5', 'E5', 'D5'],
        arp: ['G3', 'D4', 'A4', 'B4', 'D5', 'Fs5', 'B4', 'A4'],
      },
      // Bar 4: A6sus4 -> A7
      {
        pad: ['A2', 'E3', 'A3', 'Cs4', 'E4'],
        bass: 'A2',
        melody: ['E5', null, 'Cs5', 'D5', 'E5', null, 'A5', null],
        arp: ['A3', 'E4', 'B4', 'Cs5', 'E5', 'A4', 'Cs5', 'E5'],
      },
      // Bar 5: Dmaj9 (lifted octave echo)
      {
        pad: ['D3', 'A3', 'Cs4', 'E4', 'Fs4'],
        bass: 'D2',
        melody: ['A5', null, 'Fs5', 'E5', 'D5', null, 'E5', 'Fs5'],
        arp: ['D4', 'A4', 'E5', 'Fs5', 'A5', 'Fs5', 'E5', 'A4'],
      },
      // Bar 6: Bm9
      {
        pad: ['B2', 'Fs3', 'A3', 'Cs4', 'D4'],
        bass: 'B2',
        melody: ['Fs5', null, 'D5', 'Cs5', 'B4', null, 'Cs5', 'D5'],
        arp: ['B3', 'Fs4', 'A4', 'D5', 'Fs5', 'Cs5', 'A4', 'Fs4'],
      },
      // Bar 7: Gmaj7
      {
        pad: ['G2', 'D3', 'Fs3', 'B3', 'D4'],
        bass: 'G2',
        melody: ['D5', null, 'B4', 'A4', 'G4', null, 'B4', 'D5'],
        arp: ['G3', 'D4', 'B4', 'D5', 'Fs5', 'D5', 'B4', 'G4'],
      },
      // Bar 8: A6sus4 (gentle resolve)
      {
        pad: ['A2', 'E3', 'B3', 'Cs4', 'E4'],
        bass: 'A2',
        melody: ['Cs5', null, 'E5', 'Fs5', 'E5', null, null, null],
        arp: ['A3', 'E4', 'Cs5', 'E5', 'A5', null, 'E5', null],
      },
    ],
  },
  {
    id: 'sakura',
    title: 'Sakura Waltz',
    subtitle: '3/4 music box & celesta',
    stepMs: 360,
    stepsPerBar: 6,
    bars: [
      // Bar 1: Gmaj7
      {
        pad: ['G3', 'B3', 'D4', 'Fs4'],
        bass: 'G2',
        melody: ['D5', null, 'G5', 'Fs5', 'D5', 'B4'],
        arp: ['G3', 'D4', 'B4', 'D4', 'Fs4', 'D4'],
      },
      // Bar 2: Em9
      {
        pad: ['E3', 'G3', 'B3', 'Fs4'],
        bass: 'E2',
        melody: ['E5', null, 'G5', 'Fs5', 'E5', 'B4'],
        arp: ['E3', 'B3', 'G4', 'B3', 'Fs4', 'B3'],
      },
      // Bar 3: Cmaj9
      {
        pad: ['C3', 'G3', 'D4', 'E4'],
        bass: 'C3',
        melody: ['E5', null, 'D5', 'C5', 'D5', 'E5'],
        arp: ['C3', 'G3', 'E4', 'G3', 'D4', 'G3'],
      },
      // Bar 4: D6
      {
        pad: ['D3', 'A3', 'B3', 'Fs4'],
        bass: 'D2',
        melody: ['Fs5', null, 'A5', 'Fs5', 'D5', null],
        arp: ['D3', 'A3', 'Fs4', 'A3', 'B4', 'A3'],
      },
      // Bar 5: Gmaj7
      {
        pad: ['G3', 'B3', 'D4', 'Fs4'],
        bass: 'G2',
        melody: ['B5', null, 'A5', 'G5', 'Fs5', 'D5'],
        arp: ['G3', 'D4', 'B4', 'G4', 'Fs4', 'D4'],
      },
      // Bar 6: Em9
      {
        pad: ['E3', 'G3', 'B3', 'Fs4'],
        bass: 'E2',
        melody: ['G5', null, 'Fs5', 'E5', 'D5', 'B4'],
        arp: ['E3', 'B3', 'G4', 'E4', 'Fs4', 'B3'],
      },
      // Bar 7: Cmaj9
      {
        pad: ['C3', 'G3', 'B3', 'E4'],
        bass: 'C3',
        melody: ['C5', null, 'E5', 'G5', 'Fs5', 'E5'],
        arp: ['C3', 'G3', 'E4', 'B4', 'E4', 'G3'],
      },
      // Bar 8: Dsus4 -> G resolve
      {
        pad: ['D3', 'A3', 'D4', 'Fs4'],
        bass: 'D2',
        melody: ['D5', null, 'A4', 'D5', null, null],
        arp: ['D3', 'A3', 'Fs4', 'D5', null, null],
      },
    ],
  },
  {
    id: 'midnight',
    title: 'Midnight Bloom',
    subtitle: 'Dreamy ambient pad & Rhodes',
    stepMs: 500,
    stepsPerBar: 8,
    bars: [
      {
        pad: ['F3', 'C4', 'E4', 'G4', 'A4'],
        bass: 'F2',
        melody: ['A5', null, null, 'G5', 'E5', null, 'C5', null],
        arp: ['F4', 'C5', 'G5', null, 'A4', 'E5', null, 'C5'],
      },
      {
        pad: ['D3', 'A3', 'C4', 'E4', 'F4'],
        bass: 'D2',
        melody: ['F5', null, null, 'E5', 'D5', null, 'A4', null],
        arp: ['D4', 'A4', 'E5', null, 'F4', 'C5', null, 'A4'],
      },
      {
        pad: ['Bb2', 'F3', 'A3', 'C4', 'D4'],
        bass: 'Bb2',
        melody: ['D5', null, 'F5', null, 'G5', 'F5', 'E5', 'D5'],
        arp: ['Bb3', 'F4', 'C5', null, 'D5', 'A4', null, 'F4'],
      },
      {
        pad: ['C3', 'G3', 'Bb3', 'D4', 'F4'],
        bass: 'C3',
        melody: ['E5', null, null, 'D5', 'C5', null, null, null],
        arp: ['C4', 'G4', 'D5', null, 'E5', null, 'G4', null],
      },
    ],
  },
]

function buildImpulseResponse(audioCtx, seconds = 2.6, decay = 2.4) {
  const rate = audioCtx.sampleRate
  const len = Math.floor(rate * seconds)
  const buf = audioCtx.createBuffer(2, len, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.015)))
      const white = Math.random() * 2 - 1
      // Gentle 1-pole lowpass so hall tail is warm and velvety
      lp = lp * 0.72 + white * 0.28
      data[i] = lp * env * 0.7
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

    compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.knee.value = 18
    compressor.ratio.value = 3.5
    compressor.attack.value = 0.02
    compressor.release.value = 0.25

    master = ctx.createGain()
    master.gain.value = 0.92

    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.82

    dryBus = ctx.createGain()
    dryBus.gain.value = 0.88

    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.42
    reverbNode = ctx.createConvolver()
    reverbNode.buffer = buildImpulseResponse(ctx, 2.6, 2.5)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.68

    // Warm stereo ping-pong delay
    delaySend = ctx.createGain()
    delaySend.gain.value = 0.28
    const dL = ctx.createDelay(1.0)
    const dR = ctx.createDelay(1.0)
    dL.delayTime.value = 0.36
    dR.delayTime.value = 0.54
    const dFilter = ctx.createBiquadFilter()
    dFilter.type = 'lowpass'
    dFilter.frequency.value = 1450
    const fb = ctx.createGain()
    fb.gain.value = 0.32
    const panL = ctx.createStereoPanner()
    const panR = ctx.createStereoPanner()
    panL.pan.value = -0.55
    panR.pan.value = 0.55

    delaySend.connect(dL)
    dL.connect(dR)
    dR.connect(dFilter).connect(fb).connect(dL)
    dL.connect(panL).connect(analyser)
    dR.connect(panR).connect(analyser)
    dFilter.connect(reverbSend)

    reverbSend.connect(reverbNode).connect(reverbOut).connect(analyser)
    dryBus.connect(analyser)

    musicBus = ctx.createGain()
    musicBus.gain.value = 0
    musicBus.connect(dryBus)

    sfxBus = ctx.createGain()
    sfxBus.gain.value = 1
    sfxBus.connect(dryBus)

    analyser.connect(compressor).connect(master).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

export function getAudioAnalyser() {
  return analyser
}

export function getCurrentTrackId() {
  return currentTrackId
}

function playFeltPiano(freq, volume = 0.16, dur = 2.6, pan = 0, destination = musicBus) {
  if (!ctx || !destination) return
  const t = ctx.currentTime

  const osc1 = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const osc3 = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const panner = ctx.createStereoPanner()
  panner.pan.value = Math.max(-0.85, Math.min(0.85, pan))

  osc1.type = 'triangle'
  osc2.type = 'sine'
  osc3.type = 'sine'
  osc1.frequency.setValueAtTime(freq, t)
  osc2.frequency.setValueAtTime(freq * 1.0018, t) // subtle unison warmth
  osc3.frequency.setValueAtTime(freq * 2.0, t)

  const g3 = ctx.createGain()
  g3.gain.value = 0.14

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(2600, freq * 3.8), t)
  filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.35), t + dur * 0.65)

  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.022)
  gain.gain.exponentialRampToValueAtTime(volume * 0.42, t + dur * 0.28)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)

  osc1.connect(filter)
  osc2.connect(filter)
  osc3.connect(g3).connect(filter)
  filter.connect(gain).connect(panner)

  panner.connect(destination)
  if (destination === musicBus) {
    const send = ctx.createGain()
    send.gain.value = 0.38
    panner.connect(send).connect(reverbSend)
    const dSend = ctx.createGain()
    dSend.gain.value = 0.24
    panner.connect(dSend).connect(delaySend)
  } else {
    panner.connect(reverbSend)
    panner.connect(delaySend)
  }

  osc1.start(t)
  osc2.start(t)
  osc3.start(t)
  osc1.stop(t + dur + 0.05)
  osc2.stop(t + dur + 0.05)
  osc3.stop(t + dur + 0.05)
}

function playStringPad(noteNames, durSec) {
  if (!ctx || !musicBus) return
  const t = ctx.currentTime
  noteNames.forEach((name, idx) => {
    const freq = NOTE_HZ[name]
    if (!freq) return
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const g = ctx.createGain()
    const p = ctx.createStereoPanner()
    p.pan.value = ((idx / Math.max(1, noteNames.length - 1)) - 0.5) * 0.7

    o1.type = 'sawtooth'
    o2.type = 'triangle'
    o1.frequency.setValueAtTime(freq, t)
    o2.frequency.setValueAtTime(freq * 1.0032, t)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(360, t)
    filter.frequency.linearRampToValueAtTime(760, t + durSec * 0.5)
    filter.frequency.linearRampToValueAtTime(340, t + durSec)

    const peak = 0.045 / Math.sqrt(noteNames.length)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + Math.min(1.6, durSec * 0.35))
    g.gain.linearRampToValueAtTime(peak * 0.75, t + durSec * 0.75)
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec + 0.4)

    o1.connect(filter)
    o2.connect(filter)
    filter.connect(g).connect(p)
    p.connect(musicBus)

    const rSend = ctx.createGain()
    rSend.gain.value = 0.45
    p.connect(rSend).connect(reverbSend)

    o1.start(t)
    o2.start(t)
    o1.stop(t + durSec + 0.45)
    o2.stop(t + durSec + 0.45)
  })
}

function playBassNote(noteName, durSec) {
  const freq = NOTE_HZ[noteName]
  if (!ctx || !musicBus || !freq) return
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const sub = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const g = ctx.createGain()

  osc.type = 'triangle'
  sub.type = 'sine'
  osc.frequency.setValueAtTime(freq, t)
  sub.frequency.setValueAtTime(freq, t)

  filter.type = 'lowpass'
  filter.frequency.value = 260

  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.14, t + 0.14)
  g.gain.exponentialRampToValueAtTime(0.0001, t + durSec)

  osc.connect(filter).connect(g)
  sub.connect(g)
  g.connect(musicBus)

  osc.start(t)
  sub.start(t)
  osc.stop(t + durSec + 0.05)
  sub.stop(t + durSec + 0.05)
}

function runMusicStep() {
  if (!isPlaying || !ctx) return
  const track = MUSIC_TRACKS.find((t) => t.id === currentTrackId) || MUSIC_TRACKS[0]
  const totalSteps = track.bars.length * track.stepsPerBar
  const pos = stepCount % totalSteps
  const barIdx = Math.floor(pos / track.stepsPerBar)
  const stepInBar = pos % track.stepsPerBar
  const bar = track.bars[barIdx]
  stepCount++

  const barDurSec = (track.stepMs * track.stepsPerBar) / 1000

  if (stepInBar === 0) {
    playStringPad(bar.pad, barDurSec)
    playBassNote(bar.bass, barDurSec * 0.96)
  }

  const melNote = bar.melody[stepInBar]
  if (melNote && NOTE_HZ[melNote]) {
    const humanVel = 0.14 + Math.random() * 0.035
    const pan = (Math.sin(stepCount * 0.7) * 0.35)
    playFeltPiano(NOTE_HZ[melNote], humanVel, 2.5, pan, musicBus)
  }

  const arpNote = bar.arp[stepInBar]
  if (arpNote && NOTE_HZ[arpNote]) {
    const arpPan = ((stepInBar / track.stepsPerBar) - 0.5) * 0.85
    playFeltPiano(NOTE_HZ[arpNote], 0.068, 1.7, arpPan, musicBus)
  }

  stepTimer = setTimeout(runMusicStep, track.stepMs)
}

export function setMusicTrack(trackId) {
  if (!MUSIC_TRACKS.some((t) => t.id === trackId)) return
  currentTrackId = trackId
  stepCount = 0
  if (isPlaying) {
    if (stepTimer) {
      clearTimeout(stepTimer)
      stepTimer = null
    }
    runMusicStep()
  }
}

export function setAmbientMusic(on) {
  const c = ensureAudio()
  if (!c) return
  isPlaying = Boolean(on)
  const t = c.currentTime
  musicBus.gain.cancelScheduledValues(t)
  musicBus.gain.setValueAtTime(musicBus.gain.value, t)
  musicBus.gain.linearRampToValueAtTime(on ? 0.85 : 0, t + 1.1)

  if (on) {
    if (!stepTimer) {
      stepCount = 0
      runMusicStep()
    }
  } else {
    if (stepTimer) {
      clearTimeout(stepTimer)
      stepTimer = null
    }
  }
}

export function playChime(noteIndexOrFreq = 0, volume = 0.2, duration = 2.2, pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const freq =
    noteIndexOrFreq > 40
      ? noteIndexOrFreq
      : PENTATONIC_HZ[((Math.round(noteIndexOrFreq) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length]
  playFeltPiano(freq, volume, duration, pan, sfxBus)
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
    g.gain.exponentialRampToValueAtTime(i === 0 ? 0.34 : 0.22, t + offset + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.24)
    osc.connect(g).connect(sfxBus)
    osc.start(t + offset)
    osc.stop(t + offset + 0.26)
  })
  playChime(5 + Math.floor(Math.random() * 4), 0.14, 2.0)
}

export function playSparkleBurst() {
  const c = ensureAudio()
  if (!c) return
  for (let i = 0; i < 6; i++) {
    setTimeout(() => {
      playChime(4 + i, 0.13, 1.8, (i / 5 - 0.5) * 1.1)
    }, i * 70)
  }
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
  osc.frequency.setValueAtTime(125, t)
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.28)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(0.24, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
  osc.connect(g).connect(p).connect(sfxBus)
  p.connect(reverbSend)
  osc.start(t)
  osc.stop(t + 0.38)

  const base = Math.floor(Math.random() * 5) + 4
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      playChime(base + i * 2, 0.1, 1.6, pan + (Math.random() - 0.5) * 0.4)
    }, 35 + i * 80)
  }
}
