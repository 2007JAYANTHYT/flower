import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playSparkleBurst } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

function RingBox({ opened, answeredYes, onOpen, paused }) {
  const rootRef = useRef()
  const lidRef = useRef()
  const ringRef = useRef()
  const openT = useRef(0)
  const dp = useRef(null)

  const diamondGeo = useMemo(() => {
    // Classic brilliant-cut silhouette using double cone / faceted octahedron
    const g = new THREE.OctahedronGeometry(0.32, 1)
    g.scale(1, 0.85, 1)
    return g
  }, [])

  useFrame(({ clock }, dt) => {
    openT.current += ((opened ? 1 : 0) - openT.current) * Math.min(1, dt * 3.2)
    const o = openT.current

    if (rootRef.current && !paused) {
      rootRef.current.position.y = 1.05 + Math.sin(clock.elapsedTime * 1.4) * 0.05
      rootRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.45) * 0.14
    }
    if (lidRef.current) {
      lidRef.current.rotation.x = -o * 1.85
    }
    if (ringRef.current) {
      ringRef.current.position.y = 0.25 + o * 0.65
      ringRef.current.scale.setScalar(0.65 + o * 0.48 + (answeredYes ? Math.sin(clock.elapsedTime * 4) * 0.04 : 0))
      if (!paused) ringRef.current.rotation.y += dt * (answeredYes ? 1.2 : 0.45)
    }
  })

  return (
    <group
      ref={rootRef}
      position={[0, 1.05, 0]}
      onPointerDown={(e) => { dp.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => {
        if (!dp.current) return
        const d = Math.hypot(e.clientX - dp.current.x, e.clientY - dp.current.y)
        dp.current = null
        if (d < 16 && !opened) { e.stopPropagation(); onOpen() }
      }}
    >
      {/* Velvet Lower Base */}
      <mesh position={[0, -0.1, 0]}>
        <boxGeometry args={[2.1, 0.85, 2.1]} />
        <meshStandardMaterial color="#3b0818" roughness={0.75} metalness={0.12} />
      </mesh>
      {/* Gold Trim Rim */}
      <mesh position={[0, 0.33, 0]}>
        <boxGeometry args={[2.14, 0.06, 2.14]} />
        <meshStandardMaterial color="#f5cf87" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Inner Silk Cushion */}
      <mesh position={[0, 0.26, 0]}>
        <boxGeometry args={[1.82, 0.2, 1.82]} />
        <meshStandardMaterial color="#19040b" roughness={0.85} />
      </mesh>

      {/* Hinged Lid */}
      <group ref={lidRef} position={[0, 0.36, -1.04]}>
        <mesh position={[0, 0.22, 1.04]}>
          <boxGeometry args={[2.12, 0.46, 2.12]} />
          <meshStandardMaterial color="#4a0b20" roughness={0.72} metalness={0.14} />
        </mesh>
        <mesh position={[0, 0.01, 1.04]}>
          <boxGeometry args={[2.15, 0.05, 2.15]} />
          <meshStandardMaterial color="#f5cf87" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>

      {/* Diamond Solitaire Ring */}
      <group ref={ringRef} position={[0, 0.35, 0]}>
        {/* Platinum / Rose-gold Band */}
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[0.46, 0.065, 18, 48]} />
          <meshStandardMaterial color="#f4e6d8" metalness={0.95} roughness={0.08} />
        </mesh>
        {/* Prong Setting */}
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.14, 0.08, 0.16, 6]} />
          <meshStandardMaterial color="#f5cf87" metalness={0.95} roughness={0.12} />
        </mesh>
        {/* Sparkling Diamond */}
        <mesh geometry={diamondGeo} position={[0, 0.72, 0]}>
          <meshStandardMaterial
            color="#eef9ff"
            emissive="#cceeff"
            emissiveIntensity={0.85}
            metalness={0.35}
            roughness={0.05}
            flatShading
          />
        </mesh>
        <pointLight position={[0, 0.9, 0]} color="#fff2d6" intensity={opened ? 10 : 1.5} distance={6} />
      </group>
    </group>
  )
}

function CelebrationShower({ active, paused }) {
  const count = isMobileDevice() ? 700 : 1600
  const ref = useRef()
  const { geo, vel } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const v = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 14, Math.random() * 10 + 1, (Math.random() - 0.5) * 12], i * 3)
      v.set([(Math.random() - 0.5) * 0.4, -(0.6 + Math.random() * 1.2), (Math.random() - 0.5) * 0.4], i * 3)
      c.setHSL(i % 2 === 0 ? 0.94 + Math.random() * 0.05 : 0.11 + Math.random() * 0.04, 0.85, 0.72)
      c.toArray(col, i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geo: g, vel: v }
  }, [count])

  useFrame((_, dt) => {
    if (!active || paused || !ref.current) return
    const p = geo.attributes.position.array
    const step = Math.min(dt, 0.05)
    for (let i = 0; i < count; i++) {
      p[i * 3] += vel[i * 3] * step
      p[i * 3 + 1] += vel[i * 3 + 1] * step
      p[i * 3 + 2] += vel[i * 3 + 2] * step
      if (p[i * 3 + 1] < 0.08) {
        p[i * 3 + 1] = 10.5
        p[i * 3] = (Math.random() - 0.5) * 14
      }
    }
    geo.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={geo} visible={active}>
      <pointsMaterial size={0.11} vertexColors transparent opacity={0.92} blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  )
}

export default function VelvetRingProposal({ playId, paused, recipientName, senderName, proposalQuestion }) {
  const [opened, setOpened] = useState(false)
  const [answeredYes, setAnsweredYes] = useState(false)
  const [askCount, setAskCount] = useState(0)
  const mobile = isMobileDevice()

  useEffect(() => {
    setOpened(false)
    setAnsweredYes(false)
    setAskCount(0)
  }, [playId])

  const openBox = () => {
    ensureAudio()
    setOpened(true)
    playSparkleBurst()
  }

  const sayYes = () => {
    ensureAudio()
    setAnsweredYes(true)
    playSparkleBurst()
    setTimeout(() => playChime(11, 0.24, 2.8), 260)
  }

  const titleName = recipientName?.trim() ? `${recipientName.trim()}, ` : ''
  const questionText = proposalQuestion?.trim() || 'Will you marry me?'

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#070205' }}>
      <Canvas
        key={playId}
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 48 : 40, near: 0.1, far: 120, position: [0, 3.2, 6.2] }}
      >
        <color attach="background" args={['#070205']} />
        <fog attach="fog" args={['#070205', 10, 30]} />
        <ambientLight intensity={0.8} color="#ffe3ec" />
        <spotLight position={[0, 8, 4]} angle={0.55} penumbra={0.9} intensity={42} color="#fff3d6" />
        <pointLight position={[-4, 4, 3]} intensity={16} color="#ff85ad" />

        <RingBox opened={opened} answeredYes={answeredYes} onOpen={openBox} paused={paused} />
        <CelebrationShower active={answeredYes} paused={paused} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[100, 100]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [200, 50]}
            mixBlur={mobile ? 0 : 0.35}
            mixStrength={54}
            mirror={0.93}
            color="#12060c"
            metalness={0.25}
            roughness={0.48}
          />
        </mesh>

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.05} minDistance={3.5} maxDistance={11} target={[0, 1.4, 0]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.76} intensity={0.72} radius={0.6} />
          <Vignette eskil={false} offset={0.28} darkness={0.6} />
        </EffectComposer>
      </Canvas>

      {/* Bottom Interactive Card */}
      <div
        style={{
          position: 'absolute',
          bottom: mobile ? 76 : 86,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(430px, 92vw)',
          textAlign: 'center',
          zIndex: 20,
        }}
      >
        {!opened ? (
          <button
            onClick={openBox}
            className="hg-pill"
            style={{
              minHeight: 46,
              padding: '0 24px',
              background: 'rgba(180, 22, 68, 0.48)',
              borderColor: 'rgba(255, 215, 165, 0.72)',
              fontSize: 14.5,
            }}
          >
            💍 Tap the Velvet Box to Open
          </button>
        ) : (
          <div
            style={{
              padding: mobile ? '16px 16px' : '20px 22px',
              borderRadius: 22,
              border: '1px solid rgba(255, 210, 165, 0.42)',
              background: 'rgba(18, 6, 12, 0.82)',
              backdropFilter: 'blur(16px)',
              color: '#fff6f9',
              boxShadow: '0 18px 46px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#ffd49b', marginBottom: 6 }}>
              {answeredYes ? 'She Said Yes ✦ Forever Begins' : 'One Question From My Heart'}
            </div>
            <div style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: mobile ? 26 : 32, fontWeight: 600, lineHeight: 1.15, marginBottom: 10 }}>
              {answeredYes
                ? `Forever yours${recipientName?.trim() ? `, ${recipientName.trim()}` : ''}! 💍❤️`
                : `${titleName}${questionText}`}
            </div>
            {!answeredYes ? (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={sayYes}
                  className="intro-btn-primary"
                  style={{ padding: '11px 22px', fontSize: 13.5 }}
                >
                  💍 Yes, Forever!
                </button>
                <button
                  onClick={() => {
                    ensureAudio()
                    playChime(3 + askCount, 0.16, 1.8)
                    setAskCount((c) => c + 1)
                  }}
                  className="hg-pill"
                >
                  {askCount === 0 ? '✨ Think About It…' : askCount === 1 ? '🌹 Ask Me Nicely!' : '💖 Okay, Tap Yes!'}
                </button>
              </div>
            ) : (
              <div style={{ fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic', fontSize: 16.5, color: '#ffbfd8' }}>
                {senderName?.trim() ? `— All my love, ${senderName.trim()}` : '— Every tomorrow is ours.'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
