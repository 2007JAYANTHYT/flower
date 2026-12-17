import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playSparkleBurst } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

const FLOWER_PALETTES = [
  { petal: '#ff4d88', core: '#ffe29a' },
  { petal: '#ff8fb8', core: '#fff1c9' },
  { petal: '#ffb36b', core: '#fff6d6' },
  { petal: '#c48bff', core: '#ffe8ff' },
  { petal: '#70e4ff', core: '#ffffff' },
  { petal: '#ff3b5c', core: '#ffd166' },
]

function BloomedFlower({ flower, paused }) {
  const groupRef = useRef()
  const headRef = useRef()
  const ageRef = useRef(0)

  const stemCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(flower.bendX * 0.4, flower.height * 0.48, flower.bendZ * 0.4),
        new THREE.Vector3(flower.bendX, flower.height, flower.bendZ),
      ]),
    [flower]
  )

  useFrame(({ clock }, dt) => {
    if (!paused) ageRef.current = Math.min(1.4, ageRef.current + Math.min(dt, 0.05) * 1.6)
    const grow = Math.min(1, ageRef.current)
    const ease = 1 - Math.pow(1 - grow, 3)

    if (groupRef.current) {
      groupRef.current.scale.set(ease, ease, ease)
      const t = clock.elapsedTime
      groupRef.current.rotation.z = Math.sin(t * 1.3 + flower.seed) * 0.045
      groupRef.current.rotation.x = Math.cos(t * 1.1 + flower.seed) * 0.035
    }
    if (headRef.current) {
      const bloomOpen = Math.max(0.05, Math.min(1, (ageRef.current - 0.2) * 1.1))
      headRef.current.scale.setScalar(bloomOpen)
      headRef.current.rotation.y += paused ? 0 : dt * 0.18
    }
  })

  return (
    <group ref={groupRef} position={[flower.x, 0, flower.z]}>
      <mesh>
        <tubeGeometry args={[stemCurve, 12, 0.028, 6, false]} />
        <meshStandardMaterial color="#215e43" roughness={0.5} />
      </mesh>
      <group ref={headRef} position={[flower.bendX, flower.height, flower.bendZ]}>
        {/* Center Glow */}
        <mesh>
          <sphereGeometry args={[0.13 * flower.scale, 12, 12]} />
          <meshBasicMaterial color={flower.palette.core} toneMapped={false} />
        </mesh>
        {/* Outer & Inner Petals */}
        {Array.from({ length: flower.petals }).map((_, i) => {
          const isInner = i % 2 === 1
          const angle = (i / flower.petals) * Math.PI * 2
          const tilt = isInner ? 0.58 : 1.02
          return (
            <group key={i} rotation={[0, angle, 0]}>
              <mesh
                position={[0, 0.05 * flower.scale, (isInner ? 0.12 : 0.2) * flower.scale]}
                rotation={[tilt, 0, 0]}
              >
                <coneGeometry args={[0.16 * flower.scale, 0.42 * flower.scale, 5]} />
                <meshStandardMaterial
                  color={flower.palette.petal}
                  emissive={flower.palette.petal}
                  emissiveIntensity={0.45}
                  roughness={0.28}
                />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

function AmbientPollen({ paused }) {
  const count = isMobileDevice() ? 350 : 900
  const ref = useRef()
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 16, 0.2 + Math.random() * 4.5, (Math.random() - 0.5) * 16], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [count])

  useFrame((_, dt) => {
    if (ref.current && !paused) ref.current.rotation.y += dt * 0.04
  })

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.07} color="#ffd7e8" transparent opacity={0.65} blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  )
}

function TouchSoil({ onPlant }) {
  const painting = useRef(false)
  const lastPt = useRef(null)

  const tryPlant = (point, force) => {
    const x = Math.max(-7.5, Math.min(7.5, point.x))
    const z = Math.max(-7.5, Math.min(7.5, point.z))
    if (!force && lastPt.current && Math.hypot(x - lastPt.current.x, z - lastPt.current.z) < 0.72) return
    lastPt.current = { x, z }
    onPlant(x, z)
  }

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.03, 0]}
      onPointerDown={(e) => {
        e.stopPropagation()
        painting.current = true
        tryPlant(e.point, true)
      }}
      onPointerMove={(e) => {
        if (!painting.current) return
        e.stopPropagation()
        tryPlant(e.point, false)
      }}
      onPointerUp={() => {
        painting.current = false
        lastPt.current = null
      }}
      onPointerLeave={() => {
        painting.current = false
        lastPt.current = null
      }}
    >
      <planeGeometry args={[60, 60]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
  )
}

export default function TouchBloomMeadow({ paused, recipientName }) {
  const mobile = isMobileDevice()
  const maxFlowers = mobile ? 55 : 110
  const [flowers, setFlowers] = useState([])
  const [orbitUnlocked, setOrbitUnlocked] = useState(false)
  const noteIdx = useRef(0)

  const plantAt = (x, z, silent = false) => {
    if (!silent) {
      ensureAudio()
      playChime(noteIdx.current, 0.16, 1.9, Math.max(-0.7, Math.min(0.7, x / 7)))
    }
    noteIdx.current++
    setFlowers((prev) => [
      ...prev.slice(-(maxFlowers - 1)),
      {
        id: Date.now() + Math.random(),
        x,
        z,
        height: 0.75 + Math.random() * 1.15,
        bendX: (Math.random() - 0.5) * 0.28,
        bendZ: (Math.random() - 0.5) * 0.28,
        scale: 0.8 + Math.random() * 0.55,
        petals: 6 + Math.floor(Math.random() * 4),
        palette: FLOWER_PALETTES[noteIdx.current % FLOWER_PALETTES.length],
        seed: Math.random() * 10,
      },
    ])
  }

  const showerBouquet = () => {
    ensureAudio()
    playSparkleBurst()
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3
      const r = 1.1 + Math.random() * 3.8
      setTimeout(() => {
        plantAt(Math.cos(a) * r, Math.sin(a) * r, true)
      }, i * 55)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2
        plantAt(Math.cos(a) * 1.6, Math.sin(a) * 1.6, true)
      }
    }, 250)
    return () => clearTimeout(t)
  }, [])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#050208' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 52 : 44, near: 0.1, far: 120, position: [0, 5.2, 8.2] }}
      >
        <color attach="background" args={['#050208']} />
        <fog attach="fog" args={['#050208', 12, 32]} />
        <ambientLight intensity={0.7} color="#ffe0ec" />
        <pointLight position={[2, 7, 4]} intensity={24} color="#ffc2d6" />

        {flowers.map((f) => (
          <BloomedFlower key={f.id} flower={f} paused={paused} />
        ))}

        <AmbientPollen paused={paused} />

        {!orbitUnlocked && <TouchSoil onPlant={(x, z) => plantAt(x, z, false)} />}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[100, 100]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [180, 40]}
            mixBlur={mobile ? 0 : 0.3}
            mixStrength={48}
            mirror={0.92}
            color="#0e0712"
            metalness={0.22}
            roughness={0.5}
          />
        </mesh>

        <OrbitControls
          enabled={orbitUnlocked}
          enableDamping
          dampingFactor={0.05}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={4}
          maxDistance={16}
          target={[0, 0.8, 0]}
        />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.76} intensity={0.68} radius={0.6} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Top Controls */}
      <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 6, zIndex: 20, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: '88vw' }}>
        <button onClick={() => setOrbitUnlocked((v) => !v)} className="hg-pill">
          {orbitUnlocked ? '🌱 Tap to Plant' : '🔄 Rotate View'}
        </button>
        <button onClick={showerBouquet} className="hg-pill">
          💐 Bouquet Shower
        </button>
        <button onClick={() => setFlowers([])} className="hg-pill">
          ✦ Clear
        </button>
      </div>

      {recipientName?.trim() && (
        <div
          style={{
            position: 'absolute',
            bottom: mobile ? 76 : 86,
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: '"Cormorant Garamond", serif',
            fontStyle: 'italic',
            fontSize: mobile ? 15 : 18,
            color: 'rgba(255,220,235,0.85)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            textShadow: '0 2px 12px rgba(0,0,0,0.8)',
          }}
        >
          Every touch blooms for Prasanna · Maa · Nanna · Pandi ({flowers.length})
        </div>
      )}
    </div>
  )
}
