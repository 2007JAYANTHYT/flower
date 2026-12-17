import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playHeartbeat } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

const MOODS = [
  { name: 'Crimson Velvet', primary: '#ff2b5e', secondary: '#ff96b2', auroraA: '#ff3377', auroraB: '#ffb36b' },
  { name: 'Moonlight Sapphire', primary: '#49b8ff', secondary: '#b8e8ff', auroraA: '#35d0ff', auroraB: '#7b5cff' },
  { name: 'Golden Dawn', primary: '#ffb347', secondary: '#fff0b3', auroraA: '#ff9933', auroraB: '#ff528e' },
  { name: 'Sakura Pearl', primary: '#ff7fb5', secondary: '#ffe6f3', auroraA: '#ff94cb', auroraB: '#9e8cff' },
  { name: 'Cosmic Aurora', primary: '#57ffc6', secondary: '#d1ffef', auroraA: '#42ffc2', auroraB: '#b967ff' },
]

function buildCurvedPetalGeometry(width = 1.0, height = 1.4, cup = 0.35, curl = 0.42) {
  const geo = new THREE.PlaneGeometry(width, height, 14, 18)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i) + height * 0.5 // 0 at base -> height at tip
    const v = y / height
    const u = x / (width * 0.5)
    // Taper width toward base and round top petal silhouette
    const env = Math.sin(Math.pow(v, 0.7) * Math.PI * 0.92) * (0.28 + 0.72 * Math.sin(v * Math.PI * 0.75))
    const px = u * width * 0.5 * Math.max(0.08, env)
    const cupZ = (1 - u * u) * Math.sin(v * Math.PI) * cup
    const tipCurlZ = -Math.pow(Math.max(0, v - 0.55) / 0.45, 2) * curl
    const py = y * (1 - 0.14 * Math.pow(v, 2))
    p.setXYZ(i, px, py, cupZ + tipCurlZ)
  }
  geo.computeVertexNormals()
  return geo
}

function AuroraCurtain({ mood, paused }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uColA: { value: new THREE.Color(mood.auroraA) },
          uColB: { value: new THREE.Color(mood.auroraB) },
        },
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying float vWave;
          void main() {
            vUv = uv;
            vec3 p = position;
            float w = sin(p.x * 0.25 + uTime * 0.45) * 1.4 + cos(p.x * 0.55 - uTime * 0.35) * 0.7;
            p.z += w;
            vWave = w;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColA, uColB;
          varying vec2 vUv;
          varying float vWave;
          void main() {
            float streaks = 0.5 + 0.5 * sin(vUv.x * 28.0 + uTime * 0.8 + sin(vUv.x * 7.0) * 2.5);
            float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
            float horiz = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
            vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(vUv.x * 6.0 + uTime * 0.3));
            float alpha = vert * horiz * (0.14 + 0.26 * streaks);
            gl_FragColor = vec4(col * alpha * 1.6, alpha);
          }
        `,
      }),
    []
  )

  const targetColA = useMemo(() => new THREE.Color(), [])
  const targetColB = useMemo(() => new THREE.Color(), [])

  useFrame((_, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    targetColA.set(mood.auroraA)
    targetColB.set(mood.auroraB)
    mat.uniforms.uColA.value.lerp(targetColA, 0.05)
    mat.uniforms.uColB.value.lerp(targetColB, 0.05)
  })

  return (
    <group position={[0, 7.5, -14]}>
      <mesh material={mat}>
        <planeGeometry args={[46, 15, 64, 16]} />
      </mesh>
      <mesh material={mat} position={[4, 1.5, -4]} rotation={[0, -0.25, 0]}>
        <planeGeometry args={[44, 13, 64, 16]} />
      </mesh>
    </group>
  )
}

function StardustHalo({ mood, pulseRef, paused }) {
  const count = 4200
  const pointer = useRef(new THREE.Vector3())
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 1.6 + Math.pow(Math.random(), 0.7) * 5.2
      const y = (Math.random() - 0.35) * 5.2 + 2.4
      pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3)
      seed.set([Math.random(), Math.random(), a], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPointer: { value: new THREE.Vector3() },
        uCol1: { value: new THREE.Color(mood.primary) },
        uCol2: { value: new THREE.Color(mood.secondary) },
        uPx: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uPulse, uPx;
        uniform vec3 uPointer;
        varying float vAlpha;
        varying float vMix;
        void main() {
          float ang = aSeed.z + uTime * (0.14 + aSeed.x * 0.16);
          float rad = length(position.xz) + sin(uTime * 0.9 + aSeed.y * 10.0) * 0.18 + uPulse * 0.9;
          vec3 p = vec3(cos(ang) * rad, position.y + sin(uTime * 0.7 + aSeed.x * 12.0) * 0.25, sin(ang) * rad);
          vec3 diff = uPointer - p;
          float d = length(diff);
          p += normalize(diff + vec3(0.001)) * smoothstep(3.5, 0.0, d) * 0.65;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.6 + aSeed.y * 2.4 + uPulse * 2.0) * uPx * (8.0 / -mv.z);
          vAlpha = (0.35 + 0.65 * sin(uTime * 2.0 + aSeed.x * 40.0) * 0.5 + 0.5) * 0.7;
          vMix = aSeed.x;
        }
      `,
      fragmentShader: `
        uniform vec3 uCol1, uCol2;
        varying float vAlpha, vMix;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vAlpha;
          vec3 c = mix(uCol1, uCol2, vMix);
          gl_FragColor = vec4(c * a * 1.4, a);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [])

  const targetCol1 = useMemo(() => new THREE.Color(), [])
  const targetCol2 = useMemo(() => new THREE.Color(), [])

  useFrame(({ pointer: ndc }, dt) => {
    if (!paused) mat.uniforms.uTime.value += Math.min(dt, 0.05)
    mat.uniforms.uPulse.value = pulseRef.current
    pointer.current.set(ndc.x * 4.5, ndc.y * 3.5 + 2.6, 0)
    mat.uniforms.uPointer.value.lerp(pointer.current, 0.1)
    targetCol1.set(mood.primary)
    targetCol2.set(mood.secondary)
    mat.uniforms.uCol1.value.lerp(targetCol1, 0.05)
    mat.uniforms.uCol2.value.lerp(targetCol2, 0.05)
  })

  return <points geometry={geo} material={mat} />
}

function CrystalRose({ mood, pulseRef, onHeartbeat, paused }) {
  const groupRef = useRef()
  const ringRef = useRef()
  const petalGeos = useMemo(
    () => [
      buildCurvedPetalGeometry(0.68, 1.05, 0.28, 0.14),
      buildCurvedPetalGeometry(0.95, 1.32, 0.34, 0.3),
      buildCurvedPetalGeometry(1.18, 1.56, 0.38, 0.45),
    ],
    []
  )

  const petals = useMemo(() => {
    const arr = []
    const GOLDEN = 2.3999632
    const total = 34
    for (let i = 0; i < total; i++) {
      const k = i / (total - 1)
      const tier = k < 0.26 ? 0 : k < 0.62 ? 1 : 2
      const angle = i * GOLDEN
      const r = 0.08 + k * 0.42
      const tilt = 0.22 + k * 0.92
      arr.push({ angle, r, tilt, tier, scale: 0.72 + k * 0.55, y: 0.05 - k * 0.12 })
    }
    return arr
  }, [])

  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(mood.primary),
        emissive: new THREE.Color(mood.primary),
        emissiveIntensity: 0.44,
        roughness: 0.14,
        metalness: 0.18,
        transparent: true,
        opacity: 0.9,
        iridescence: 1.0,
        iridescenceIOR: 1.38,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        side: THREE.DoubleSide,
      }),
    []
  )

  const stemCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.05, 0),
        new THREE.Vector3(-0.08, 1.0, 0.05),
        new THREE.Vector3(0.06, 2.0, -0.04),
        new THREE.Vector3(0, 2.85, 0),
      ]),
    []
  )

  const targetRoseCol = useMemo(() => new THREE.Color(), [])

  useFrame((_, dt) => {
    if (!paused && groupRef.current) {
      groupRef.current.rotation.y += dt * 0.22
    }
    pulseRef.current = Math.max(0, pulseRef.current - dt * 1.45)
    const beat = 1 + pulseRef.current * 0.16
    if (groupRef.current) groupRef.current.scale.setScalar(beat)

    targetRoseCol.set(mood.primary)
    mat.color.lerp(targetRoseCol, 0.06)
    mat.emissive.lerp(targetRoseCol, 0.06)
    mat.emissiveIntensity = 0.38 + pulseRef.current * 1.35

    if (ringRef.current) {
      const s = 1 + (1 - pulseRef.current) * 8
      ringRef.current.scale.setScalar(pulseRef.current > 0.02 ? s : 0.001)
      ringRef.current.material.opacity = pulseRef.current * 0.85
    }
  })

  return (
    <group>
      {/* Stem */}
      <mesh>
        <tubeGeometry args={[stemCurve, 28, 0.055, 10, false]} />
        <meshStandardMaterial color="#1f4a3c" roughness={0.35} metalness={0.4} />
      </mesh>

      {/* Bloom Head */}
      <group
        ref={groupRef}
        position={[0, 2.88, 0]}
        onPointerDown={(e) => { groupRef.current._dp = { x: e.clientX, y: e.clientY } }}
        onPointerUp={(e) => {
          const dp = groupRef.current?._dp
          if (!dp) return
          groupRef.current._dp = null
          if (Math.hypot(e.clientX - dp.x, e.clientY - dp.y) < 16) {
            e.stopPropagation()
            onHeartbeat()
          }
        }}
      >
        {/* Glowing Heart Core */}
        <mesh position={[0, 0.28, 0]}>
          <sphereGeometry args={[0.22, 24, 24]} />
          <meshBasicMaterial color={mood.secondary} toneMapped={false} />
        </mesh>

        {petals.map((p, idx) => (
          <group key={idx} rotation={[0, p.angle, 0]} position={[0, p.y, 0]}>
            <mesh
              geometry={petalGeos[p.tier]}
              material={mat}
              position={[0, 0, p.r]}
              rotation={[p.tilt, 0, 0]}
              scale={p.scale}
            />
          </group>
        ))}
      </group>

      {/* Expanding Heartbeat Shockwave Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[0.85, 0.96, 64]} />
        <meshBasicMaterial color={mood.secondary} transparent opacity={0} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function CrystalAuroraRose({ paused }) {
  const [moodIdx, setMoodIdx] = useState(0)
  const pulseRef = useRef(0)
  const mood = MOODS[moodIdx]
  const mobile = isMobileDevice()

  const triggerHeartbeat = () => {
    ensureAudio()
    pulseRef.current = 1.0
    setMoodIdx((i) => (i + 1) % MOODS.length)
    playHeartbeat()
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#040208' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 46 : 40, near: 0.1, far: 150, position: [0, 3.6, 6.8] }}
      >
        <color attach="background" args={['#040208']} />
        <fog attach="fog" args={['#040208', 12, 36]} />

        <ambientLight intensity={0.75} color="#e8d6ff" />
        <pointLight position={[3, 6, 4]} intensity={22} color={mood.secondary} />
        <pointLight position={[-4, 4, -3]} intensity={18} color={mood.primary} />
        <spotLight position={[0, 9, 2]} angle={0.6} penumbra={0.9} intensity={30} color="#ffffff" />

        <AuroraCurtain mood={mood} paused={paused} />
        <StardustHalo mood={mood} pulseRef={pulseRef} paused={paused} />
        <CrystalRose mood={mood} pulseRef={pulseRef} onHeartbeat={triggerHeartbeat} paused={paused} />

        {/* Reflective Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[120, 120]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [200, 50]}
            mixBlur={mobile ? 0 : 0.3}
            mixStrength={45}
            mirror={0.9}
            color="#0d0812"
            metalness={0.2}
            roughness={0.55}
          />
        </mesh>

        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          maxPolarAngle={Math.PI / 2 - 0.04}
          minDistance={3.2}
          maxDistance={14}
          target={[0, 2.4, 0]}
        />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.76} intensity={0.65} radius={0.6} />
          <Vignette eskil={false} offset={0.3} darkness={0.6} />
        </EffectComposer>
      </Canvas>

      <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 8, zIndex: 20 }}>
        <button onClick={triggerHeartbeat} className="hg-pill" style={{ borderColor: mood.secondary }}>
          💓 {mood.name}
        </button>
      </div>
    </div>
  )
}
