import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial, Html } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

const SHAPES = ['rose', 'heart', 'crown']
const DEFAULT_WISHES = [
  'May every quiet night glow warm for you',
  'Always wishing you endless skies & gentle light',
  'Here is to a thousand more dreams together',
  'You are my favorite star in every constellation',
  'Never stop blooming, near or far',
]

function sampleConstellation(shape, count = 260) {
  const pts = []
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2
    let x = 0, y = 0, z = (Math.sin(i * 7.13) * 0.5)
    if (shape === 'rose') {
      // 5-petal polar rose curve r = cos(5/2 * theta)
      const a = (i / count) * Math.PI * 4
      const r = 4.6 * Math.cos(2.5 * a) + 0.8 * Math.sin(5 * a)
      x = Math.cos(a) * r
      y = Math.sin(a) * r
      z = Math.sin(a * 3) * 0.7
    } else if (shape === 'heart') {
      const s = 0.31
      x = s * 16 * Math.pow(Math.sin(t), 3)
      y = s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
      z = Math.sin(t * 2) * 0.55
    } else {
      // Celestial lotus crown / diamond star ring
      const ring = i % 2 === 0 ? 1 : 0.58
      const r = (3.8 + 1.4 * Math.cos(6 * t)) * ring
      x = Math.cos(t) * r
      y = Math.sin(t) * r * 0.75 + Math.abs(Math.sin(3 * t)) * 1.1 - 0.5
      z = Math.cos(5 * t) * 0.65
    }
    pts.push(new THREE.Vector3(x, y + 7.2, z - 12))
  }
  return pts
}

function ConstellationSky({ shapeIdx, paused }) {
  const count = 260
  const shapes = useMemo(() => SHAPES.map((s) => sampleConstellation(s, count)), [])
  const currentPos = useMemo(() => shapes[0].map((v) => v.clone()), [shapes])
  const ptsGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      shapes[0][i].toArray(pos, i * 3)
      c.setHSL(0.08 + (i % 9) * 0.015, 0.9, 0.75 + (i % 4) * 0.05)
      c.toArray(col, i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [shapes])

  const lineGeo = useMemo(() => {
    const pairs = []
    for (let i = 0; i < count; i++) {
      pairs.push(i, (i + 1) % count)
      if (i % 3 === 0) pairs.push(i, (i + 7) % count)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pairs.length * 3), 3))
    return { geo: g, pairs }
  }, [])

  const tRef = useRef(0)
  useFrame((_, dt) => {
    if (!paused) tRef.current += Math.min(dt, 0.05)
    const target = shapes[shapeIdx % shapes.length]
    const pArr = ptsGeo.attributes.position.array
    const lArr = lineGeo.geo.attributes.position.array
    const lerpSpeed = Math.min(1, dt * 3.2)

    for (let i = 0; i < count; i++) {
      const tp = target[i]
      const cp = currentPos[i]
      const shimmerY = Math.sin(tRef.current * 1.4 + i * 0.31) * 0.08
      const shimmerX = Math.cos(tRef.current * 1.1 + i * 0.19) * 0.06
      cp.x += (tp.x + shimmerX - cp.x) * lerpSpeed
      cp.y += (tp.y + shimmerY - cp.y) * lerpSpeed
      cp.z += (tp.z - cp.z) * lerpSpeed
      pArr[i * 3] = cp.x
      pArr[i * 3 + 1] = cp.y
      pArr[i * 3 + 2] = cp.z
    }
    ptsGeo.attributes.position.needsUpdate = true

    for (let k = 0; k < lineGeo.pairs.length; k++) {
      const idx = lineGeo.pairs[k]
      const cp = currentPos[idx]
      lArr[k * 3] = cp.x
      lArr[k * 3 + 1] = cp.y
      lArr[k * 3 + 2] = cp.z
    }
    lineGeo.geo.attributes.position.needsUpdate = true
  })

  return (
    <group>
      <points geometry={ptsGeo}>
        <pointsMaterial size={0.22} vertexColors transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
      <lineSegments geometry={lineGeo.geo}>
        <lineBasicMaterial color="#ffd89c" transparent opacity={0.26} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
    </group>
  )
}

function Starfield({ paused }) {
  const ref = useRef()
  const geo = useMemo(() => {
    const n = 2200
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      const r = 45 + Math.random() * 65
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI * 0.46
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.cos(phi) + 1
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 8
      c.setHSL(0.55 + Math.random() * 0.14, 0.4, 0.7 + Math.random() * 0.3)
      c.toArray(col, i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])

  useFrame((_, dt) => {
    if (ref.current && !paused) ref.current.rotation.y += dt * 0.006
  })

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.18} vertexColors transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}

function AmbientLanterns({ paused }) {
  const count = 110
  const meshRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 24,
        z: -4 - Math.random() * 34,
        speed: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        scale: 0.18 + Math.random() * 0.22,
        hue: i % 3 === 0 ? '#ff9d5c' : i % 3 === 1 ? '#ffc977' : '#ff7b89',
      })),
    []
  )

  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffb45c',
        toneMapped: false,
      }),
    []
  )

  useEffect(() => {
    if (!meshRef.current) return
    const c = new THREE.Color()
    seeds.forEach((s, i) => {
      c.set(s.hue).multiplyScalar(1.35)
      meshRef.current.setColorAt(i, c)
    })
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
  }, [seeds])

  const tRef = useRef(0)
  useFrame((_, dt) => {
    if (!meshRef.current) return
    if (!paused) tRef.current += Math.min(dt, 0.05)
    const t = tRef.current
    for (let i = 0; i < count; i++) {
      const s = seeds[i]
      const y = ((s.y + t * s.speed) % 25) + 0.35
      const swayX = Math.sin(t * 0.6 + s.phase) * 0.65
      const swayZ = Math.cos(t * 0.45 + s.phase) * 0.45
      const fade = Math.min(1, y * 0.7) * (1 - Math.max(0, (y - 21) / 4))
      dummy.position.set(s.x + swayX, y, s.z + swayZ)
      dummy.rotation.set(Math.sin(t + s.phase) * 0.08, t * 0.3 + s.phase, Math.cos(t + s.phase) * 0.08)
      dummy.scale.setScalar(s.scale * Math.max(0.001, fade))
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    }
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[null, mat, count]}>
      <cylinderGeometry args={[0.42, 0.3, 1.0, 8]} />
    </instancedMesh>
  )
}

function HeroLantern({ lantern, paused }) {
  const ref = useRef()
  const ageRef = useRef(0)
  const [visibleTag, setVisibleTag] = useState(true)

  useFrame((_, dt) => {
    if (!ref.current) return
    if (!paused) ageRef.current += Math.min(dt, 0.05)
    const a = ageRef.current
    ref.current.position.y = lantern.y + a * 0.92
    ref.current.position.x = lantern.x + Math.sin(a * 1.1 + lantern.seed) * 0.55
    ref.current.position.z = lantern.z + Math.cos(a * 0.8 + lantern.seed) * 0.35
    ref.current.rotation.y = a * 0.4
    if (a > 7.5 && visibleTag) setVisibleTag(false)
  })

  return (
    <group ref={ref} position={[lantern.x, lantern.y, lantern.z]}>
      <mesh>
        <cylinderGeometry args={[0.26, 0.18, 0.62, 12]} />
        <meshBasicMaterial color="#ffd588" toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.62, 12, 12]} />
        <meshBasicMaterial color="#ff9d42" transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {visibleTag && (
        <Html center distanceFactor={14} position={[0, 0.65, 0]}>
          <div
            style={{
              background: 'rgba(12, 10, 22, 0.72)',
              border: '1px solid rgba(255, 200, 130, 0.45)',
              color: '#ffe8c8',
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontFamily: '"Cormorant Garamond", serif',
              fontStyle: 'italic',
              whiteSpace: 'nowrap',
              backdropFilter: 'blur(8px)',
              pointerEvents: 'none',
              boxShadow: '0 4px 18px rgba(255, 160, 60, 0.25)',
            }}
          >
            ✦ {lantern.text}
          </div>
        </Html>
      )}
    </group>
  )
}

function MountainRidge() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(140, 28, 90, 14)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i)
      const h = y > -13 ? (Math.sin(x * 0.09) * 2.5 + Math.cos(x * 0.23) * 1.4 + Math.sin(x * 0.47) * 0.5) * ((y + 14) / 28) : 0
      p.setZ(i, Math.max(0, h * 1.8))
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} position={[0, 1.5, -34]} rotation={[-0.25, 0, 0]}>
      <meshStandardMaterial color="#090c1c" roughness={1} />
    </mesh>
  )
}

function ClickTarget({ onLaunch }) {
  const downPos = useRef(null)
  const recordDown = (e) => {
    downPos.current = { x: e.clientX, y: e.clientY }
  }
  const handleUp = (e, mode) => {
    if (!downPos.current) return
    const dist = Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y)
    downPos.current = null
    if (dist > 14) return
    e.stopPropagation()
    const pt = e.point
    if (mode === 'lake') {
      onLaunch(Math.max(-14, Math.min(14, pt.x)), 0.4, Math.max(-24, Math.min(2, pt.z)))
    } else {
      onLaunch(Math.max(-14, Math.min(14, pt.x)), Math.max(0.5, Math.min(6, pt.y * 0.45)), -8 - Math.random() * 8)
    }
  }
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
        onPointerDown={recordDown}
        onPointerUp={(e) => handleUp(e, 'lake')}
      >
        <planeGeometry args={[120, 120]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
      <mesh
        position={[0, 8, -16]}
        onPointerDown={recordDown}
        onPointerUp={(e) => handleUp(e, 'sky')}
      >
        <planeGeometry args={[90, 36]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  )
}

export default function WishLanternSky({ paused, recipientName }) {
  const [shapeIdx, setShapeIdx] = useState(0)
  const [wishText, setWishText] = useState('')
  const [lanterns, setLanterns] = useState([])
  const wishCounter = useRef(0)
  const mobile = isMobileDevice()

  const releaseLantern = (x = (Math.random() - 0.5) * 8, y = 0.4, z = -5 - Math.random() * 6) => {
    ensureAudio()
    const custom = wishText.trim()
    const fallback = recipientName?.trim()
      ? `For ${recipientName.trim()}: ${DEFAULT_WISHES[wishCounter.current % DEFAULT_WISHES.length]}`
      : DEFAULT_WISHES[wishCounter.current % DEFAULT_WISHES.length]
    const text = custom || fallback
    wishCounter.current++
    if (custom) setWishText('')
    playChime(wishCounter.current, 0.2, 2.4, Math.max(-0.8, Math.min(0.8, x / 12)))
    setLanterns((prev) => [
      ...prev.slice(-10),
      { id: Date.now() + Math.random(), x, y, z, text, seed: Math.random() * 10 },
    ])
  }

  // Launch one gentle starter lantern when entering
  useEffect(() => {
    const t = setTimeout(() => releaseLantern(0, 0.4, -7), 600)
    return () => clearTimeout(t)
  }, [])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#030612' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 54 : 46, near: 0.1, far: 250, position: [0, 3.2, 11] }}
      >
        <color attach="background" args={['#040716']} />
        <fog attach="fog" args={['#040716', 18, 65]} />
        <ambientLight intensity={0.45} color="#4d6090" />
        <pointLight position={[0, 10, -15]} intensity={14} color="#ffaa55" />

        <Starfield paused={paused} />
        <ConstellationSky shapeIdx={shapeIdx} paused={paused} />
        <AmbientLanterns paused={paused} />
        <MountainRidge />

        {lanterns.map((l) => (
          <HeroLantern key={l.id} lantern={l} paused={paused} />
        ))}

        {/* Reflective Midnight Lake */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[180, 180]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [220, 60]}
            mixBlur={mobile ? 0 : 0.45}
            mixStrength={42}
            mirror={0.88}
            color="#0b1124"
            metalness={0.35}
            roughness={0.45}
          />
        </mesh>

        <ClickTarget onLaunch={releaseLantern} />
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minPolarAngle={0.25}
          minDistance={6}
          maxDistance={24}
          target={[0, 3.8, -8]}
        />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.78} intensity={0.75} radius={0.65} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Interactive Controls */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          right: 18,
          display: 'flex',
          gap: 8,
          zIndex: 20,
          flexWrap: 'wrap',
        }}
      >
        <button
          onClick={() => {
            setShapeIdx((i) => (i + 1) % SHAPES.length)
            playChime(7, 0.16, 1.8)
          }}
          className="hg-pill"
        >
          ✦ Constellation: {SHAPES[shapeIdx].toUpperCase()}
        </button>
      </div>

      {/* Bottom Wish Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          releaseLantern()
        }}
        style={{
          position: 'absolute',
          bottom: 84,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 8,
          zIndex: 20,
          width: 'min(440px, 90vw)',
        }}
      >
        <input
          value={wishText}
          onChange={(e) => setWishText(e.target.value)}
          placeholder="Write a wish & release a sky lantern (or click the lake)…"
          maxLength={68}
          style={{
            flex: 1,
            padding: '10px 16px',
            borderRadius: 999,
            border: '1px solid rgba(255, 200, 140, 0.35)',
            background: 'rgba(8, 12, 26, 0.72)',
            color: '#fff2e2',
            fontSize: 13,
            outline: 'none',
            backdropFilter: 'blur(12px)',
          }}
        />
        <button type="submit" className="hg-pill" style={{ background: 'rgba(255, 165, 80, 0.25)', borderColor: 'rgba(255, 195, 120, 0.55)' }}>
          🏮 Release
        </button>
      </form>
    </div>
  )
}
