import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import World from './World'
import { ReelOverlay } from './night/Reel'
import { live, useValley } from './store'
import { setAmbience, stopAmbience } from './audio/ambience'
import { getSafeDpr, isMobileDevice } from '../../utils/device'

export default function HerGardenExperience({ playId, paused, recipientName }) {
  const [mode, setMode] = useState('reel') // 'reel' | 'explore'
  const isReel = mode === 'reel'
  const { started, scrolled, focus, sound, set } = useValley()
  const mobile = isMobileDevice()

  useEffect(() => {
    useValley.setState({ started: false, scrolled: 0, focus: null })
    return () => {
      stopAmbience()
      useValley.setState({ sound: false, focus: null })
    }
  }, [mode, playId])

  const toggleAmbience = () => {
    const next = !sound
    setAmbience(next)
    set({ sound: next })
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#0c1220' }}>
      <Canvas
        key={`${mode}-${playId}`}
        frameloop={isReel ? 'never' : 'always'}
        shadows={!mobile}
        dpr={getSafeDpr()}
        gl={{
          preserveDrawingBuffer: isReel,
          antialias: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        camera={{ fov: mobile ? 60 : 55, near: 0.05, far: 2000, position: [26, 46, 118] }}
      >
        <Suspense fallback={null}>
          <World
            quality={mobile ? 'mobile' : 'medium'}
            isReel={isReel}
            paused={paused}
            playId={playId}
            recipientName={recipientName}
          />
        </Suspense>
      </Canvas>

      {isReel && <ReelOverlay recipientName={recipientName} />}

      {/* Mode Switcher + Nature Sound Pill */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          right: 14,
          display: 'flex',
          gap: 8,
          zIndex: 20,
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          maxWidth: '68vw',
        }}
      >
        <button
          onClick={() => setMode(isReel ? 'explore' : 'reel')}
          className="hg-pill"
          title="Switch between the 20s Nightfall Story and Free Walk mode"
        >
          {isReel ? '✦ Free Walk' : '✦ Nightfall Story'}
        </button>
        <button onClick={toggleAmbience} className="hg-pill" aria-pressed={sound}>
          {sound ? '🔊 Birdsong' : '🔇 Birdsong'}
        </button>
      </div>

      {!isReel && (
        <>
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 126,
              transform: 'translateX(-50%)',
              color: 'rgba(255,255,255,0.86)',
              fontSize: 12,
              fontFamily: 'Manrope, sans-serif',
              textShadow: '0 1px 10px rgba(0,0,0,0.65)',
              opacity: started && scrolled < 0.02 && !focus ? 1 : 0,
              transition: 'opacity 0.8s ease',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            Drag to look · tap a flower · walk below
          </div>
          {/* Touch-friendly Walk Path Controls */}
          <div
            style={{
              position: 'absolute',
              bottom: 78,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: 10,
              zIndex: 20,
            }}
          >
            <button onClick={() => live.stepWalk?.(-0.04)} className="hg-pill">
              ‹ Walk Back
            </button>
            <button onClick={() => live.stepWalk?.(0.05)} className="hg-pill">
              Walk Forward ›
            </button>
          </div>
          {focus && (
            <div
              style={{
                position: 'absolute',
                left: 16,
                right: mobile ? 16 : 'auto',
                bottom: 126,
                background: 'rgba(12, 16, 22, 0.72)',
                border: '1px solid rgba(255,255,255,0.22)',
                backdropFilter: 'blur(12px)',
                borderRadius: 16,
                padding: '14px 18px',
                color: '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                zIndex: 22,
              }}
            >
              <strong style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: 26, fontStyle: 'italic' }}>
                {focus.name}
              </strong>
              <em style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', marginBottom: 8 }}>{focus.latin}</em>
              <button onClick={() => set({ focus: null })} className="hg-pill">
                Return to the path
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
