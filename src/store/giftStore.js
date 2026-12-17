import { create } from 'zustand'
import { setAmbientMusic, setMusicTrack as applyAudioTrack } from '../audio/soundscape'
import { pauseYouTubeBgm, playYouTubeBgm } from '../components/YouTubeBgmPlayer'

export const RECIPIENT = {
  name: 'Prasanna',
  loveNote:
    'I wanted to give you flowers that never wilt, Maa — written in shaders, starlight, and a hundred languages of love.',
  proposalQuestion: 'Will you marry me?',
}

export const PETAL_MESSAGES = [
  'Prasanna, the quiet way you make ordinary days feel like poetry.',
  'Maa, how your laugh rearranges the gravity of an entire room.',
  'Nanna, every small kindness you give without anyone watching.',
  'My cute Pandi Pilla, the warmth in your eyes when you talk about things you love.',
  'That even in silence, being beside you feels like home.',
  'Your courage and grace to keep blooming through every season.',
  'The way time softens and slows down whenever you smile, Maa.',
  'Every adventure — big or tiny — that still waits for us, Nanna.',
  'How you notice beauty in places everyone else walks past, my cute Pandi Pilla.',
  'Out of 117 languages, none quite holds how deeply I love you, Prasanna.',
  'Every memory we have made, and every tomorrow yet unwritten.',
  'Simply you — always my cute Pandi Pilla.',
]

export const EXPERIENCES = [
  // Original 5 Reels from Argupta99/creative-code-reels
  {
    id: 'love-words-flower',
    group: 'original',
    num: '01',
    title: 'The Language of Love',
    subtitle: '23,000 "I love you" sentences in 117 languages forming a peony-rose for Prasanna',
    hint: 'Watch the bloom unfold (~30s), then drag to orbit · tap ↻ to replay',
    accent: '#ff7aa8',
  },
  {
    id: 'her-garden',
    group: 'original',
    num: '02',
    title: 'Her Garden',
    subtitle: 'Golden hour turns to moonlit night while fireflies spell "for Prasanna" in the sky',
    hint: 'Switch between Nightfall Story & Free Walk · tap any flower',
    accent: '#ffd27d',
  },
  {
    id: 'particle-rose-bouquet',
    group: 'original',
    num: '03',
    title: '36-Rose Bouquet',
    subtitle: '36 red roses made of GLSL particles blooming across four concentric rings',
    hint: 'Watch the bouquet bloom · toggle Pause or Replay below',
    accent: '#ff3b5c',
  },
  {
    id: 'love-heart-td',
    group: 'original',
    num: '04',
    title: 'Birds → Love Heart',
    subtitle: 'Wireframe boids dissolve into particles building a 117-language 3D heart for Prasanna',
    hint: 'Pause or Replay anytime from the dock below',
    accent: '#ff2a43',
  },
  {
    id: 'code-sakura',
    group: 'original',
    num: '05',
    title: 'Code Sakura',
    subtitle: 'Recursive cherry tree growing from glowing code skeleton to falling pink petals',
    hint: 'Drag to rotate · pinch/scroll to zoom',
    accent: '#ff8fb8',
  },

  // 7 Interactive Surprises (06-12)
  {
    id: 'wish-lantern-sky',
    group: 'surprise',
    num: '06',
    title: 'Wish Lantern Sky',
    subtitle: 'Midnight lake & morphing constellations where every tap releases a glowing wish',
    hint: 'Tap the water or sky to release a wish lantern · type a wish below',
    accent: '#ffb65c',
  },
  {
    id: 'crystal-aurora-rose',
    group: 'surprise',
    num: '07',
    title: 'Crystal Aurora Rose',
    subtitle: 'Iridescent glass rose inside a northern-lights vortex with a beating heart pulse',
    hint: 'Move across the stardust · tap the rose heart to shift worlds',
    accent: '#7bf2ff',
  },
  {
    id: 'origami-love-letter',
    group: 'surprise',
    num: '08',
    title: 'Secret Wax-Sealed Lotus',
    subtitle: 'Break the wax seal to unfold a 3D origami lotus with 12 hidden notes for Prasanna',
    hint: 'Tap the wax seal to open · tap any lotus petal to read its secret',
    accent: '#f4b6c2',
  },
  {
    id: 'soundgarden-symphony',
    group: 'surprise',
    num: '09',
    title: 'Soundgarden Symphony',
    subtitle: 'Music box & crystal bell petals spawning real-time blooming light ponds',
    hint: 'Tap any glowing bell petal to play music · pick a melody or improvise',
    accent: '#c59bff',
  },
  {
    id: 'infinity-fireworks',
    group: 'surprise',
    num: '10',
    title: 'Infinity & Skyworks',
    subtitle: 'Möbius infinity ribbon & interactive botanical fireworks in the night sky',
    hint: 'Tap anywhere in the sky to launch peony, heart & willow fireworks',
    accent: '#ff6d94',
  },
  {
    id: 'touch-bloom-meadow',
    group: 'surprise',
    num: '11',
    title: 'Touch-to-Bloom Garden',
    subtitle: 'Tap or drag across the dark mirror pond to sprout glowing 3D flowers anywhere',
    hint: 'Touch & drag to paint blooming flowers · tap Bouquet Shower for a ring',
    accent: '#ff96c5',
  },
  {
    id: 'galaxy-heart-oracle',
    group: 'surprise',
    num: '12',
    title: 'Galaxy Heart Oracle',
    subtitle: 'Swirling rose-gold spiral galaxy cradling a heart with starlight promises for Maa',
    hint: 'Drag to orbit the galaxy · tap the Crystal Heart to draw a promise',
    accent: '#9bd8ff',
  },

  // 3 Proposal Surprises (13-15)
  {
    id: 'velvet-ring-proposal',
    group: 'proposal',
    num: '13',
    title: 'Velvet Ring Box Proposal',
    subtitle: 'Luxurious 3D crimson velvet box opening to reveal a sparkling diamond solitaire ring',
    hint: 'Tap the velvet box to open · for Prasanna',
    accent: '#ffd49b',
  },
  {
    id: 'skywriting-proposal',
    group: 'proposal',
    num: '14',
    title: 'Skywriting Star Proposal',
    subtitle: 'Thousands of glowing stars & fireflies spell a proposal for Prasanna over the ocean',
    hint: 'Tap Gather / Scatter · say Yes under the stars',
    accent: '#ff8ec7',
  },
  {
    id: 'memory-proposal-path',
    group: 'proposal',
    num: '15',
    title: 'Memory Path → Forever',
    subtitle: 'Walk a luminous 3D path of floating rose orbs rising toward a twin-heart archway',
    hint: 'Tap Next Step Together to climb to the proposal summit',
    accent: '#ffb5d8',
  },
]

function readInitialId() {
  if (typeof window === 'undefined') return { startId: EXPERIENCES[0].id, hasStartParam: false }
  const q = new URLSearchParams(window.location.search)
  const s = q.get('s')
  const valid = EXPERIENCES.some((e) => e.id === s)
  return {
    startId: valid ? s : EXPERIENCES[0].id,
    hasStartParam: valid || q.has('skipIntro'),
  }
}

const init = readInitialId()

export const useGiftStore = create((set, get) => ({
  activeId: init.startId,
  showIntro: !init.hasStartParam,
  recipientName: RECIPIENT.name,
  nicknames: RECIPIENT.nicknames,
  loveNote: RECIPIENT.loveNote,
  proposalQuestion: RECIPIENT.proposalQuestion,
  petalMessages: PETAL_MESSAGES,
  soundOn: false,
  musicTrack: 'youtube',
  paused: false,
  playId: 0,
  uiHidden: false,

  setActiveId: (id) => set({ activeId: id, paused: false, showIntro: false }),
  setMusicTrack: (trackId) => {
    if (trackId === 'youtube') {
      setAmbientMusic(false)
      if (get().soundOn) playYouTubeBgm()
    } else {
      pauseYouTubeBgm()
      applyAudioTrack(trackId)
      if (get().soundOn) setAmbientMusic(true)
    }
    set({ musicTrack: trackId })
  },
  nextExperience: () => {
    const idx = EXPERIENCES.findIndex((e) => e.id === get().activeId)
    const next = EXPERIENCES[(idx + 1) % EXPERIENCES.length]
    set({ activeId: next.id, paused: false, showIntro: false })
  },
  prevExperience: () => {
    const idx = EXPERIENCES.findIndex((e) => e.id === get().activeId)
    const prev = EXPERIENCES[(idx - 1 + EXPERIENCES.length) % EXPERIENCES.length]
    set({ activeId: prev.id, paused: false, showIntro: false })
  },
  replay: () => set((s) => ({ playId: s.playId + 1, paused: false })),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  set: (patch) => set(patch),
}))
