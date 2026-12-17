import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playFireworkPop, playSparkleBurst } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

function sampleSkyTextPoints(line1, line2, portrait) {
  const cv = document.createElement('canvas')
  cv.width = portrait ? 1024 : 1600
  cv.height = portrait ? 680 : 560
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, cv.width, cv.height)
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const cx = cv.width / 2

  const drawBoldText = (text, x, y, font, strokeW = 3) => {
    ctx.font = font
    ctx.lineWidth = strokeW
    ctx.lineJoin = 'round'
    ctx.strokeText(text, x, y)
    ctx.fillText(text, x, y)
  }

  if (portrait) {
    // 3 spacious, bold, unmistakable lines for phone portrait screens
    drawBoldText(line1, cx, 130, '600 italic 76px "Cormorant Garamond", Georgia, serif', 2.5)
    const words = line2.split(/\s+/)
    if (words.length >= 3) {
      const mid = Math.ceil(words.length / 2)
      const topPart = words.slice(0, mid).join(' ')
      const botPart = words.slice(mid).join(' ')
      drawBoldText(topPart, cx, 320, '700 108px "Cormorant Garamond", Georgia, serif', 4)
      drawBoldText(botPart, cx, 465, '700 108px "Cormorant Garamond", Georgia, serif', 4)
    } else {
      drawBoldText(line2, cx, 385, '700 112px "Cormorant Garamond", Georgia, serif', 4)
    }
  } else {
    drawBoldText(line1, cx, 135, '600 italic 86px "Cormorant Garamond", Georgia, serif', 2.5)
    let fontSize = 138
    ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`
    const w = ctx.measureText(line2).width
    if (w > 1380) fontSize = Math.floor((1380 / w) * fontSize)
    drawBoldText(line2, cx, 335, `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`, 4.5)
  }

  const img = ctx.getImageData(0, 0, cv.width, cv.height).data
  const pts = []
  // Uniform dense grid sampling — never delete random strokes!
  const step = portrait ? 4 : 5
  const worldScale = portrait ? 0.0068 : 0.0074
  const yCenter = cv.height * 0.52
  for (let y = 0; y < cv.height; y += step) {
    for (let x = 0; x < cv.width; x += step) {
      if (img[(y * cv.width + x) * 4 + 3] > 110) {
        pts.push([
          (x - cx) * worldScale,
          (yCenter - y) * worldScale + 4.35,
          (Math.random() - 0.5) * 0.08,
        ])
      }
    }
  }
  return pts
}

function SkywritingStars({ line1, line2, revealed, celebrate, paused }) {
  const { size } = useThree()
  const portrait = size.width / Math.max(size.height, 1) < 0.85
  const mobile = isMobileDevice()
  const pts = useMemo(() => sampleSkyTextPoints(line1, line2, portrait), [line1, line2, portrait])

  const { geo, mat } = useMemo(() => {
    const ringCount = 180
    const bgStars = mobile ? 220 : 450
    const n = pts.length + ringCount + bgStars
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const start = new Float32Array(n * 3)
    const seed = new Float32Array(n * 4) // x, y, kind (0=text, 1=halo ring, 2=ambient sky), twinkle

    const rx = portrait ? 4.3 : 6.8
    const ry = portrait ? 2.9 : 2.75

    for (let i = 0; i < n; i++) {
      if (i < pts.length) {
        pos.set(pts[i], i * 3)
        start.set([(Math.random() - 0.5) * 20, Math.random() * 8 + 0.5, (Math.random() - 0.5) * 12 - 3], i * 3)
        seed.set([Math.random(), Math.random(), 0, Math.random()], i * 4)
      } else if (i < pts.length + ringCount) {
        const a = ((i - pts.length) / ringCount) * Math.PI * 2
        pos.set([Math.cos(a) * rx, Math.sin(a) * ry + 4.35, -0.45], i * 3)
        start.set([(Math.random() - 0.5) * 22, Math.random() * 9 + 0.5, -2], i * 3)
        seed.set([Math.random(), Math.random(), 1, Math.random()], i * 4)
      } else {
        const bx = (Math.random() - 0.5) * 32
        const by = Math.random() * 14 + 0.5
        const bz = -6 - Math.random() * 18
        pos.set([bx, by, bz], i * 3)
        start.set([bx, by, bz], i * 3)
        seed.set([Math.random(), Math.random(), 2, Math.random()], i * 4)
      }
    }

    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))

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
        attribute vec3 aStart;
        attribute vec4 aSeed;
        uniform float uTime, uGather, uCelebrate, uPx;
        varying float vA, vKind, vSpark;
        void main() {
          float kind = aSeed.z;
          vec3 p = position;
          float g = smoothstep(aSeed.x * 0.25, aSeed.x * 0.25 + 0.75, uGather);
          if (kind < 1.5) {
            vec3 drift = aStart + vec3(sin(uTime * 0.35 + aSeed.y * 16.0) * 0.6, sin(uTime * 0.28 + aSeed.x * 14.0) * 0.35, 0.0);
            vec3 target = position + vec3(0.0, sin(uTime * 1.1 + aSeed.x * 8.0) * 0.015, 0.0);
            float arc = sin(g * 3.14159) * (0.9 + aSeed.y * 1.1);
            p = mix(drift, target, g) + vec3(0.0, arc, 0.0);
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.84 + 0.16 * sin(uTime * 2.8 + aSeed.w * 40.0);
          float baseSz = kind < 0.5 ? (3.5 + uCelebrate * 0.6) : (kind < 1.5 ? 2.1 : 1.5);
          gl_PointSize = baseSz * tw * uPx * (11.0 / max(1.0, -mv.z));
          vA = kind > 1.5 ? 0.38 * tw : (kind > 0.5 ? 0.52 * g * tw : (0.55 + 0.45 * g) * tw);
          vKind = kind;
          vSpark = uCelebrate;
        }
      `,
      fragmentShader: `
        varying float vA, vKind, vSpark;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          // Crisp bright star core so letters stay sharp and legible
          float core = smoothstep(0.48, 0.12, d);
          vec3 textCol = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.68, 0.85), vSpark * 0.35);
          vec3 ringCol = vec3(1.0, 0.58, 0.78);
          vec3 skyCol = vec3(0.75, 0.84, 1.0);
          vec3 col = vKind < 0.5 ? textCol : (vKind < 1.5 ? ringCol : skyCol);
          gl_FragColor = vec4(col * core * vA * 1.35, core * vA);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [pts, portrait, mobile])

  useFrame((_, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    mat.uniforms.uGather.value += ((revealed ? 1 : 0.08) - mat.uniforms.uGather.value) * Math.min(1, dt * 1.7)
    mat.uniforms.uCelebrate.value += ((celebrate ? 1 : 0) - mat.uniforms.uCelebrate.value) * Math.min(1, dt * 2.5)
  })

  return <points geometry={geo} material={mat} />
}

export default function SkywritingProposal({ playId, paused, recipientName, proposalQuestion }) {
  const [revealed, setRevealed] = useState(true)
  const [celebrate, setCelebrate] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)
  const mobile = isMobileDevice()

  useEffect(() => {
    let alive = true
    Promise.all([
      document.fonts.load('700 120px "Cormorant Garamond"'),
      document.fonts.load('italic 600 84px "Cormorant Garamond"'),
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
        camera={{ fov: mobile ? 56 : 46, near: 0.1, far: 160, position: [0, 3.6, mobile ? 14.5 : 13] }}
      >
        <color attach="background" args={['#030612']} />
        <fog attach="fog" args={['#030612', 18, 52]} />
        <ambientLight intensity={0.45} color="#a0b8ff" />

        {/* Glowing Crescent Halo Moon tucked neatly at upper-right */}
        <mesh position={[mobile ? 3.8 : 6.4, 8.6, -24]}>
          <circleGeometry args={[1.25, 32]} />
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

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.04} minDistance={7} maxDistance={24} target={[0, 3.8, 0]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.78} intensity={0.55} radius={0.52} />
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
            💍 Forever begins tonight, my Maa · Nanna · Pandi!
          </span>
        )}
      </div>
    </div>
  )
}
