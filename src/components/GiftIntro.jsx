import { useGiftStore } from '../store/giftStore'
import { ensureAudio, MUSIC_TRACKS, playSparkleBurst, setAmbientMusic } from '../audio/soundscape'

export default function GiftIntro() {
  const { recipientName, senderName, loveNote, musicTrack, setMusicTrack, set } = useGiftStore()

  const beginJourney = (withAudio) => {
    if (withAudio) {
      ensureAudio()
      setMusicTrack(musicTrack)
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

        {/* Track selector */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,205,225,0.68)', marginBottom: 8 }}>
            Soundtrack
          </div>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {MUSIC_TRACKS.map((t) => (
              <button
                key={t.id}
                onClick={() => setMusicTrack(t.id)}
                className="hg-pill"
                style={{
                  minHeight: 30,
                  padding: '0 11px',
                  fontSize: 11.5,
                  borderColor: musicTrack === t.id ? '#ff9ec0' : undefined,
                  background: musicTrack === t.id ? 'rgba(255, 95, 150, 0.25)' : undefined,
                }}
              >
                ♫ {t.title}
              </button>
            ))}
          </div>
        </div>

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
            ✎ Personalize names, proposal &amp; secret notes
          </button>
        </div>

        <div className="intro-credit">
          15 interactive WebGL worlds for Android &amp; desktop: 5 Creative Code Reels (01–05), 7 Interactive Surprises (06–12) &amp; 3 Proposal Reveals (13–15).
        </div>
      </div>
    </div>
  )
}
