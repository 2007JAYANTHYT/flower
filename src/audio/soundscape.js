// Clean, Musical Web Audio Engine for Flower Love U
// - Hardware-clock lookahead scheduling (ctx.currentTime) for zero rhythm jitter
// - Warm hall ConvolverNode reverb (NO off-tempo delay echoes)
// - Pure, warm acoustic/felt piano + silky string swells + music box voices
// - 3 harmonic, singable romantic tracks with zero dissonant clashes

let ctx = null
let master = null
let compressor = null
let analyser = null
let dryBus = null
let reverbNode = null
let reverbSend = null
let musicBus = null
let sfxBus = null

let isPlaying = false
let currentTrackId = 'nocturne'
let schedulerTimer = null
let nextStepTime = 0
let stepIndex = 0

export const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77,
  1174.66, 1318.51,
]

const NOTE_HZ = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66,
}

export const MUSIC_TRACKS = [
  {
    id: 'nocturne',
    title: 'Moonlight River',
    subtitle: 'Tender flowing piano & soft strings',
    stepSec: 0.42, // ~71 BPM eighth-note pulse
    stepsPerBar: 8,
    bars: [
      // Fmaj7: calm rising broken-chord left hand + singing high melody
      {
        pad: ['F3', 'C4', 'A4'],
        arp: ['F2', 'C3', 'A3', 'C4', 'F3', 'C4', 'A3', 'C3'],
        mel: ['A4', null, 'C5', null, 'E5', null, 'C5', null],
      },
      // C major
      {
        pad: ['E3', 'G3', 'C4'],
        arp: ['C2', 'G2', 'E3', 'G3', 'C4', 'G3', 'E3', 'G2'],
        mel: ['G4', null, 'C5', 'D5', 'E5', null, 'D5', null],
      },
      // G major
      {
        pad: ['D3', 'G3', 'B3'],
        arp: ['G2', 'D3', 'B3', 'D4', 'G3', 'D4', 'B3', 'D3'],
        mel: ['B4', null, 'D5', null, 'G5', null, 'D5', null],
      },
      // Am7
      {
        pad: ['A3', 'E4', 'C5'],
        arp: ['A2', 'E3', 'C4', 'E4', 'A3', 'E4', 'C4', 'E3'],
        mel: ['E5', null, 'C5', 'D5', 'E5', null, null, null],
      },
      // Fmaj7 (second phrase)
      {
        pad: ['F3', 'C4', 'A4'],
        arp: ['F2', 'C3', 'A3', 'C4', 'F3', 'C4', 'A3', 'C3'],
        mel: ['F5', null, 'E5', null, 'C5', null, 'A4', null],
      },
      // C major
      {
        pad: ['C3', 'G3', 'E4'],
        arp: ['C2', 'G2', 'E3', 'G3', 'C4', 'G3', 'E3', 'G2'],
        mel: ['G5', null, 'E5', null, 'C5', null, 'D5', null],
      },
      // Gsus4 -> G
      {
        pad: ['G3', 'D4', 'B4'],
        arp: ['G2', 'D3', 'B3', 'D4', 'G3', 'D4', 'B3', 'D3'],
        mel: ['D5', null, 'B4', null, 'A4', null, 'B4', null],
      },
      // Am -> resolve warmly
      {
        pad: ['A3', 'E4', 'C5'],
        arp: ['A2', 'E3', 'A3', 'C4', 'E4', null, null, null],
        mel: ['C5', null, null, null, 'A4', null, null, null],
      },
    ],
  },
  {
    id: 'sakura',
    title: 'Sakura Waltz',
    subtitle: '3/4 gentle music box & strings',
    stepSec: 0.36, // 3/4 waltz pulse
    stepsPerBar: 6,
    bars: [
      {
        pad: ['G3', 'B3', 'D4'],
        arp: ['G2', 'D3', 'B3', 'G3', 'B3', 'D3'],
        mel: ['B4', null, 'D5', null, 'G5', null],
      },
      {
        pad: ['Fs3', 'A3', 'D4'],
        arp: ['Fs2', 'D3', 'A3', 'D4', 'A3', 'D3'],
        mel: ['Fs5', null, 'E5', null, 'D5', null],
      },
      {
        pad: ['E3', 'G3', 'B3'],
        arp: ['E2', 'B2', 'G3', 'B3', 'E4', 'B3'],
        mel: ['G5', null, 'Fs5', null, 'E5', null],
      },
      {
        pad: ['C3', 'G3', 'E4'],
        arp: ['C3', 'G3', 'E4', 'C4', 'E4', 'G3'],
        mel: ['E5', null, 'D5', null, 'C5', null],
      },
      {
        pad: ['G3', 'B3', 'D4'],
        arp: ['G2', 'D3', 'B3', 'G3', 'B3', 'D3'],
        mel: ['B4', null, 'D5', null, 'G5', null],
      },
      {
        pad: ['D3', 'A3', 'Fs4'],
        arp: ['D2', 'A2', 'Fs3', 'A3', 'D4', 'A3'],
        mel: ['A5', null, 'G5', null, 'Fs5', null],
      },
      {
        pad: ['C3', 'E3', 'G3'],
        arp: ['C3', 'G3', 'E4', 'G3', 'D4', 'G3'],
        mel: ['E5', null, 'D5', null, 'B4', null],
      },
      {
        pad: ['G3', 'D4', 'G4'],
        arp: ['G2', 'D3', 'B3', 'D4', null, null],
        mel: ['G4', null, null, null, null, null],
      },
    ],
  },
  {
    id: 'midnight',
    title: 'Velvet Lullaby',
    subtitle: 'Slow peaceful piano & warm pad',
    stepSec: 0.54, // 55 BPM slow romantic pulse
    stepsPerBar: 8,
    bars: [
      {
        pad: ['D3', 'A3', 'Fs4'],
        arp: ['D2', 'A2', 'D3', 'Fs3', 'A3', 'Fs3', 'D3', 'A2'],
        mel: ['Fs5', null, null, 'E5', 'D5', null, 'A4', null],
      },
      {
        pad: ['Cs3', 'A3', 'E4'],
        arp: ['A2', 'E3', 'A3', 'Cs4', 'E4', 'Cs4', 'A3', 'E3'],
        mel: ['E5', null, null, 'D5', 'Cs5', null, 'A4', null],
      },
      {
        pad: ['B2', 'Fs3', 'D4'],
        arp: ['B2', 'Fs3', 'B3', 'D4', 'Fs4', 'D4', 'B3', 'Fs3'],
        mel: ['D5', null, 'E5', null, 'Fs5', null, 'D5', null],
      },
      {
        pad: ['G3', 'D4', 'B4'],
        arp: ['G2', 'D3', 'G3', 'B3', 'D4', 'B3', 'G3', 'D3'],
        mel: ['B4', null, 'D5', null, 'A4', null, null, null],
      },
    ],
  },
]

function buildWarmHallImpulse(audioCtx, seconds = 2.2, decay = 2.6) {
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
      lp = lp * 0.78 + white * 0.22
      data[i] = lp * env * 0.55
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
    compressor.threshold.value = -14
    compressor.knee.value = 18
    compressor.ratio.value = 2.5
    compressor.attack.value = 0.025
    compressor.release.value = 0.25

    master = ctx.createGain()
    master.gain.value = 0.92

    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.84

    dryBus = ctx.createGain()
    dryBus.gain.value = 0.9

    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.34
    reverbNode = ctx.createConvolver()
    reverbNode.buffer = buildWarmHallImpulse(ctx, 2.2, 2.6)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.55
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

// Pure, warm acoustic/felt piano tone scheduled at exact WebAudio hardware time
function schedulePiano(time, freq, volume = 0.14, dur = 2.2, pan = 0, dest = musicBus) {
  if (!ctx || !dest) return
  const o1 = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const o2g = ctx.createGain()
  const g = ctx.createGain()
  const p = ctx.createStereoPanner()
  p.pan.value = Math.max(-0.85, Math.min(0.85, pan))

  o1.type = 'sine'
  o2.type = 'sine'
  o1.frequency.setValueAtTime(freq, time)
  o2.frequency.setValueAtTime(freq * 2.0, time)

  // 2nd harmonic fades faster like a real felt piano hammer
  o2g.gain.setValueAtTime(0.24, time)
  o2g.gain.exponentialRampToValueAtTime(0.015, time + Math.min(0.55, dur * 0.35))

  g.gain.setValueAtTime(0.0001, time)
  g.gain.linearRampToValueAtTime(volume, time + 0.016)
  g.gain.exponentialRampToValueAtTime(volume * 0.45, time + dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  o1.connect(g)
  o2.connect(o2g).connect(g)
  g.connect(p)
  p.connect(dest)

  const wet = ctx.createGain()
  wet.gain.value = 0.32
  p.connect(wet).connect(reverbSend)

  o1.start(time)
  o2.start(time)
  o1.stop(time + dur + 0.04)
  o2.stop(time + dur + 0.04)
}

function scheduleWarmPad(time, noteNames, durSec) {
  if (!ctx || !musicBus) return
  noteNames.forEach((name, idx) => {
    const freq = NOTE_HZ[name]
    if (!freq) return
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    const g = ctx.createGain()
    const p = ctx.createStereoPanner()
    p.pan.value = ((idx / Math.max(1, noteNames.length - 1)) - 0.5) * 0.6

    o1.type = 'sine'
    o2.type = 'sine'
    o1.frequency.setValueAtTime(freq, time)
    o2.frequency.setValueAtTime(freq * 1.0015, time)

    const peak = 0.042 / Math.sqrt(noteNames.length)
    g.gain.setValueAtTime(0.0001, time)
    g.gain.linearRampToValueAtTime(peak, time + Math.min(1.1, durSec * 0.35))
    g.gain.linearRampToValueAtTime(peak * 0.72, time + durSec * 0.78)
    g.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.35)

    o1.connect(g)
    o2.connect(g)
    g.connect(p).connect(musicBus)

    const wet = ctx.createGain()
    wet.gain.value = 0.38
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
    scheduleWarmPad(time, bar.pad, track.stepSec * track.stepsPerBar)
  }

  const arpName = bar.arp[stepInBar]
  if (arpName && NOTE_HZ[arpName]) {
    const isDownbeat = stepInBar === 0
    schedulePiano(
      time,
      NOTE_HZ[arpName],
      isDownbeat ? 0.13 : 0.085,
      isDownbeat ? 2.6 : 1.7,
      ((stepInBar / track.stepsPerBar) - 0.5) * 0.4,
      musicBus
    )
  }

  const melName = bar.mel[stepInBar]
  if (melName && NOTE_HZ[melName]) {
    schedulePiano(time, NOTE_HZ[melName], 0.155, 2.5, 0.12, musicBus)
  }
}

function schedulerLoop() {
  if (!isPlaying || !ctx) return
  const track = MUSIC_TRACKS.find((t) => t.id === currentTrackId) || MUSIC_TRACKS[0]
  // Lookahead 160ms onto hardware Web Audio clock for rock-solid timing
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
  if (ctx) nextStepTime = ctx.currentTime + 0.05
}

export function setAmbientMusic(on) {
  const c = ensureAudio()
  if (!c) return
  isPlaying = Boolean(on)
  const t = c.currentTime
  musicBus.gain.cancelScheduledValues(t)
  musicBus.gain.setValueAtTime(musicBus.gain.value, t)
  musicBus.gain.linearRampToValueAtTime(on ? 0.9 : 0, t + 0.9)

  if (on) {
    if (!schedulerTimer) {
      stepIndex = 0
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

export function playChime(noteIndexOrFreq = 0, volume = 0.2, duration = 2.1, pan = 0) {
  const c = ensureAudio()
  if (!c) return
  const freq =
    noteIndexOrFreq > 40
      ? noteIndexOrFreq
      : PENTATONIC_HZ[((Math.round(noteIndexOrFreq) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length]
  schedulePiano(c.currentTime + 0.005, freq, volume, duration, pan, sfxBus)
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
    schedulePiano(base + i * 0.075, freq, 0.13, 1.9, (i / 5 - 0.5) * 0.9, sfxBus)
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
    schedulePiano(t + 0.04 + i * 0.08, freq, 0.1, 1.6, pan, sfxBus)
  })
}
