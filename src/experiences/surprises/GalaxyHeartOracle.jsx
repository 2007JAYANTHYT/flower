import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playSparkleBurst } from '../../audio/soundscape'
import { getSafeDpr, isMobileDevice } from '../../utils/device'

const FORTUNES = [
  'Across every galaxy and every lifetime, my heart always finds you, Prasanna.',
  'Maa, you are the calmest miracle in my entire universe.',
  'Even the stars pause to admire the light you carry, Nanna.',
  'No matter how far the sky stretches, my cute Pandi Pilla, you are always my home.',
  'Every moment with you turns ordinary time into stardust, Prasanna.',
  'My favorite future is every tomorrow that begins beside you, Maa.',
  'You make the quietest seconds feel unforgettable, Nanna.',
  'May your heart always feel as deeply loved as you are right now, my cute Pandi Pilla.',
]

function SpiralGalaxy({ pulseRef, paused, mobile }) {
  const count = mobile ? 7500 : 16000
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const aDat = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 0.72) * 11.5 + 0.6
      const arm = (i % 3) * ((Math.PI * 2) / 3)
      const spin = r * 0.65 + (Math.random() - 0.5) * (0.55 + r * 0.06)
      const ang = arm + spin
      const y = (Math.random() - 0.5) * (1.2 / (0.6 + r * 0.28))
      pos.set([Math.cos(ang) * r, y, Math.sin(ang) * r], i * 3)
      aDat.set([r, ang, Math.random(), (i % 3) / 3], i * 4)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aDat', new THREE.BufferAttribute(aDat, 4))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPx: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2) },
      },
      vertexShader: `
        attribute vec4 aDat;
        uniform float uTime, uPulse, uPx;
        varying float vHue;
        varying float vAlpha;
        void main() {
          float r = aDat.x;
          float ang = aDat.y + uTime * (0.06 + 0.14 / (0.8 + r * 0.35));
          float wave = sin(r * 1.4 - uTime * 3.5) * uPulse * 0.45;
          vec3 p = vec3(cos(ang) * (r + wave), position.y + wave * 0.6, sin(ang) * (r + wave));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.4 + aDat.z * 2.2 + uPulse * 1.8) * uPx * (9.0 / -mv.z);
          vHue = clamp(r / 11.5, 0.0, 1.0);
          vAlpha = (0.35 + 0.65 * sin(uTime * 1.8 + aDat.z * 35.0) * 0.5 + 0.5) * (1.0 - smoothstep(8.5, 12.2, r));
        }
      `,
      fragmentShader: `
        varying float vHue, vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vAlpha;
          vec3 core = vec3(1.0, 0.85, 0.65);
          vec3 mid = vec3(1.0, 0.38, 0.68);
          vec3 outer = vec3(0.42, 0.68, 1.0);
          vec3 col = vHue < 0.45 ? mix(core, mid, vHue / 0.45) : mix(mid, outer, (vHue - 0.45) / 0.55);
          gl_FragColor = vec4(col * a * 1.4, a);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [count, mobile])

  useFrame((_, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    mat.uniforms.uPulse.value = pulseRef.current
  })

  return <points geometry={geo} material={mat} />
}

function CrystalHeartOrb({ pulseRef, onOracle, paused }) {
  const ref = useRef()
  const dp = useRef(null)

  const heartGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.35)
    s.bezierCurveTo(0.05, 0.68, 0.55, 0.72, 0.55, 0.25)
    s.bezierCurveTo(0.55, -0.1, 0.12, -0.36, 0, -0.62)
    s.bezierCurveTo(-0.12, -0.36, -0.55, -0.1, -0.55, 0.25)
    s.bezierCurveTo(-0.55, 0.72, -0.05, 0.68, 0, 0.35)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.08, bevelThickness: 0.08 })
    g.center()
    return g
  }, [])

  useFrame((_, dt) => {
    pulseRef.current = Math.max(0, pulseRef.current - dt * 1.1)
    if (!ref.current) return
    if (!paused) ref.current.rotation.y += dt * 0.45
    const s = 1.45 + pulseRef.current * 0.35
    ref.current.scale.setScalar(s)
  })

  return (
    <group
      ref={ref}
      onPointerDown={(e) => { dp.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => {
        if (!dp.current) return
        const d = Math.hypot(e.clientX - dp.current.x, e.clientY - dp.current.y)
        dp.current = null
        if (d < 16) { e.stopPropagation(); onOracle() }
      }}
    >
      <mesh geometry={heartGeo}>
        <meshStandardMaterial
          color="#ff4d88"
          emissive="#ff2a6d"
          emissiveIntensity={0.95}
          roughness={0.18}
          metalness={0.35}
        />
      </mesh>
      <mesh geometry={heartGeo} scale={1.16}>
        <meshBasicMaterial color="#ffd7e8" wireframe transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function GalaxyHeartOracle({ paused, recipientName, senderName }) {
  const pulseRef = useRef(0)
  const [fortuneIdx, setFortuneIdx] = useState(0)
  const [drawn, setDrawn] = useState(false)
  const mobile = isMobileDevice()

  const drawFortune = () => {
    ensureAudio()
    pulseRef.current = 1.0
    setDrawn(true)
    setFortuneIdx((i) => (i + 1) % FORTUNES.length)
    playSparkleBurst()
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#03020a' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 54 : 46, near: 0.1, far: 160, position: [0, 5.2, 11.5] }}
      >
        <color attach="background" args={['#03020a']} />
        <ambientLight intensity={0.6} color="#ffdbe8" />
        <pointLight position={[0, 4, 4]} intensity={18} color="#ff85b3" />

        <SpiralGalaxy pulseRef={pulseRef} paused={paused} mobile={mobile} />
        <CrystalHeartOrb pulseRef={pulseRef} onOracle={drawFortune} paused={paused} />

        <OrbitControls enableDamping dampingFactor={0.05} minDistance={5} maxDistance={22} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.74} intensity={0.75} radius={0.62} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Interactive Fortune Card */}
      <div
        style={{
          position: 'absolute',
          bottom: mobile ? 76 : 86,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(440px, 92vw)',
          textAlign: 'center',
          zIndex: 20,
        }}
      >
        {drawn && (
          <div
            style={{
              marginBottom: 10,
              padding: '14px 18px',
              borderRadius: 18,
              border: '1px solid rgba(255, 195, 225, 0.35)',
              background: 'rgba(12, 6, 20, 0.78)',
              backdropFilter: 'blur(14px)',
              color: '#fff3f8',
              boxShadow: '0 12px 36px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div style={{ fontSize: 10.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#ff9ec0', marginBottom: 4 }}>
              {recipientName?.trim() ? `Starlight Oracle for ${recipientName.trim()}` : 'Starlight Oracle'}
            </div>
            <div style={{ fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic', fontSize: mobile ? 17 : 20, lineHeight: 1.38 }}>
              “{FORTUNES[fortuneIdx]}”
            </div>
            {senderName?.trim() && (
              <div style={{ marginTop: 6, fontSize: 12, color: 'rgba(255,210,230,0.75)' }}>
                — {senderName.trim()}
              </div>
            )}
          </div>
        )}
        <button onClick={drawFortune} className="hg-pill" style={{ background: 'rgba(255, 77, 136, 0.32)', borderColor: 'rgba(255, 175, 210, 0.65)', minHeight: 42, padding: '0 22px' }}>
          ✨ {drawn ? 'Draw Another Starlight Promise' : 'Tap the Galaxy Heart for a Promise'}
        </button>
      </div>
    </div>
  )
}
