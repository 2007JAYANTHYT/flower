import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playFireworkPop } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

const FORMATIONS = ['peony', 'heart', 'willow', 'sakura']

function InfinityRibbon({ paused, mobile }) {
  const count = mobile ? 12000 : 26000
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const aT = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      aT.set([Math.random(), (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, Math.random()], i * 4)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aT', new THREE.BufferAttribute(aT, 4))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPx: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec4 aT;
        uniform float uTime, uPx;
        varying float vHue;
        varying float vAlpha;
        void main() {
          float s = fract(aT.x + uTime * (0.045 + 0.02 * aT.w)) * 6.2831853;
          float denom = 1.0 + sin(s) * sin(s);
          float scale = 4.6;
          vec3 center = vec3(
            scale * cos(s) / denom,
            2.9 + sin(s * 2.0) * 0.85,
            scale * sin(s) * cos(s) / denom * 1.45
          );
          float twist = s * 1.5;
          vec3 offset = vec3(
            cos(twist) * aT.y * 0.28,
            sin(twist) * aT.y * 0.28 + aT.z * 0.14,
            aT.z * 0.22
          );
          vec3 p = center + offset;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.3 + aT.w * 1.9) * uPx * (8.5 / -mv.z);
          vHue = 0.5 + 0.5 * sin(s * 2.0 + uTime);
          vAlpha = (0.35 + 0.65 * sin(uTime * 2.4 + aT.w * 30.0) * 0.5 + 0.5) * 0.72;
        }
      `,
      fragmentShader: `
        varying float vHue, vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vAlpha;
          vec3 col = mix(vec3(1.0, 0.24, 0.48), vec3(1.0, 0.82, 0.52), vHue);
          gl_FragColor = vec4(col * a * 1.35, a);
        }
      `,
    })
    return { geo: g, mat: m }
  }, [])

  const heartRef = useRef()
  useFrame((_, dt) => {
    if (!paused) {
      mat.uniforms.uTime.value += Math.min(dt, 0.05)
      if (heartRef.current) {
        heartRef.current.rotation.y += dt * 0.55
        const beat = 1 + 0.07 * Math.pow(Math.max(0, Math.sin(mat.uniforms.uTime.value * 3.1)), 6)
        heartRef.current.scale.setScalar(beat)
      }
    }
  })

  return (
    <group>
      <points geometry={geo} material={mat} />
      <group ref={heartRef} position={[0, 2.95, 0]}>
        <mesh>
          <octahedronGeometry args={[0.58, 1]} />
          <meshBasicMaterial color="#ff5c8a" wireframe transparent opacity={0.65} toneMapped={false} />
        </mesh>
        <mesh>
          <octahedronGeometry args={[0.3, 0]} />
          <meshBasicMaterial color="#ffd99b" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function FireworkBurst({ burst, paused }) {
  const count = 420
  const pointsRef = useRef()
  const ageRef = useRef(0)

  const { geo, vel } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const v = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()

    for (let i = 0; i < count; i++) {
      pos.set([burst.x, burst.y, burst.z], i * 3)
      let vx = 0, vy = 0, vz = 0

      if (burst.kind === 'heart') {
        const t = (i / count) * Math.PI * 2
        const hx = 16 * Math.pow(Math.sin(t), 3)
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
        const sp = 0.25 + Math.random() * 0.04
        vx = hx * sp
        vy = hy * sp
        vz = (Math.random() - 0.5) * 0.9
        c.setHSL(0.95 + Math.random() * 0.06, 0.95, 0.65)
      } else if (burst.kind === 'sakura') {
        const a = (i / count) * Math.PI * 10
        const r = (Math.cos(2.5 * a) * 2.5 + 1.8) * (0.85 + Math.random() * 0.35)
        vx = Math.cos(a) * r
        vy = Math.sin(a) * r
        vz = (Math.random() - 0.5) * 1.4
        c.setHSL(0.91 + Math.random() * 0.08, 0.85, 0.78)
      } else if (burst.kind === 'willow') {
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        const sp = 2.6 + Math.random() * 2.4
        vx = Math.sin(ph) * Math.cos(th) * sp
        vy = Math.cos(ph) * sp + 1.2
        vz = Math.sin(ph) * Math.sin(th) * sp
        c.setHSL(0.11 + Math.random() * 0.05, 0.95, 0.72)
      } else {
        // Peony layered ring
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        const sp = (i % 2 === 0 ? 3.5 : 2.1) + (Math.random() - 0.5) * 0.45
        vx = Math.sin(ph) * Math.cos(th) * sp
        vy = Math.cos(ph) * sp
        vz = Math.sin(ph) * Math.sin(th) * sp
        c.setHSL(burst.hue + Math.random() * 0.09, 0.9, 0.68)
      }

      v.set([vx, vy, vz], i * 3)
      c.toArray(col, i * 3)
    }

    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geo: g, vel: v }
  }, [burst])

  useFrame((_, dt) => {
    if (!pointsRef.current || paused) return
    const step = Math.min(dt, 0.05)
    ageRef.current += step
    const a = ageRef.current
    const p = geo.attributes.position.array
    const drag = Math.pow(0.45, step)
    const grav = burst.kind === 'willow' ? 2.4 : 1.7

    for (let i = 0; i < count; i++) {
      vel[i * 3] *= drag
      vel[i * 3 + 1] = vel[i * 3 + 1] * drag - grav * step
      vel[i * 3 + 2] *= drag
      p[i * 3] += vel[i * 3] * step
      p[i * 3 + 1] += vel[i * 3 + 1] * step
      p[i * 3 + 2] += vel[i * 3 + 2] * step
    }
    geo.attributes.position.needsUpdate = true
    pointsRef.current.material.opacity = Math.max(0, 1 - a / 2.9)
  })

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial size={0.14} vertexColors transparent opacity={1} blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  )
}

function SkyTarget({ onBurst }) {
  const downPos = useRef(null)
  return (
    <mesh
      position={[0, 4, 0]}
      onPointerDown={(e) => {
        downPos.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        if (!downPos.current) return
        const dist = Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y)
        downPos.current = null
        if (dist > 14) return
        e.stopPropagation()
        onBurst(e.point.x * 0.45, Math.max(2.8, Math.min(10, e.point.y)), e.point.z * 0.45)
      }}
    >
      <sphereGeometry args={[28, 24, 16]} />
      <meshBasicMaterial transparent opacity={0} side={THREE.BackSide} />
    </mesh>
  )
}

export default function InfinityFireworks({ paused, recipientName }) {
  const [bursts, setBursts] = useState([])
  const [finale, setFinale] = useState(true)
  const kindIdx = useRef(0)
  const mobile = isMobileDevice()

  const launchBurst = (x = (Math.random() - 0.5) * 12, y = 4.5 + Math.random() * 4.5, z = -3 - Math.random() * 5, fromUser = false) => {
    if (fromUser) ensureAudio()
    const kind = FORMATIONS[kindIdx.current % FORMATIONS.length]
    kindIdx.current++
    playFireworkPop(Math.max(-0.85, Math.min(0.85, x / 10)))
    setBursts((prev) => [
      ...prev.slice(-8),
      { id: Date.now() + Math.random(), x, y, z, kind, hue: Math.random() },
    ])
  }

  useEffect(() => {
    if (!finale || paused) return
    const id = setInterval(() => {
      launchBurst()
    }, 1550)
    return () => clearInterval(id)
  }, [finale, paused])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#040107' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 52 : 44, near: 0.1, far: 160, position: [0, 3.6, 12.5] }}
      >
        <color attach="background" args={['#040107']} />
        <fog attach="fog" args={['#040107', 16, 48]} />
        <ambientLight intensity={0.45} color="#ffd0e0" />

        <InfinityRibbon paused={paused} mobile={mobile} />
        {bursts.map((b) => (
          <FireworkBurst key={b.id} burst={b} paused={paused} />
        ))}

        <SkyTarget onBurst={(x, y, z) => launchBurst(x, y, z, true)} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[140, 140]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [220, 60]}
            mixBlur={mobile ? 0 : 0.35}
            mixStrength={55}
            mirror={0.94}
            color="#0d0510"
            metalness={0.25}
            roughness={0.45}
          />
        </mesh>

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.04} minDistance={6} maxDistance={24} target={[0, 3.2, -1]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.72} intensity={0.8} radius={0.65} />
          <Vignette eskil={false} offset={0.28} darkness={0.6} />
        </EffectComposer>
      </Canvas>

      <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 8, zIndex: 20 }}>
        <button onClick={() => setFinale((f) => !f)} className="hg-pill">
          {finale ? '🎆 Auto' : '🎆 Manual'}
        </button>
        <button onClick={() => launchBurst(undefined, undefined, undefined, true)} className="hg-pill">
          ✨ Burst
        </button>
      </div>

      {recipientName?.trim() && (
        <div
          style={{
            position: 'absolute',
            top: 24,
            left: 24,
            fontFamily: '"Cormorant Garamond", serif',
            fontStyle: 'italic',
            fontSize: 22,
            color: 'rgba(255, 224, 236, 0.85)',
            pointerEvents: 'none',
            textShadow: '0 2px 14px rgba(255, 80, 130, 0.45)',
          }}
        >
          Forever &amp; always, for my Prasanna · Maa · Nanna · Pandi
        </div>
      )}
    </div>
  )
}
