import { useEffect, useRef, useState } from 'react'
import { isMobileDevice } from '../utils/device'

export const YT_BGM_VIDEO_ID = 'BYUQL3Xz2To'
export const YT_BGM_TITLE = 'Premikula Roju · Loop'

let ytApiPromise = null
function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        prev?.()
        resolve(window.YT)
      }
      const tag = document.createElement('script')
      tag.src = 'https://www.youtube.com/iframe_api'
      tag.async = true
      document.head.appendChild(tag)
    })
  }
  return ytApiPromise
}

// Imperative bridge so GiftIntro / SurpriseDock tap handlers can trigger playVideo()
// synchronously inside the user's touch/click gesture (required by Android Chrome)
const ytController = {
  player: null,
  ready: false,
  pendingPlay: false,
  play() {
    this.pendingPlay = true
    if (this.player && this.ready) {
      try {
        this.player.unMute()
        this.player.setVolume(85)
        this.player.playVideo()
      } catch {
        // user can tap directly on the mini player if browser blocks
      }
    }
  },
  pause() {
    this.pendingPlay = false
    if (this.player && this.ready) {
      try {
        this.player.pauseVideo()
      } catch {
        // ignore
      }
    }
  },
}

export function playYouTubeBgm() {
  ytController.play()
}

export function pauseYouTubeBgm() {
  ytController.pause()
}

export default function YouTubeBgmPlayer({ soundOn, musicTrack, showIntro, uiHidden, onStop }) {
  const hostRef = useRef(null)
  const [status, setStatus] = useState('loading') // loading | ready | playing | paused | error
  const [minimized, setMinimized] = useState(false)
  const mobile = isMobileDevice()

  const active = soundOn && musicTrack === 'youtube'

  useEffect(() => {
    let dead = false
    let playerInstance = null

    loadYouTubeApi()
      .then((YT) => {
        if (dead || !hostRef.current) return
        playerInstance = new YT.Player(hostRef.current, {
          videoId: YT_BGM_VIDEO_ID,
          width: '200',
          height: '113',
          playerVars: {
            autoplay: 0,
            controls: 1,
            loop: 1,
            playlist: YT_BGM_VIDEO_ID,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (dead) return
              ytController.player = e.target
              ytController.ready = true
              setStatus('ready')
              if (ytController.pendingPlay) {
                try {
                  e.target.unMute()
                  e.target.setVolume(85)
                  e.target.playVideo()
                } catch {
                  // fallback: user can tap the visible mini player
                }
              }
            },
            onStateChange: (e) => {
              if (dead) return
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              if (e.data === 1) setStatus('playing')
              else if (e.data === 2) setStatus('paused')
              else if (e.data === 0) {
                try {
                  e.target.seekTo(0, true)
                  e.target.playVideo()
                } catch {
                  // ignore
                }
              }
            },
            onError: () => {
              if (!dead) setStatus('error')
            },
          },
        })
      })
      .catch(() => {
        if (!dead) setStatus('error')
      })

    // Seamless continuous loop guard before YouTube end-screen appears
    const loopGuard = setInterval(() => {
      const p = ytController.player
      if (!p || !ytController.ready || !ytController.pendingPlay) return
      try {
        const state = p.getPlayerState?.()
        if (state === 0) {
          p.seekTo(0, true)
          p.playVideo()
        } else if (state === 1) {
          const dur = p.getDuration?.() || 0
          const cur = p.getCurrentTime?.() || 0
          if (dur > 2 && cur >= dur - 0.35) {
            p.seekTo(0, true)
            p.playVideo()
          }
        }
      } catch {
        // ignore
      }
    }, 300)

    return () => {
      dead = true
      clearInterval(loopGuard)
      ytController.ready = false
      ytController.player = null
      try {
        playerInstance?.destroy?.()
      } catch {
        // ignore
      }
    }
  }, [])

  // Sync when soundOn or musicTrack changes
  useEffect(() => {
    if (active) ytController.play()
    else ytController.pause()
  }, [active])

  if (uiHidden && !active) return null

  // Keep player mounted in the DOM (and visibly sized when active) so Android Chrome
  // never throttles audio or loses the ready YT.Player handle on the first tap.
  const boxStyle = !active
    ? {
        position: 'fixed',
        bottom: 8,
        right: 8,
        width: 120,
        height: 68,
        opacity: 0.001,
        pointerEvents: 'none',
        zIndex: -1,
        overflow: 'hidden',
      }
    : mobile
      ? {
          position: 'fixed',
          top: showIntro ? 12 : 66,
          left: 12,
          zIndex: 65,
          borderRadius: 14,
          overflow: 'hidden',
          border: '1px solid rgba(255, 175, 210, 0.35)',
          background: 'rgba(12, 6, 16, 0.84)',
          backdropFilter: 'blur(12px)',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
          width: minimized ? 156 : 156,
        }
      : {
          position: 'fixed',
          bottom: 72,
          right: 16,
          zIndex: 65,
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid rgba(255, 175, 210, 0.35)',
          background: 'rgba(12, 6, 16, 0.84)',
          backdropFilter: 'blur(14px)',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.58)',
          width: 204,
        }

  return (
    <div style={boxStyle}>
      {active && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            padding: '5px 8px',
            fontSize: 11,
            fontWeight: 600,
            color: '#ffe8f2',
            borderBottom: minimized ? 'none' : '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span style={{ color: status === 'playing' ? '#8bffb8' : '#ff9ec0' }}>
              {status === 'playing' ? '♫' : '♪'}
            </span>
            {status === 'error' ? 'Tap Video / Switch BGM' : YT_BGM_TITLE}
          </span>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <button
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? 'Show video' : 'Minimize'}
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: 11,
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {minimized ? '+' : '−'}
            </button>
            <button
              onClick={() => {
                ytController.pause()
                onStop?.()
              }}
              title="Stop BGM"
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: 11,
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Keep iframe rendered at >=156x88 or 200x113 (soft opacity when minimized) so mobile Chrome keeps playing audio */}
      <div
        style={{
          width: mobile ? 156 : 204,
          height: minimized && active ? 1 : mobile ? 88 : 114,
          overflow: 'hidden',
          opacity: minimized && active ? 0.01 : 1,
          transition: 'height 0.2s ease',
        }}
      >
        <div ref={hostRef} style={{ width: '100%', height: mobile ? 88 : 114 }} />
      </div>

      {active && status !== 'playing' && !minimized && (
        <div
          style={{
            padding: '4px 8px 6px',
            fontSize: 10.5,
            color: 'rgba(255, 224, 238, 0.78)',
            textAlign: 'center',
          }}
        >
          Tap ▶ on the mini player if paused on phone
        </div>
      )}
    </div>
  )
}
