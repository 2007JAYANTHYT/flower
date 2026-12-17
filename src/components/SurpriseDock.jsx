import { EXPERIENCES, useGiftStore } from '../store/giftStore'
import { ensureAudio, setAmbientMusic } from '../audio/soundscape'

export default function SurpriseDock() {
  const {
    activeId,
    setActiveId,
    prevExperience,
    nextExperience,
    replay,
    paused,
    togglePause,
    soundOn,
    uiHidden,
    set,
  } = useGiftStore()

  const active = EXPERIENCES.find((e) => e.id === activeId) || EXPERIENCES[0]

  const toggleSound = () => {
    const next = !soundOn
    ensureAudio()
    setAmbientMusic(next)
    set({ soundOn: next })
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.()
  }

  if (uiHidden) {
    return (
      <button
        onClick={() => set({ uiHidden: false })}
        className="hg-pill"
        style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 45, opacity: 0.55 }}
      >
        Show Dock (H)
      </button>
    )
  }

  return (
    <>
      {/* Top-left subtle scene label */}
      <div className="surprise-header">
        <div className="surprise-badge">
          <span className="surprise-badge-dot" style={{ background: active.accent, boxShadow: `0 0 10px ${active.accent}` }} />
          <span>
            {active.num} · {active.group === 'original' ? 'Creative Code Reel' : 'New Surprise'}
          </span>
        </div>
        <div className="surprise-title">{active.title}</div>
        <div className="surprise-hint">{active.hint}</div>
      </div>

      {/* Bottom Floating Navigation & Utility Dock */}
      <div className="dock-wrap" role="navigation" aria-label="Surprises dock">
        <button className="dock-icon-btn" onClick={prevExperience} title="Previous Surprise ([)">
          ‹
        </button>

        <div className="dock-nodes">
          {EXPERIENCES.map((exp, idx) => {
            const isActive = exp.id === activeId
            const showGroupDivider = idx === 5
            return (
              <span key={exp.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
                {showGroupDivider && <span className="dock-divider" title="5 New Surprises" />}
                <button
                  onClick={() => setActiveId(exp.id)}
                  className={`dock-node ${isActive ? 'active' : ''}`}
                  title={`${exp.num} · ${exp.title} — ${exp.subtitle}`}
                  style={
                    isActive
                      ? { borderColor: exp.accent, boxShadow: `0 0 18px ${exp.accent}33` }
                      : undefined
                  }
                >
                  <span style={{ color: isActive ? exp.accent : undefined }}>{exp.num}</span>
                  <span className="dock-node-label">{exp.title}</span>
                </button>
              </span>
            )
          })}
        </div>

        <button className="dock-icon-btn" onClick={nextExperience} title="Next Surprise (])">
          ›
        </button>

        <span className="dock-divider" />

        <button className="dock-icon-btn" onClick={togglePause} title={paused ? 'Resume (Space)' : 'Pause (Space)'}>
          {paused ? '▶' : '⏸'}
        </button>
        <button className="dock-icon-btn" onClick={replay} title="Replay Animation (R)">
          ↻
        </button>
        <button
          className={`dock-icon-btn ${soundOn ? 'on' : ''}`}
          onClick={toggleSound}
          title={soundOn ? 'Mute Ambient Music' : 'Play Ambient Music'}
        >
          {soundOn ? '♫' : '♪'}
        </button>
        <button
          className="dock-icon-btn"
          onClick={() => set({ personalizeOpen: true })}
          title="Personalize & Share Gift"
        >
          ✎
        </button>
        <button className="dock-icon-btn" onClick={toggleFullscreen} title="Fullscreen (F)">
          ⤢
        </button>
        <button className="dock-icon-btn" onClick={() => set({ uiHidden: true })} title="Hide UI (H)">
          👁
        </button>
      </div>
    </>
  )
}
