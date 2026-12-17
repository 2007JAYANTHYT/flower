import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import Scene from './Scene'
import { getSafeDpr, isMobileDevice } from '../../utils/device'

function usePortraitStage(enabled) {
  const calc = () => {
    if (!enabled) {
      const mobile = isMobileDevice()
      return {
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: mobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2),
      }
    }
    let h = window.innerHeight
    let w = (h * 9) / 16
    if (w > window.innerWidth) {
      w = window.innerWidth
      h = (w * 16) / 9
    }
    return { w: Math.floor(w), h: Math.floor(h), dpr: Math.min(1920 / Math.floor(h), 2) }
  }
  const [s, set] = useState(calc)
  useEffect(() => {
    set(calc())
    const on = () => set(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [enabled])
  return s
}

export default function ParticleRoseBouquetExperience({ playId, paused }) {
  const mobile = isMobileDevice()
  const [portrait, setPortrait] = useState(false)
  const stage = usePortraitStage(portrait)
  const [exportReq, setExportReq] = useState(null)
  const [progress, setProgress] = useState(null)
  const canExport = typeof window !== 'undefined' && typeof window.VideoEncoder !== 'undefined' && !mobile

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: '#020001',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div
        style={{
          width: portrait ? stage.w : '100%',
          height: portrait ? stage.h : '100%',
          boxShadow: portrait ? '0 0 60px rgba(255,30,70,0.18)' : 'none',
        }}
      >
        <Canvas
          dpr={portrait ? stage.dpr : getSafeDpr()}
          gl={{ antialias: false, preserveDrawingBuffer: canExport, powerPreference: 'high-performance' }}
          camera={{ fov: 38, near: 0.1, far: 200, position: [0, 1, 30] }}
        >
          <Scene
            key={playId}
            density={mobile ? 0.42 : 1}
            playId={playId}
            paused={paused}
            exportRequest={exportReq}
            onExportProgress={setProgress}
            onStats={() => {}}
          />
        </Canvas>
      </div>

      {!mobile && (
        <div style={{ position: 'absolute', top: 18, right: 18, display: 'flex', gap: 8, zIndex: 20 }}>
          <button onClick={() => setPortrait((p) => !p)} className="hg-pill">
            {portrait ? '⤢ Widescreen' : '▮ 9:16 Reel Frame'}
          </button>
          {canExport &&
            (progress === null ? (
              <button
                onClick={() => {
                  setProgress(0)
                  setExportReq({ fps: 30, id: Date.now() })
                }}
                className="hg-pill"
                title="Export 1080×1920 30fps MP4"
              >
                ⬇ Export MP4
              </button>
            ) : (
              <span className="hg-pill">Exporting {Math.round(progress * 100)}%…</span>
            ))}
        </div>
      )}

      {progress !== null && (
        <div
          style={{
            position: 'fixed',
            left: 0,
            bottom: 0,
            width: '100%',
            height: 3,
            background: '#ff3b5c',
            transformOrigin: 'left',
            transform: `scaleX(${progress})`,
            zIndex: 50,
          }}
        />
      )}
    </div>
  )
}
