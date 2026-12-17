// Pure Telugu Romantic Love BGM Engine for Flower Love U (For Prasanna)
// - Expressive Bansuri Flute with gamaka/meend pitch glides, delayed vibrato & breath warmth
// - Nylon Acoustic Guitar / Santoor pluck accompaniment + Soft Tanpura string pad
// - Hardware-clock Web Audio lookahead scheduling (zero rhythm jitter on Android & Desktop)
// - 3 Telugu Love Moods: Mohanam Flute Love, Kalyani Guitar & Violin, Pandi Night Lullaby

let ctx = null
let master = null
let compressor = null
let analyser = null
let dryBus = null
let reverbNode = null
let reverbSend = null
let musicBus = null
let sfxBus = null
let breathNoiseBuf = null

let isPlaying = false
let currentTrackId = 'mohanam'
let schedulerTimer = null
let nextStepTime = 0
let stepIndex = 0
let lastLeadFreq = null

// Mohanam pentatonic across 2 octaves (D E F# A B) — every interactive tap blends with Telugu love BGMs
export const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77,
  1174.66, 1318.51,
]

const NOTE_HZ = {
  D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
  D6: 1174.66,
}

export const MUSIC_TRACKS = [
  {
    id: 'mohanam',
    title: 'Prasanna · Flute Love BGM',
    subtitle: 'Mohanam raga bansuri & acoustic strings',
    leadInstrument: 'flute',
    stepSec: 0.38,
    stepsPerBar: 8,
    // Classic soothing Telugu cinema Mohanam love phrase: Sa Ri Ga Pa Dha Sa
    bars: [
      {
        pad: ['D3', 'A3', 'Fs4'],
        pluck: ['D2', 'A2', 'D3', 'Fs3', 'A3', 'Fs3', 'D3', 'A2'],
        lead: ['Fs5', null, 'E5', 'D5', 'E5', null, 'Fs5', 'A5'],
        leadDur: [0.85, 0, 0.45, 0.55, 0.85, 0, 0.45, 1.3],
      },
      {
        pad: ['B2', 'Fs3', 'D4'],
        pluck: ['B2', 'Fs3', 'B3', 'D4', 'Fs4', 'D4', 'B3', 'Fs3'],
        lead: [null, null, 'B5', 'A5', 'Fs5', null, 'E5', 'D5'],
        leadDur: [0, 0, 0.5, 0.5, 0.9, 0, 0.5, 1.2],
      },
      {
        pad: ['G2', 'D3', 'B3'],
        pluck: ['G2', 'D3', 'G3', 'B3', 'D4', 'B3', 'G3', 'D3'],
        lead: ['E5', null, 'Fs5', 'A5', 'B5', null, 'A5', 'Fs5'],
        leadDur: [0.8, 0, 0.45, 0.5, 0.95, 0, 0.5, 1.1],
      },
      {
        pad: ['A2', 'E3', 'A3'],
        pluck: ['A2', 'E3', 'A3', 'D4', 'E4', 'D4', 'A3', 'E3'],
        lead: ['E5', null, null, 'D5', 'A4', null, null, null],
        leadDur: [1.1, 0, 0, 0.8, 1.4, 0, 0, 0],
      },
      // Second answering phrase (higher tender soar)
      {
        pad: ['D3', 'A3', 'Fs4'],
        pluck: ['D2', 'A2', 'D3', 'Fs3', 'A3', 'Fs3', 'D3', 'A2'],
        lead: ['A5', null, 'B5', 'D6', 'B5', null, 'A5', 'Fs5'],
        leadDur: [0.85, 0, 0.45, 0.8, 0.8, 0, 0.45, 1.1],
      },
      {
        pad: ['B2', 'Fs3', 'D4'],
        pluck: ['B2', 'Fs3', 'B3', 'D4', 'Fs4', 'D4', 'B3', 'Fs3'],
        lead: ['E5', null, 'Fs5', 'E5', 'D5', null, 'B4', null],
        leadDur: [0.8, 0, 0.45, 0.5, 0.9, 0, 1.2, 0],
      },
      {
        pad: ['G2', 'D3', 'B3'],
        pluck: ['G2', 'D3', 'G3', 'B3', 'D4', 'B3', 'G3', 'D3'],
        lead: ['D5', null, 'E5', 'Fs5', 'A5', null, 'Fs5', 'E5'],
        leadDur: [0.8, 0, 0.45, 0.5, 0.9, 0, 0.5, 1.1],
      },
      {
        pad: ['D3', 'A3', 'D4'],
        pluck: ['D2', 'A2', 'D3', 'Fs3', 'A3', null, null, null],
        lead: ['D5', null, null, null, null, null, null, null],
        leadDur: [2.2, 0, 0, 0, 0, 0, 0, 0],
      },
    ],
  },
  {
    id: 'kalyani',
    title: 'Maa · Guitar & Violin BGM',
    subtitle: 'Kalyani raga acoustic guitar & solo violin',
    leadInstrument: 'violin',
    stepSec: 0.4,
    stepsPerBar: 8,
    bars: [
      {
        pad: ['G2', 'D3', 'B3'],
        pluck: ['G2', 'D3', 'G3', 'B3', 'D4', 'B3', 'G3', 'D3'],
        lead: ['B4', null, 'D5', 'E5', 'Fs5', null, 'G5', null],
        leadDur: [0.8, 0, 0.45, 0.45, 0.9, 0, 1.2, 0],
      },
      {
        pad: ['Fs2', 'D3', 'A3'],
        pluck: ['Fs2', 'D3', 'A3', 'D4', 'Fs4', 'D4', 'A3', 'D3'],
        lead: ['A5', null, 'G5', 'Fs5', 'E5', null, 'D5', null],
        leadDur: [0.85, 0, 0.45, 0.5, 0.85, 0, 1.2, 0],
      },
      {
        pad: ['E2', 'B2', 'G3'],
        pluck: ['E2', 'B2', 'E3', 'G3', 'B3', 'G3', 'E3', 'B2'],
        lead: ['E5', null, 'Fs5', 'G5', 'B5', null, 'A5', 'G5'],
        leadDur: [0.8, 0, 0.45, 0.5, 0.9, 0, 0.5, 1.0],
      },
      {
        pad: ['C3', 'G3', 'E4'],
        pluck: ['C3', 'G3', 'C4', 'E4', 'G4', 'E4', 'C4', 'G3'],
        lead: ['Fs5', null, 'E5', null, 'D5', null, null, null],
        leadDur: [0.85, 0, 0.85, 0, 1.5, 0, 0, 0],
      },
      {
        pad: ['G2', 'D3', 'B3'],
        pluck: ['G2', 'D3', 'G3', 'B3', 'D4', 'B3', 'G3', 'D3'],
        lead: ['D5', null, 'G5', 'A5', 'B5', null, 'A5', 'G5'],
        leadDur: [0.8, 0, 0.45, 0.45, 0.95, 0, 0.5, 0.95],
      },
      {
        pad: ['D3', 'A3', 'Fs4'],
        pluck: ['D2', 'A2', 'D3', 'Fs3', 'A3', 'Fs3', 'D3', 'A2'],
        lead: ['Fs5', null, 'G5', 'Fs5', 'E5', null, 'D5', null],
        leadDur: [0.8, 0, 0.45, 0.45, 0.9, 0, 1.3, 0],
      },
    ],
  },
  {
    id: 'pandi',
    title: 'Pandi Pilla · Midnight Lullaby',
    subtitle: 'Slow dreamy flute & warm tanpura drone',
    leadInstrument: 'flute',
    stepSec: 0.48,
    stepsPerBar: 8,
    bars: [
      {
        pad: ['F2', 'C3', 'A3'],
        pluck: ['F2', 'C3', 'F3', 'A3', 'C4', 'A3', 'F3', 'C3'],
        lead: ['A4', null, 'C5', null, 'D5', null, 'C5', null],
        leadDur: [0.95, 0, 0.95, 0, 1.1, 0, 1.1, 0],
      },
      {
        pad: ['D2', 'A2', 'F3'],
        pluck: ['D2', 'A2', 'D3', 'F3', 'A3', 'F3', 'D3', 'A2'],
        lead: ['F5', null, 'D5', null, 'C5', null, 'A4', null],
        leadDur: [1.0, 0, 0.95, 0, 1.0, 0, 1.3, 0],
      },
      {
        pad: ['G2', 'D3', 'A3'],
        pluck: ['G2', 'D3', 'G3', 'A3', 'D4', 'A3', 'G3', 'D3'],
        lead: ['G4', null, 'A4', null, 'C5', null, 'D5', null],
        leadDur: [0.95, 0, 0.95, 0, 1.0, 0, 1.3, 0],
      },
      {
        pad: ['F2', 'C3', 'A3'],
        pluck: ['F2', 'C3', 'F3', 'A3', 'C4', null, null, null],
        lead: ['C5', null, null, null, 'A4', null, null, null],
        leadDur: [1.8, 0, 0, 0, 2.0, 0, 0, 0],
      },
    ],
  },
]

function buildWarmHallImpulse(audioCtx, seconds = 2.4, decay = 2.5) {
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
      data[i] = lp * env * 0.55
    }
  }
  return buf
}

function buildBreathNoise(audioCtx) {
  const len = audioCtx.sampleRate * 2
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate)
  const data = buf.getChannelData(0)
  let lp = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    lp = lp * 0.85 + w * 0.15
    data[i] = lp * 2.5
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
    compressor.threshold.value = -14
    compressor.knee.value = 18
    compressor.ratio.value = 2.5
    compressor.attack.value = 0.025
    compressor.release.value = 0.25

    master = ctx.createGain()
    master.gain.value = 0.94

    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.84

    dryBus = ctx.createGain()
    dryBus.gain.value = 0.88

    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.36
    reverbNode = ctx.createConvolver()
    reverbNode.buffer = buildWarmHallImpulse(ctx, 2.4, 2.5)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.62
    reverbSend.connect(reverbNode).connect(reverbOut).connect(analyser)

    breathNoiseBuf = buildBreathNoise(ctx)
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

// Expressive Bansuri / Flute voice with soft meend glide, breath air & delayed vibrato
function scheduleBansuriNote(time, freq, dur = 1.0, volume = 0.17, mode = 'flute') {
  if (!ctx || !musicBus) return
  const startFreq = lastLeadFreq && Math.abs(lastLeadFreq - freq) < freq * 0.6 ? lastLeadFreq : freq
  lastLeadFreq = freq

  const osc = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const o2g = ctx.createGain()
  const vib = ctx.createOscillator()
  const vibG = ctx.createGain()
  const g = ctx.createGain()
  const pan = ctx.createStereoPanner()
  pan.pan.value = 0.08

  if (mode === 'violin') {
    osc.type = 'triangle'
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2.0, time)
    o2g.gain.value = 0.28
  } else {
    osc.type = 'sine'
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2.0, time)
    o2g.gain.value = 0.14
  }

  // Smooth Indian meend glide from previous note into current note
  osc.frequency.setValueAtTime(startFreq, time)
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.065)

  // Gentle vibrato blooming after initial attack
  vib.frequency.value = mode === 'violin' ? 5.6 : 4.9
  vibG.gain.setValueAtTime(0, time)
  vibG.gain.linearRampToValueAtTime(freq * 0.0085, time + Math.min(0.28, dur * 0.45))
  vib.connect(vibG).connect(osc.frequency)

  // Soft breath air layer for bansuri flute
  let breathSrc = null
  if (mode === 'flute' && breathNoiseBuf) {
    breathSrc = ctx.createBufferSource()
    breathSrc.buffer = breathNoiseBuf
    breathSrc.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = freq * 1.15
    bp.Q.value = 3.2
    const bg = ctx.createGain()
    bg.gain.setValueAtTime(0.0001, time)
    bg.gain.linearRampToValueAtTime(0.018, time + 0.07)
    bg.gain.exponentialRampToValueAtTime(0.0001, time + dur)
    breathSrc.connect(bp).connect(bg).connect(pan)
    breathSrc.start(time)
    breathSrc.stop(time + dur + 0.05)
  }

  const atk = Math.min(0.11, dur * 0.25)
  g.gain.setValueAtTime(0.0001, time)
  g.gain.linearRampToValueAtTime(volume, time + atk)
  g.gain.setValueAtTime(volume * 0.9, time + dur * 0.7)
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.14)

  osc.connect(g)
  osc2.connect(o2g).connect(g)
  g.connect(pan).connect(musicBus)

  const wet = ctx.createGain()
  wet.gain.value = 0.48
  pan.connect(wet).connect(reverbSend)

  osc.start(time)
  osc2.start(time)
  vib.start(time)
  osc.stop(time + dur + 0.18)
  osc2.stop(time + dur + 0.18)
  vib.stop(time + dur + 0.18)
}

// Warm Acoustic Guitar / Santoor pluck
function schedulePluck(time, freq, volume = 0.095, dur = 1.6, panVal = -0.15, dest = musicBus) {
  if (!ctx || !dest) return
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
  filter.connect(g).connect(p).connect(dest)

  const wet = ctx.createGain()
  wet.gain.value = 0.28
  p.connect(wet).connect(reverbSend)

  o1.start(time)
  o2.start(time)
  o1.stop(time + dur + 0.04)
  o2.stop(time + dur + 0.04)
}

// Soft Tanpura / Warm Strings Pad
function scheduleTanpuraPad(time, noteNames, durSec) {
  if (!ctx || !musicBus) return
  noteNames.forEach((name, idx) => {
    const freq = NOTE_HZ[name]
    if (!freq) return
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    const g = ctx.createGain()
    const p = ctx.createStereoPanner()
    p.pan.value = ((idx / Math.max(1, noteNames.length - 1)) - 0.5) * 0.55

    o1.type = 'sine'
    o2.type = 'sine'
    o1.frequency.setValueAtTime(freq, time)
    o2.frequency.setValueAtTime(freq * 1.0012, time)

    const peak = 0.036 / Math.sqrt(noteNames.length)
    g.gain.setValueAtTime(0.0001, time)
    g.gain.linearRampToValueAtTime(peak, time + Math.min(1.0, durSec * 0.35))
    g.gain.linearRampToValueAtTime(peak * 0.72, time + durSec * 0.78)
    g.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.35)

    o1.connect(g)
    o2.connect(g)
    g.connect(p).connect(musicBus)

    const wet = ctx.createGain()
    wet.gain.value = 0.35
    p.connect(wet).connect(reverbSend)

    o1.start(time)
    o2.start(time)
    o1.stop(time + durSec + 0.4)
    o2.stop(time + durSec + 0.4)
  })
}

function scheduleStep(track, idx, time) {
  const totalSteps = track.bars.length * track.stepsPerBar
  const pos = idx % totalSteps
  const barIdx = Math.floor(pos / track.stepsPerBar)
  const stepInBar = pos % track.stepsPerBar
  const bar = track.bars[barIdx]

  if (stepInBar === 0) {
    scheduleTanpuraPad(time, bar.pad, track.stepSec * track.stepsPerBar)
  }

  const pluckName = bar.pluck[stepInBar]
  if (pluckName && NOTE_HZ[pluckName]) {
    const downbeat = stepInBar === 0
    schedulePluck(
      time,
      NOTE_HZ[pluckName],
      downbeat ? 0.115 : 0.072,
      downbeat ? 2.2 : 1.3,
      ((stepInBar / track.stepsPerBar) - 0.5) * 0.35 - 0.1,
      musicBus
    )
  }

  const leadName = bar.lead[stepInBar]
  if (leadName && NOTE_HZ[leadName]) {
    const dur = bar.leadDur?.[stepInBar] || 0.9
    scheduleBansuriNote(time, NOTE_HZ[leadName], dur, 0.16, track.leadInstrument)
  }
}

function schedulerLoop() {
  if (!isPlaying || !ctx) return
  const track = MUSIC_TRACKS.find((t) => t.id === currentTrackId) || MUSIC_TRACKS[0]
  while (nextStepTime < ctx.currentTime + 0.16) {
    scheduleStep(track, stepIndex, nextStepTime)
    nextStepTime += track.stepSec
    stepIndex++
  }
  schedulerTimer = setTimeout(schedulerLoop, 45)
}

export function setMusicTrack(trackId) {
  if (!MUSIC_TRACKS.some((t) => t.id === trackId)) return
  currentTrackId = trackId
  stepIndex = 0
  lastLeadFreq = null
  if (ctx) nextStepTime = ctx.currentTime + 0.05
}

export function setAmbientMusic(on) {
  const c = ensureAudio()
  if (!c) return
  isPlaying = Boolean(on)
  const t = c.currentTime
  musicBus.gain.cancelScheduledValues(t)
  musicBus.gain.setValueAtTime(musicBus.gain.value, t)
  musicBus.gain.linearRampToValueAtTime(on ? 0.92 : 0, t + 0.9)

  if (on) {
    if (!schedulerTimer) {
      stepIndex = 0
      lastLeadFreq = null
      nextStepTime = c.currentTime + 0.06
      schedulerLoop()
    }
  } else {
    if (schedulerTimer) {
      clearTimeout(schedulerTimer)
      schedulerTimer = null
    }
  }
}

export function playChime(noteIndexOrFreq = 0, volume = 0.18, duration = 2.0, pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const freq =
    noteIndexOrFreq > 40
      ? noteIndexOrFreq
      : PENTATONIC_HZ[((Math.round(noteIndexOrFreq) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length]
  schedulePluck(c.currentTime + 0.005, freq, volume, duration, pan, sfxBus)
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
    schedulePluck(base + i * 0.075, freq, 0.12, 1.8, (i / 5 - 0.5) * 0.85, sfxBus)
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
    schedulePluck(t + 0.04 + i * 0.08, freq, 0.1, 1.5, pan, sfxBus)
  })
}
