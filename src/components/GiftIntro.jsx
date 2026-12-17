import { useGiftStore } from '../store/giftStore'
import { ensureAudio, playSparkleBurst, setAmbientMusic } from '../audio/soundscape'

export default function GiftIntro() {
  const { recipientName, senderName, loveNote, set } = useGiftStore()

  const beginJourney = (withAudio) => {
    if (withAudio) {
      ensureAudio()
      setAmbientMusic(true)
      playSparkleBurst()
      set((s) => ({ soundOn: true, showIntro: false, playId: s.playId + 1 }))
    } else {
      set((s) => ({ showIntro: false, playId: s.playId + 1 }))
    }
  }

  return (
    <div className="intro-overlay">
      <div className="intro-card">
        <div className="intro-eyebrow">
          {recipientName?.trim() ? `A Coded Gift For ${recipientName.trim()}` : 'Flower Love U · Interactive Collection'}
        </div>
        <h1 className="intro-title">
          Flowers that <em>never wilt</em>
        </h1>
        <p className="intro-copy">
          {loveNote}
          {senderName?.trim() ? (
            <span style={{ display: 'block', marginTop: 8, color: '#ffb8d2', fontStyle: 'italic' }}>
              — With love, {senderName.trim()}
            </span>
          ) : null}
        </p>

        <div className="intro-actions">
          <button className="intro-btn-primary" onClick={() => beginJourney(true)}>
            ✦ Open Your First Surprise (with Music)
          </button>
          <button className="intro-btn-ghost" onClick={() => beginJourney(false)}>
            Enter Quietly
          </button>
        </div>

        <div style={{ marginTop: 18 }}>
          <button
            onClick={() => set({ personalizeOpen: true })}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255, 200, 222, 0.8)',
              fontSize: 12.5,
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            ✎ Personalize recipient name &amp; secret notes
          </button>
        </div>

        <div className="intro-credit">
          12 interactive WebGL worlds for mobile &amp; desktop: 5 Creative Code Reels by Arpita Tech AI (01–05) + 7 interactive surprises (06–12).
        </div>
      </div>
    </div>
  )
}
