import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playFireworkPop, playSparkleBurst } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

function sampleSkyTextPoints(line1, line2, maxPts = 3200) {
  const cv = document.createElement('canvas')
  cv.width = 1600
  cv.height = 540
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, cv.width, cv.height)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  if (line1) {
    ctx.font = 'italic 600 92px "Cormorant Garamond", Georgia, serif'
    ctx.fillText(line1, 800, 140)
  }
  ctx.font = '145px "Great Vibes", cursive, serif'
  let w = ctx.measureText(line2).width
  if (w > 1440) {
    const px = Math.floor((1440 / w) * 145)
    ctx.font = `${px}px "Great Vibes", cursive, serif`
  }
  ctx.fillText(line2, 800, line1 ? 310 : 265)

  const img = ctx.getImageData(0, 0, cv.width, cv.height).data
  const pts = []
  const step = isMobileDevice() ? 5 : 4
  for (let y = 0; y < cv.height; y += step) {
    for (let x = 0; x < cv.width; x += step) {
      if (img[(y * cv.width + x) * 4 + 3] > 128) {
        pts.push([(x - 800) * 0.011, (270 - y) * 0.011 + 4.4, (Math.random() - 0.5) * 0.25])
      }
    }
  }
  while (pts.length > maxPts) {
    pts.splice(Math.floor(Math.random() * pts.length), 1)
  }
  return pts
}

function SkywritingStars({ line1, line2, revealed, celebrate, paused }) {
  const mobile = isMobileDevice()
  const maxPts = mobile ? 2000 : 3400
  const pts = useMemo(() => sampleSkyTextPoints(line1, line2, maxPts), [line1, line2, maxPts])

  const { geo, mat } = useMemo(() => {
    const n = pts.length + 320 // extra stars form a celestial ring halo around the words
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const start = new Float32Array(n * 3)
    const seed = new Float32Array(n * 3)

    for (let i = 0; i < n; i++) {
      const isRing = i >= pts.length
      if (!isRing) {
        pos.set(pts[i], i * 3)
      } else {
        const a = ((i - pts.length) / 320) * Math.PI * 2
        pos.set([Math.cos(a) * 8.2, Math.sin(a) * 3.1 + 4.4, -0.4], i * 3)
      }
      start.set([(Math.random() - 0.5) * 28, Math.random() * 11 + 0.5, (Math.random() - 0.5) * 16 - 4], i * 3)
      seed.set([Math.random(), Math.random(), isRing ? 1 : 0], i * 3)
    }

    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uGather: { value: 0 },
        uCelebrate: { value: 0 },
        uPx: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2) },
      },
      vertexShader: `
        attribute vec3 aStart, aSeed;
        uniform float uTime, uGather, uCelebrate, uPx;
        varying float vA, vRing, vSpark;
        void main() {
          float g = smoothstep(aSeed.x * 0.35, aSeed.x * 0.35 + 0.65, uGather);
          vec3 drift = aStart + vec3(sin(uTime * 0.4 + aSeed.y * 20.0) * 0.8, sin(uTime * 0.3 + aSeed.x * 15.0) * 0.4, 0.0);
          vec3 target = position + vec3(0.0, sin(uTime * 1.4 + aSeed.x * 10.0) * 0.03, 0.0);
          float arc = sin(g * 3.14159) * (1.2 + aSeed.y * 1.4);
          vec3 p = mix(drift, target, g) + vec3(0.0, arc, 0.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.65 + 0.35 * sin(uTime * 3.2 + aSeed.y * 40.0);
          gl_PointSize = (aSeed.z > 0.5 ? 2.1 : 2.6 + uCelebrate * 0.9) * tw * uPx * (9.0 / -mv.z);
          vA = (0.35 + 0.65 * g) * tw;
          vRing = aSeed.z;
          vSpark = uCelebrate;
        }
      `,
      fragmentShader: `
        varying float vA, vRing, vSpark;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vA;
          vec3 gold = vec3(1.0, 0.84, 0.54);
          vec3 rose = vec3(1.0, 0.56, 0.78);
          vec3 col = mix(gold, rose, vRing * 0.7 + vSpark * 0.3);
          gl_FragColor = vec4(col * a * 1.5, a);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [pts, mobile])

  useFrame((_, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    mat.uniforms.uGather.value += ((revealed ? 1 : 0.08) - mat.uniforms.uGather.value) * Math.min(1, dt * 1.5)
    mat.uniforms.uCelebrate.value += ((celebrate ? 1 : 0) - mat.uniforms.uCelebrate.value) * Math.min(1, dt * 2.5)
  })

  return <points geometry={geo} material={mat} />
}

export default function SkywritingProposal({ playId, paused, recipientName, senderName, proposalQuestion }) {
  const [revealed, setRevealed] = useState(true)
  const [celebrate, setCelebrate] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)
  const mobile = isMobileDevice()

  useEffect(() => {
    let alive = true
    Promise.all([
      document.fonts.load('145px "Great Vibes"'),
      document.fonts.load('italic 600 92px "Cormorant Garamond"'),
    ]).finally(() => {
      if (alive) setFontsReady(true)
    })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    setRevealed(true)
    setCelebrate(false)
  }, [playId])

  const line1 = recipientName?.trim() ? `For ${recipientName.trim()}` : 'Under the stars'
  const line2 = proposalQuestion?.trim() || 'Will you marry me?'

  const sayYes = () => {
    ensureAudio()
    setCelebrate(true)
    playSparkleBurst()
    setTimeout(() => playFireworkPop(-0.3), 240)
    setTimeout(() => playFireworkPop(0.35), 620)
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#030612' }}>
      <Canvas
        key={playId}
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 56 : 46, near: 0.1, far: 160, position: [0, 3.4, 13.5] }}
      >
        <color attach="background" args={['#030612']} />
        <fog attach="fog" args={['#030612', 16, 48]} />
        <ambientLight intensity={0.45} color="#a0b8ff" />

        {/* Glowing Moon */}
        <mesh position={[5.5, 8.8, -22]}>
          <circleGeometry args={[1.4, 32]} />
          <meshBasicMaterial color="#fff3d8" toneMapped={false} />
        </mesh>

        {fontsReady && (
          <SkywritingStars line1={line1} line2={line2} revealed={revealed} celebrate={celebrate} paused={paused} />
        )}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[140, 140]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [200, 50]}
            mixBlur={mobile ? 0 : 0.4}
            mixStrength={48}
            mirror={0.92}
            color="#070d1e"
            metalness={0.32}
            roughness={0.45}
          />
        </mesh>

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.04} minDistance={7} maxDistance={22} target={[0, 3.4, 0]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.72} intensity={0.78} radius={0.62} />
          <Vignette eskil={false} offset={0.28} darkness={0.56} />
        </EffectComposer>
      </Canvas>

      <div style={{ position: 'absolute', bottom: mobile ? 76 : 86, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 10, zIndex: 20, flexWrap: 'wrap', justifyContent: 'center', width: '92vw' }}>
        <button
          onClick={() => {
            ensureAudio()
            setRevealed((r) => !r)
            playChime(6, 0.18, 2.0)
          }}
          className="hg-pill"
        >
          {revealed ? '🌌 Scatter Stars' : '✨ Gather Skywriting'}
        </button>
        {!celebrate ? (
          <button
            onClick={sayYes}
            className="intro-btn-primary"
            style={{ padding: '10px 22px', fontSize: 13.5 }}
          >
            💫 Yes, Under the Stars!
          </button>
        ) : (
          <span className="hg-pill" style={{ borderColor: '#ffd49b', background: 'rgba(255,150,185,0.28)' }}>
            💍 Forever begins{senderName?.trim() ? ` · ${senderName.trim()}` : ' tonight'}!
          </span>
        )}
      </div>
    </div>
  )
}
