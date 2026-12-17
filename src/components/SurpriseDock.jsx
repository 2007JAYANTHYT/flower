import { useState } from 'react'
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

  const [drawerOpen, setDrawerOpen] = useState(false)
  const active = EXPERIENCES.find((e) => e.id === activeId) || EXPERIENCES[0]

  const selectWorld = (id) => {
    ensureAudio()
    setActiveId(id)
    setDrawerOpen(false)
  }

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
        style={{ position: 'fixed', bottom: 'max(14px, env(safe-area-inset-bottom))', right: 14, zIndex: 45, opacity: 0.65 }}
      >
        Show Dock
      </button>
    )
  }

  return (
    <>
      {/* Top-left scene label (desktop & mobile friendly) */}
      <div className="surprise-header">
        <div className="surprise-badge">
          <span className="surprise-badge-dot" style={{ background: active.accent, boxShadow: `0 0 10px ${active.accent}` }} />
          <span>
            {active.num} / 12 · {active.group === 'original' ? 'Coded Reel' : 'Surprise'}
          </span>
        </div>
        <div className="surprise-title">{active.title}</div>
        <div className="surprise-hint">{active.hint}</div>
      </div>

      {/* Expandable All-12 Surprise Picker Sheet */}
      {drawerOpen && (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="drawer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-top">
              <div>
                <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#ff9ec0' }}>
                  Explore All 12 Worlds
                </div>
                <div style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: 26, fontWeight: 600 }}>
                  Choose a Surprise
                </div>
              </div>
              <button className="hg-mini-btn" onClick={() => setDrawerOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>

            <div className="drawer-section-label">Original Creative Code Reels (01–05)</div>
            <div className="drawer-grid">
              {EXPERIENCES.filter((e) => e.group === 'original').map((exp) => (
                <button
                  key={exp.id}
                  onClick={() => selectWorld(exp.id)}
                  className={`drawer-item ${exp.id === activeId ? 'active' : ''}`}
                  style={exp.id === activeId ? { borderColor: exp.accent } : undefined}
                >
                  <span className="drawer-num" style={{ color: exp.accent }}>{exp.num}</span>
                  <div>
                    <div className="drawer-item-title">{exp.title}</div>
                    <div className="drawer-item-sub">{exp.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="drawer-section-label" style={{ marginTop: 14 }}>
              Interactive Surprises (06–12)
            </div>
            <div className="drawer-grid">
              {EXPERIENCES.filter((e) => e.group === 'surprise').map((exp) => (
                <button
                  key={exp.id}
                  onClick={() => selectWorld(exp.id)}
                  className={`drawer-item ${exp.id === activeId ? 'active' : ''}`}
                  style={exp.id === activeId ? { borderColor: exp.accent } : undefined}
                >
                  <span className="drawer-num" style={{ color: exp.accent }}>{exp.num}</span>
                  <div>
                    <div className="drawer-item-title">{exp.title}</div>
                    <div className="drawer-item-sub">{exp.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Floating Dock (Desktop 12-node strip + Mobile 1-thumb pill) */}
      <div className="dock-wrap" role="navigation" aria-label="Surprises dock">
        <button
          className="dock-icon-btn"
          onClick={() => {
            ensureAudio()
            prevExperience()
          }}
          title="Previous Surprise"
        >
          ‹
        </button>

        {/* Desktop quick strip */}
        <div className="dock-nodes">
          {EXPERIENCES.map((exp, idx) => {
            const isActive = exp.id === activeId
            const showGroupDivider = idx === 5
            return (
              <span key={exp.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
                {showGroupDivider && <span className="dock-divider" title="Interactive Surprises" />}
                <button
                  onClick={() => selectWorld(exp.id)}
                  className={`dock-node ${isActive ? 'active' : ''}`}
                  title={`${exp.num} · ${exp.title}`}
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

        {/* Mobile compact switcher button (tap to open 12-world grid) */}
        <button
          className="dock-mobile-picker"
          onClick={() => setDrawerOpen((v) => !v)}
          style={{ borderColor: active.accent }}
        >
          <span style={{ color: active.accent, fontFamily: '"JetBrains Mono", monospace' }}>{active.num}</span>
          <span className="dock-mobile-title">{active.title}</span>
          <span style={{ opacity: 0.7 }}>▾</span>
        </button>

        <button
          className="dock-icon-btn"
          onClick={() => {
            ensureAudio()
            nextExperience()
          }}
          title="Next Surprise"
        >
          ›
        </button>

        <span className="dock-divider" />

        <button className="dock-icon-btn" onClick={() => setDrawerOpen((v) => !v)} title="Browse all 12 surprises">
          ⊞
        </button>
        <button className="dock-icon-btn" onClick={togglePause} title={paused ? 'Resume' : 'Pause'}>
          {paused ? '▶' : '⏸'}
        </button>
        <button className="dock-icon-btn" onClick={replay} title="Replay">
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
        <button className="dock-icon-btn desktop-only" onClick={toggleFullscreen} title="Fullscreen">
          ⤢
        </button>
        <button className="dock-icon-btn desktop-only" onClick={() => set({ uiHidden: true })} title="Hide UI">
          👁
        </button>
      </div>
    </>
  )
}
