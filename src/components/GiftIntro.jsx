import { useGiftStore } from '../store/giftStore'
import { ensureAudio, MUSIC_TRACKS, playSparkleBurst, setAmbientMusic } from '../audio/soundscape'
import { pauseYouTubeBgm, playYouTubeBgm, YT_BGM_TITLE } from './YouTubeBgmPlayer'

export default function GiftIntro() {
  const { loveNote, musicTrack, setMusicTrack, set } = useGiftStore()

  const beginJourney = (withAudio) => {
    if (withAudio) {
      ensureAudio()
      playSparkleBurst()
      if (musicTrack === 'youtube') {
        setAmbientMusic(false)
        playYouTubeBgm()
      } else {
        pauseYouTubeBgm()
        setAmbientMusic(true)
      }
      set((s) => ({ soundOn: true, showIntro: false, playId: s.playId + 1 }))
    } else {
      pauseYouTubeBgm()
      setAmbientMusic(false)
      set((s) => ({ soundOn: false, showIntro: false, playId: s.playId + 1 }))
    }
  }

  return (
    <div className="intro-overlay">
      <div className="intro-card">
        <div className="intro-eyebrow">For Prasanna</div>
        <h1 className="intro-title">
          Flowers that <em>never wilt</em>
        </h1>
        <p className="intro-copy">{loveNote}</p>

        {/* Track selector */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,205,225,0.68)', marginBottom: 8 }}>
            Choose Telugu Love BGM
          </div>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => setMusicTrack('youtube')}
              className="hg-pill"
              style={{
                minHeight: 30,
                padding: '0 11px',
                fontSize: 11.5,
                borderColor: musicTrack === 'youtube' ? '#ff9ec0' : undefined,
                background: musicTrack === 'youtube' ? 'rgba(255, 95, 150, 0.25)' : undefined,
              }}
            >
              ♫ {YT_BGM_TITLE}
            </button>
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
            ✦ Open Your Surprises, Prasanna
          </button>
          <button className="intro-btn-ghost" onClick={() => beginJourney(false)}>
            Enter Quietly
          </button>
        </div>

        <div className="intro-credit">
          15 interactive worlds coded exclusively for Nanna
        </div>
      </div>
    </div>
  )
}
