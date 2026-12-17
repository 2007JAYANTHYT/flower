import { useEffect, useRef } from 'react'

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

// Imperative bridge so GiftIntro / SurpriseDock tap handlers and background
// gesture listeners can trigger playVideo() synchronously inside a touch/click gesture.
const ytController = {
  player: null,
  ready: false,
  pendingPlay: false,
  state: -1,
  play(force = false) {
    this.pendingPlay = true
    if (!this.player || !this.ready) return
    try {
      this.player.unMute?.()
      this.player.setVolume?.(85)
      const current = this.player.getPlayerState?.() ?? this.state
      if (force || (current !== 1 && current !== 3)) {
        this.player.playVideo?.()
      }
    } catch {
      // retry silently on next user interaction
    }
  },
  pause() {
    this.pendingPlay = false
    if (!this.player || !this.ready) return
    try {
      this.player.pauseVideo?.()
    } catch {
      // ignore
    }
  },
}

export function playYouTubeBgm() {
  ytController.play()
}

export function pauseYouTubeBgm() {
  ytController.pause()
}

export default function YouTubeBgmPlayer({ soundOn }) {
  const hostRef = useRef(null)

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
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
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
              try {
                e.target.getIframe?.()?.setAttribute?.('tabindex', '-1')
              } catch {
                // ignore
              }
              ytController.player = e.target
              ytController.ready = true
              if (ytController.pendingPlay) {
                ytController.play(true)
              }
            },
            onStateChange: (e) => {
              if (dead) return
              ytController.state = e.data
              // 0 = ENDED -> immediately loop back to start
              if (e.data === 0 && ytController.pendingPlay) {
                try {
                  e.target.seekTo(0, true)
                  e.target.playVideo()
                } catch {
                  // ignore
                }
              }
            },
            onError: () => {
              // stay silent and hidden in background
            },
          },
        })
      })
      .catch(() => {
        // stay silent and hidden in background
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
      ytController.state = -1
      try {
        playerInstance?.destroy?.()
      } catch {
        // ignore
      }
    }
  }, [])

  // Sync play/pause state when soundOn changes
  useEffect(() => {
    if (soundOn) ytController.play()
    else ytController.pause()
  }, [soundOn])

  // If the first tap happened while YouTube IFrame was still initializing (or mobile blocked autoplay),
  // silently resume playback in the background on the next touch/click without showing any popup.
  useEffect(() => {
    if (!soundOn) return undefined
    const resumeOnGesture = () => {
      if (!ytController.pendingPlay || !ytController.ready || !ytController.player) return
      const state = ytController.player.getPlayerState?.() ?? ytController.state
      if (state !== 1 && state !== 3) {
        ytController.play(true)
      }
    }
    window.addEventListener('pointerdown', resumeOnGesture, { capture: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture, { capture: true })
    }
  }, [soundOn])

  // Always invisible and non-interactive in the background; no popup ever appears.
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        bottom: 0,
        right: 0,
        width: 200,
        height: 113,
        opacity: 0.001,
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: -10,
        overflow: 'hidden',
      }}
    >
      <div ref={hostRef} style={{ width: 200, height: 113, pointerEvents: 'none' }} />
    </div>
  )
}
