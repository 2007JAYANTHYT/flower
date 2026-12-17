import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playSparkleBurst } from '../../audio/soundscape'
import { getSafeDpr, isMobileDevice } from '../../utils/device'

const MILESTONES = [
  { label: 'Step 1 · First Spark', text: 'The moment everything quietly changed when our paths crossed.' },
  { label: 'Step 2 · Late-Night Laughs', text: 'Every conversation that turned minutes into hours without us noticing.' },
  { label: 'Step 3 · Through Every Season', text: 'Every small kindness, hand held, and quiet storm weathered together.' },
  { label: 'Step 4 · Right Here, Now', text: 'Looking at everything we have built — and knowing I want every tomorrow with you.' },
  { label: 'Summit · Forever', text: 'Will you walk every step ahead with me?' },
]

function MemoryStepScene({ stepIdx, onNextStep, paused }) {
  const { camera } = useThree()
  const camTarget = useRef(new THREE.Vector3())
  const archRef = useRef()

  const orbs = useMemo(
    () =>
      MILESTONES.map((_, i) => ({
        x: Math.sin(i * 0.9) * 1.4,
        y: 0.9 + i * 0.95,
        z: -i * 4.2,
      })),
    []
  )

  const starGeo = useMemo(() => {
    const n = isMobileDevice() ? 700 : 1600
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 28, Math.random() * 14 - 1, -Math.random() * 26 + 4], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame(({ clock }, dt) => {
    const activeOrb = orbs[Math.min(stepIdx, orbs.length - 1)]
    const desiredPos = new THREE.Vector3(activeOrb.x * 0.45, activeOrb.y + 1.15, activeOrb.z + 5.2)
    camera.position.lerp(desiredPos, Math.min(1, dt * 2.5))
    camTarget.current.lerp(new THREE.Vector3(activeOrb.x, activeOrb.y + 0.35, activeOrb.z - 2.0), Math.min(1, dt * 2.8))
    camera.lookAt(camTarget.current)

    if (archRef.current && !paused) {
      archRef.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.04
    }
  })

  const summit = orbs[orbs.length - 1]

  return (
    <group>
      <points geometry={starGeo}>
        <pointsMaterial size={0.09} color="#ffd8eb" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>

      {orbs.map((o, i) => {
        const lit = i <= stepIdx
        const current = i === stepIdx
        return (
          <group
            key={i}
            position={[o.x, o.y, o.z]}
            onClick={(e) => {
              e.stopPropagation()
              if (i === stepIdx + 1) onNextStep()
            }}
          >
            <mesh scale={current ? 1.25 : lit ? 1 : 0.72}>
              <sphereGeometry args={[0.38, 20, 20]} />
              <meshStandardMaterial
                color={lit ? '#ff7aa8' : '#3a2234'}
                emissive={current ? '#ffb8d4' : lit ? '#ff427d' : '#1a0c18'}
                emissiveIntensity={current ? 1.45 : lit ? 0.65 : 0.15}
                roughness={0.25}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.62, 0.025, 10, 32]} />
              <meshBasicMaterial color={lit ? '#ffd39b' : '#55324a'} transparent opacity={lit ? 0.85 : 0.3} toneMapped={false} />
            </mesh>
          </group>
        )
      })}

      {/* Glowing Twin-Heart Summit Archway */}
      <group ref={archRef} position={[summit.x, summit.y + 0.5, summit.z - 2.6]}>
        <mesh>
          <torusGeometry args={[2.1, 0.06, 14, 64, Math.PI]} />
          <meshBasicMaterial color={stepIdx === orbs.length - 1 ? '#ffd89c' : '#ff6b9d'} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshBasicMaterial color="#ffe8c2" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

export default function MemoryProposalPath({ playId, paused, recipientName, senderName, proposalQuestion }) {
  const [stepIdx, setStepIdx] = useState(0)
  const [accepted, setAccepted] = useState(false)
  const mobile = isMobileDevice()

  useEffect(() => {
    setStepIdx(0)
    setAccepted(false)
  }, [playId])

  const advanceStep = () => {
    ensureAudio()
    if (stepIdx < MILESTONES.length - 1) {
      const next = stepIdx + 1
      setStepIdx(next)
      if (next === MILESTONES.length - 1) playSparkleBurst()
      else playChime(next * 2, 0.22, 2.4)
    }
  }

  const isSummit = stepIdx === MILESTONES.length - 1
  const current = MILESTONES[stepIdx]
  const displayHeadline = isSummit
    ? `${recipientName?.trim() ? `${recipientName.trim()}, ` : ''}${proposalQuestion?.trim() || 'Will you marry me?'}`
    : current.label

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#05020a' }}>
      <Canvas
        key={playId}
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 54 : 46, near: 0.1, far: 120, position: [0, 2.1, 5.2] }}
      >
        <color attach="background" args={['#05020a']} />
        <fog attach="fog" args={['#05020a', 8, 32]} />
        <ambientLight intensity={0.65} color="#ffd8ea" />
        <pointLight position={[0, 8, 4]} intensity={20} color="#ffc2d6" />

        <MemoryStepScene stepIdx={stepIdx} onNextStep={advanceStep} paused={paused} />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.75} intensity={0.72} radius={0.6} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Milestone / Proposal Card */}
      <div
        style={{
          position: 'absolute',
          bottom: mobile ? 76 : 86,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(440px, 92vw)',
          background: 'rgba(14, 6, 18, 0.82)',
          border: '1px solid rgba(255, 195, 222, 0.35)',
          backdropFilter: 'blur(16px)',
          borderRadius: 22,
          padding: mobile ? '14px 16px' : '18px 22px',
          textAlign: 'center',
          color: '#fff6fa',
          zIndex: 20,
          boxShadow: '0 16px 42px rgba(0,0,0,0.55)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 10 }}>
          {MILESTONES.map((_, i) => (
            <span
              key={i}
              style={{
                width: i === stepIdx ? 22 : 8,
                height: 6,
                borderRadius: 99,
                background: i <= stepIdx ? '#ff85b3' : 'rgba(255,255,255,0.2)',
                transition: 'all 0.25s',
              }}
            />
          ))}
        </div>

        <div style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: mobile ? 23 : 28, fontWeight: 600, marginBottom: 6 }}>
          {accepted ? `Forever Starts Today 💐` : displayHeadline}
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, lineHeight: 1.5, color: 'rgba(255,232,244,0.85)' }}>
          {accepted
            ? senderName?.trim()
              ? `With all my heart — ${senderName.trim()}`
              : 'Every step ahead, hand in hand.'
            : current.text}
        </p>

        {!isSummit ? (
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            {stepIdx > 0 && (
              <button onClick={() => setStepIdx((i) => Math.max(0, i - 1))} className="hg-pill">
                ‹ Back
              </button>
            )}
            <button onClick={advanceStep} className="intro-btn-primary" style={{ padding: '10px 22px', fontSize: 13.5 }}>
              Next Step Together ›
            </button>
          </div>
        ) : !accepted ? (
          <button
            onClick={() => {
              ensureAudio()
              setAccepted(true)
              playSparkleBurst()
            }}
            className="intro-btn-primary"
            style={{ padding: '11px 24px', fontSize: 14 }}
          >
            💐 Yes! Forever &amp; Always
          </button>
        ) : null}
      </div>
    </div>
  )
}
