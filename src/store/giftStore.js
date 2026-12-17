import { create } from 'zustand'
import { setMusicTrack as applyAudioTrack } from '../audio/soundscape'

export const EXPERIENCES = [
  // Original 5 Reels from Argupta99/creative-code-reels
  {
    id: 'love-words-flower',
    group: 'original',
    num: '01',
    title: 'The Language of Love',
    subtitle: '23,000 "I love you" sentences in 117 languages forming a blooming peony-rose',
    hint: 'Watch the bloom unfold (~30s), then drag to orbit · R to replay',
    accent: '#ff7aa8',
  },
  {
    id: 'her-garden',
    group: 'original',
    num: '02',
    title: 'Her Garden',
    subtitle: 'Golden hour turns to moonlit night while fireflies spell a secret in the sky',
    hint: 'Switch between Nightfall Story & Free Walk · tap any flower',
    accent: '#ffd27d',
  },
  {
    id: 'particle-rose-bouquet',
    group: 'original',
    num: '03',
    title: '36-Rose Bouquet',
    subtitle: '36 red roses made of 460,000 GLSL particles blooming across four concentric rings',
    hint: 'Space pause · R replay · toggle Portrait / Widescreen',
    accent: '#ff3b5c',
  },
  {
    id: 'love-heart-td',
    group: 'original',
    num: '04',
    title: '4,000 Birds → Love Heart',
    subtitle: 'Wireframe boids dissolve into 460k particles building a 117-language 3D heart',
    hint: 'Space pause · R replay · drag to watch the flow field',
    accent: '#ff2a43',
  },
  {
    id: 'code-sakura',
    group: 'original',
    num: '05',
    title: 'Code Sakura',
    subtitle: 'Recursive cherry tree growing from glowing code skeleton to falling pink petals',
    hint: 'Drag to orbit · scroll to zoom · R replay · Space pause',
    accent: '#ff8fb8',
  },

  // 5 Brand-New Interactive Surprises
  {
    id: 'wish-lantern-sky',
    group: 'surprise',
    num: '06',
    title: 'Wish Lantern Sky',
    subtitle: 'Morphing constellation sky & midnight lake where every click releases a glowing wish',
    hint: 'Click the water or sky to release a wish lantern · type your own wish below',
    accent: '#ffb65c',
  },
  {
    id: 'crystal-aurora-rose',
    group: 'surprise',
    num: '07',
    title: 'Crystal Aurora Rose',
    subtitle: 'Iridescent glass rose inside a northern-lights vortex with a beating heart pulse',
    hint: 'Move cursor for stardust ripples · click the rose heart to shift worlds',
    accent: '#7bf2ff',
  },
  {
    id: 'origami-love-letter',
    group: 'surprise',
    num: '08',
    title: 'Secret Wax-Sealed Lotus',
    subtitle: 'Break the golden wax seal to unfold a 3D origami lotus with 12 hidden love petals',
    hint: 'Click the wax seal to open · click any lotus petal to read its secret',
    accent: '#f4b6c2',
  },
  {
    id: 'soundgarden-symphony',
    group: 'surprise',
    num: '09',
    title: 'Soundgarden Symphony',
    subtitle: 'Procedural music box & crystal bell petals spawning real-time blooming light ponds',
    hint: 'Click any glowing bell petal to play music · pick a melody or improvise',
    accent: '#c59bff',
  },
  {
    id: 'infinity-fireworks',
    group: 'surprise',
    num: '10',
    title: 'Infinity & Skyworks Finale',
    subtitle: '26,000-particle Möbius infinity ribbon & interactive botanical fireworks',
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
    subtitle: 'Swirling rose-gold spiral galaxy cradling a heart that reveals starlight promises',
    hint: 'Drag to orbit the galaxy · tap the Crystal Heart to draw a promise',
    accent: '#9bd8ff',
  },

  // 3 Distinct Proposal Surprises (13-15)
  {
    id: 'velvet-ring-proposal',
    group: 'proposal',
    num: '13',
    title: 'Velvet Ring Box Proposal',
    subtitle: 'Luxurious 3D crimson velvet box opening to reveal a sparkling diamond solitaire ring',
    hint: 'Tap the velvet box to open · respond to the proposal question',
    accent: '#ffd49b',
  },
  {
    id: 'skywriting-proposal',
    group: 'proposal',
    num: '14',
    title: 'Skywriting Star Proposal',
    subtitle: 'Thousands of glowing stars & fireflies spell your proposal across a moonlit ocean',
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

export const DEFAULT_PETAL_MESSAGES = [
  'The quiet way you make ordinary days feel like poetry.',
  'How your laugh rearranges the gravity of an entire room.',
  'Every small kindness you give without anyone watching.',
  'The warmth in your eyes when you talk about things you love.',
  'That even in silence, being beside you feels like home.',
  'Your courage to keep blooming through every season.',
  'The way time softens and slows down whenever you smile.',
  'Every adventure — big or tiny — that still waits for us.',
  'How you notice beauty in places everyone else walks past.',
  'That out of 117 languages, none quite holds how much you mean.',
  'Every memory we have made, and every tomorrow yet unwritten.',
  'Simply you — exactly as you are, always.',
]

function readInitialFromUrl() {
  if (typeof window === 'undefined') {
    return { to: '', from: '', note: '', proposal: 'Will you marry me?', startId: EXPERIENCES[0].id, hasStartParam: false }
  }
  const q = new URLSearchParams(window.location.search)
  const s = q.get('s')
  const valid = EXPERIENCES.some((e) => e.id === s)
  return {
    to: (q.get('to') || '').slice(0, 32),
    from: (q.get('from') || '').slice(0, 32),
    note: (q.get('note') || '').slice(0, 260),
    proposal: (q.get('proposal') || 'Will you marry me?').slice(0, 80),
    startId: valid ? s : EXPERIENCES[0].id,
    hasStartParam: valid || q.has('skipIntro'),
  }
}

const init = readInitialFromUrl()

export const useGiftStore = create((set, get) => ({
  activeId: init.startId,
  showIntro: !init.hasStartParam,
  recipientName: init.to,
  senderName: init.from,
  loveNote:
    init.note ||
    'I wanted to give you flowers that never wilt — written in shaders, starlight, and a hundred languages of love.',
  proposalQuestion: init.proposal,
  petalMessages: DEFAULT_PETAL_MESSAGES,
  soundOn: false,
  musicTrack: 'nocturne',
  paused: false,
  playId: 0,
  uiHidden: false,
  personalizeOpen: false,
  infoOpen: false,

  setActiveId: (id) => set({ activeId: id, paused: false, showIntro: false }),
  setMusicTrack: (trackId) => {
    applyAudioTrack(trackId)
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
  updatePetalMessage: (index, text) =>
    set((s) => {
      const next = [...s.petalMessages]
      next[index] = text
      return { petalMessages: next }
    }),
  buildShareUrl: () => {
    const { recipientName, senderName, loveNote, proposalQuestion, activeId } = get()
    const url = new URL(window.location.href.split('?')[0])
    if (recipientName.trim()) url.searchParams.set('to', recipientName.trim())
    if (senderName.trim()) url.searchParams.set('from', senderName.trim())
    if (loveNote.trim()) url.searchParams.set('note', loveNote.trim())
    if (proposalQuestion.trim() && proposalQuestion.trim() !== 'Will you marry me?') {
      url.searchParams.set('proposal', proposalQuestion.trim())
    }
    url.searchParams.set('s', activeId)
    return url.toString()
  },
}))
