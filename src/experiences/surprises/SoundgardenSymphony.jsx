import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, getAudioAnalyser, playChime } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

const BELL_COLORS = ['#ff6b9d', '#ff8fa3', '#ffb3c6', '#ffd180', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff']

const MELODIES = {
  waltz: {
    name: 'Moonlight Waltz',
    tempoMs: 420,
    seq: [0, 2, 4, 7, 5, 4, 2, 1, 3, 5, 7, 6, 4, 2, 0, null],
  },
  sakura: {
    name: 'Sakura Rain',
    tempoMs: 340,
    seq: [7, 5, 4, 2, 4, 5, 7, 4, 2, 1, 0, 2, 4, 5, 2, null],
  },
  lullaby: {
    name: 'Velvet Lullaby',
    tempoMs: 520,
    seq: [0, 4, 2, 5, 3, 6, 4, 7, 5, 3, 2, 4, 0, null],
  },
}

function CrystalBellRing({ activeStrike, onStrike, paused }) {
  const groupRef = useRef()
  const scalesRef = useRef(Array(8).fill(1))
  const activeBell = activeStrike?.idx ?? null

  useEffect(() => {
    if (activeStrike && activeStrike.idx >= 0 && activeStrike.idx < 8) {
      scalesRef.current[activeStrike.idx] = 1.48
    }
  }, [activeStrike])

  useFrame((_, dt) => {
    if (!paused && groupRef.current) {
      groupRef.current.rotation.y += dt * 0.08
    }
    for (let i = 0; i < 8; i++) {
      scalesRef.current[i] += (1 - scalesRef.current[i]) * Math.min(1, dt * 7)
      const child = groupRef.current?.children[i]
      if (child) child.scale.setScalar(scalesRef.current[i])
    }
  })

  return (
    <group ref={groupRef} position={[0, 0.55, 0]}>
      {BELL_COLORS.map((col, i) => {
        const angle = (i / 8) * Math.PI * 2
        const r = 3.2
        return (
          <group
            key={i}
            position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]}
            rotation={[0, -angle, 0]}
            onClick={(e) => {
              e.stopPropagation()
              onStrike(i)
            }}
          >
            {/* Crystal Petal Bell */}
            <mesh rotation={[0.45, 0, 0]} position={[0, 0.25, 0]}>
              <coneGeometry args={[0.38, 0.95, 6]} />
              <meshPhysicalMaterial
                color={col}
                emissive={col}
                emissiveIntensity={activeBell === i ? 2.2 : 0.48}
                roughness={0.14}
                metalness={0.2}
                clearcoat={1}
                iridescence={0.85}
              />
            </mesh>
            <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.26, 0.035, 10, 28]} />
              <meshBasicMaterial color={col} toneMapped={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function BloomingRipples({ strikes }) {
  return (
    <group>
      {strikes.map((s) => (
        <RippleBloom key={s.id} strike={s} />
      ))}
    </group>
  )
}

function RippleBloom({ strike }) {
  const ringRef = useRef()
  const flowerRef = useRef()
  const ageRef = useRef(0)

  useFrame((_, dt) => {
    ageRef.current += Math.min(dt, 0.05)
    const a = ageRef.current
    const fade = Math.max(0, 1 - a / 2.8)
    if (ringRef.current) {
      ringRef.current.scale.setScalar(0.3 + a * 3.4)
      ringRef.current.material.opacity = fade * 0.85
    }
    if (flowerRef.current) {
      flowerRef.current.scale.setScalar(Math.min(1.15, a * 2.2) * fade)
      flowerRef.current.position.y = 0.25 + a * 1.15
      flowerRef.current.rotation.y = a * 1.2
    }
  })

  return (
    <group position={[strike.x, 0.04, strike.z]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.65, 48]} />
        <meshBasicMaterial color={strike.color} transparent opacity={1} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <group ref={flowerRef}>
        {[0, 1, 2, 3, 4, 5].map((p) => (
          <mesh key={p} rotation={[0.7, (p / 6) * Math.PI * 2, 0]}>
            <coneGeometry args={[0.14, 0.45, 5]} />
            <meshBasicMaterial color={strike.color} transparent opacity={0.88} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function AudioFountain({ paused }) {
  const count = 4800
  const bins = useMemo(() => new Uint8Array(128), [])
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 0.3 + Math.pow(Math.random(), 0.75) * 6.5
      pos.set([Math.cos(a) * r, 0.1 + Math.random() * 2.5, Math.sin(a) * r], i * 3)
      seed.set([a, r, Math.random()], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0.25 },
        uBass: { value: 0.2 },
        uPx: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uEnergy, uBass, uPx;
        varying float vA;
        varying float vHue;
        void main() {
          float ang = aSeed.x + uTime * (0.25 + 0.15 * uEnergy);
          float wave = sin(aSeed.y * 2.4 - uTime * 3.2) * (0.25 + uEnergy * 0.9);
          float lift = mod(position.y + uTime * (0.4 + uBass * 1.4) + aSeed.z * 3.0, 4.4);
          vec3 p = vec3(cos(ang) * (aSeed.y + wave * 0.2), lift + max(0.0, wave) * 0.5, sin(ang) * (aSeed.y + wave * 0.2));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.8 + uEnergy * 2.8) * uPx * (7.0 / -mv.z);
          vA = (1.0 - lift / 4.4) * (0.35 + uEnergy * 0.65);
          vHue = aSeed.z;
        }
      `,
      fragmentShader: `
        varying float vA, vHue;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vA;
          vec3 c = mix(vec3(0.75, 0.48, 1.0), vec3(1.0, 0.55, 0.78), vHue);
          gl_FragColor = vec4(c * a * 1.5, a);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [])

  useFrame((_, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    const an = getAudioAnalyser()
    if (an) {
      an.getByteFrequencyData(bins)
      let sum = 0, bass = 0
      for (let i = 0; i < 48; i++) sum += bins[i]
      for (let i = 0; i < 10; i++) bass += bins[i]
      mat.uniforms.uEnergy.value += (sum / (48 * 255) - mat.uniforms.uEnergy.value) * 0.22
      mat.uniforms.uBass.value += (bass / (10 * 255) - mat.uniforms.uBass.value) * 0.25
    } else {
      mat.uniforms.uEnergy.value = 0.22 + 0.1 * Math.sin(mat.uniforms.uTime.value * 2)
    }
  })

  return <points geometry={geo} material={mat} />
}

export default function SoundgardenSymphony({ paused }) {
  const [melodyKey, setMelodyKey] = useState('waltz')
  const [autoPlay, setAutoPlay] = useState(true)
  const [activeStrike, setActiveStrike] = useState(null)
  const [strikes, setStrikes] = useState([])
  const stepRef = useRef(0)
  const mobile = isMobileDevice()

  const strikeBell = (idx, fromUser = false) => {
    if (fromUser) ensureAudio()
    const angle = (idx / 8) * Math.PI * 2
    const r = 3.2
    const x = Math.cos(angle) * r
    const z = Math.sin(angle) * r
    playChime(idx, 0.24, 2.3, Math.cos(angle) * 0.65)
    setActiveStrike({ idx, tick: Date.now() + Math.random() })
    setStrikes((prev) => [
      ...prev.slice(-10),
      { id: Date.now() + Math.random(), x, z, color: BELL_COLORS[idx] },
    ])
  }

  // Sequencer
  useEffect(() => {
    if (!autoPlay || paused) return
    const m = MELODIES[melodyKey]
    const id = setInterval(() => {
      const note = m.seq[stepRef.current % m.seq.length]
      stepRef.current++
      if (note !== null) strikeBell(note, false)
    }, m.tempoMs)
    return () => clearInterval(id)
  }, [autoPlay, melodyKey, paused])

  // Keyboard 1-8
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      const n = Number(e.key)
      if (n >= 1 && n <= 8) strikeBell(n - 1, true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#05030b' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 52 : 44, near: 0.1, far: 120, position: [0, 4.6, 8.2] }}
      >
        <color attach="background" args={['#05030b']} />
        <fog attach="fog" args={['#05030b', 12, 34]} />
        <ambientLight intensity={0.6} color="#dcd0ff" />
        <pointLight position={[0, 6, 0]} intensity={20} color="#cfa8ff" />

        <CrystalBellRing activeStrike={activeStrike} onStrike={(idx) => strikeBell(idx, true)} paused={paused} />
        <BloomingRipples strikes={strikes} />
        <AudioFountain paused={paused} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[100, 100]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [220, 60]}
            mixBlur={mobile ? 0 : 0.35}
            mixStrength={56}
            mirror={0.94}
            color="#0b0818"
            metalness={0.28}
            roughness={0.42}
          />
        </mesh>

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.05} minDistance={4.5} maxDistance={16} target={[0, 0.8, 0]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.75} intensity={0.72} radius={0.62} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Top Controls */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          right: 14,
          display: 'flex',
          gap: 6,
          zIndex: 20,
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          maxWidth: mobile ? '92vw' : '58vw',
        }}
      >
        <button
          onClick={() => {
            ensureAudio()
            setAutoPlay((a) => !a)
          }}
          className="hg-pill"
        >
          {autoPlay ? '⏸ Melody' : '▶ Melody'}
        </button>
        {Object.entries(MELODIES).map(([k, m]) => (
          <button
            key={k}
            onClick={() => {
              ensureAudio()
              setMelodyKey(k)
              setAutoPlay(true)
              stepRef.current = 0
            }}
            className="hg-pill"
            style={{
              borderColor: melodyKey === k ? '#d8b4ff' : undefined,
              background: melodyKey === k ? 'rgba(180, 130, 255, 0.25)' : undefined,
            }}
          >
            ♪ {mobile ? m.name.split(' ')[0] : m.name}
          </button>
        ))}
      </div>

      {/* Piano Bell Pad */}
      <div
        style={{
          position: 'absolute',
          bottom: mobile ? 76 : 84,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: mobile ? 6 : 8,
          zIndex: 20,
        }}
      >
        {BELL_COLORS.map((col, idx) => (
          <button
            key={idx}
            onClick={() => strikeBell(idx, true)}
            title={`Play crystal petal ${idx + 1} (Key ${idx + 1})`}
            style={{
              width: mobile ? 30 : 34,
              height: mobile ? 30 : 34,
              borderRadius: '50%',
              border: `1.5px solid ${col}`,
              background: activeStrike?.idx === idx ? col : 'rgba(12, 8, 22, 0.65)',
              color: activeStrike?.idx === idx ? '#12081a' : col,
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
              transition: 'transform 0.15s, background 0.15s',
              transform: activeStrike?.idx === idx ? 'scale(1.16)' : 'scale(1)',
            }}
          >
            {idx + 1}
          </button>
        ))}
      </div>
    </div>
  )
}
