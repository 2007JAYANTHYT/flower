import { useGiftStore } from '../store/giftStore'
import { ensureAudio, playSparkleBurst } from '../audio/soundscape'
import { pauseYouTubeBgm, playYouTubeBgm } from './YouTubeBgmPlayer'

export default function GiftIntro() {
  const { loveNote, set } = useGiftStore()

  const beginJourney = (withAudio) => {
    if (withAudio) {
      ensureAudio()
      playSparkleBurst()
      playYouTubeBgm()
      set((s) => ({ soundOn: true, showIntro: false, playId: s.playId + 1 }))
    } else {
      pauseYouTubeBgm()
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
