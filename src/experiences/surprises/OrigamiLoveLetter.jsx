import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ensureAudio, playChime, playSparkleBurst } from '../../audio/soundscape'
import { getReflectorResolution, getSafeDpr, isMobileDevice } from '../../utils/device'

function createOrigamiPetalGeo(width = 0.72, length = 1.65) {
  // Faceted origami fold geometry (diamond-ridge spine down the middle)
  const geo = new THREE.BufferGeometry()
  const verts = new Float32Array([
    // base -> left -> mid-ridge -> right -> tip (faceted triangles)
    0, 0, 0,
    -width * 0.52, length * 0.48, 0.14,
    0, length * 0.52, -0.06,

    0, 0, 0,
    0, length * 0.52, -0.06,
    width * 0.52, length * 0.48, 0.14,

    -width * 0.52, length * 0.48, 0.14,
    0, length, 0.24,
    0, length * 0.52, -0.06,

    0, length * 0.52, -0.06,
    0, length, 0.24,
    width * 0.52, length * 0.48, 0.14,
  ])
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3))
  geo.computeVertexNormals()
  return geo
}

function SparkleBurst({ burstId }) {
  const count = 1200
  const pointsRef = useRef()
  const ageRef = useRef(0)

  useEffect(() => {
    ageRef.current = 0
  }, [burstId])

  const { geo, vel } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const v = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      pos.set([0, 2.1, 0.25], i * 3)
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      const sp = 1.2 + Math.random() * 4.2
      v.set([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + 1.2, Math.sin(ph) * Math.sin(th) * sp], i * 3)
      c.setHSL(0.95 + Math.random() * 0.14, 0.85, 0.72 + Math.random() * 0.2)
      c.toArray(col, i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geo: g, vel: v }
  }, [burstId])

  useFrame((_, dt) => {
    if (!burstId || !pointsRef.current) return
    ageRef.current += Math.min(dt, 0.05)
    const p = geo.attributes.position.array
    for (let i = 0; i < count; i++) {
      p[i * 3] += vel[i * 3] * dt * 0.85
      p[i * 3 + 1] += (vel[i * 3 + 1] - ageRef.current * 2.4) * dt * 0.85
      p[i * 3 + 2] += vel[i * 3 + 2] * dt * 0.85
    }
    geo.attributes.position.needsUpdate = true
    pointsRef.current.material.opacity = Math.max(0, 1 - ageRef.current / 2.6)
  })

  if (!burstId) return null
  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial size={0.09} vertexColors transparent opacity={1} blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  )
}

function SealedEnvelope({ opened, onOpen, paused }) {
  const groupRef = useRef()
  const flapRef = useRef()
  const openT = useRef(0)
  const floatT = useRef(0)

  const flapGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-1.85, 0)
    s.lineTo(1.85, 0)
    s.lineTo(0, -1.25)
    s.closePath()
    return new THREE.ShapeGeometry(s)
  }, [])

  useFrame((_, dt) => {
    if (!paused) floatT.current += Math.min(dt, 0.05)
    if (opened) openT.current = Math.min(1, openT.current + dt * 0.95)
    else openT.current = Math.max(0, openT.current - dt * 1.4)

    const t = openT.current
    if (groupRef.current) {
      groupRef.current.position.y = 2.0 + Math.sin(floatT.current * 1.4) * 0.08 - t * 3.4
      groupRef.current.rotation.y = Math.sin(floatT.current * 0.6) * 0.12
      groupRef.current.scale.setScalar(Math.max(0.001, 1 - t * 0.72))
      groupRef.current.visible = t < 0.98
    }
    if (flapRef.current) {
      flapRef.current.rotation.x = -t * 2.4
    }
  })

  const downPos = useRef(null)

  return (
    <group
      ref={groupRef}
      position={[0, 2.0, 0]}
      onPointerDown={(e) => { downPos.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => {
        if (!downPos.current) return
        const d = Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y)
        downPos.current = null
        if (d < 16 && !opened) { e.stopPropagation(); onOpen() }
      }}
    >
      {/* Velvet Envelope Body */}
      <mesh>
        <boxGeometry args={[3.7, 2.35, 0.16]} />
        <meshStandardMaterial color="#2a0d19" roughness={0.55} metalness={0.18} />
      </mesh>
      {/* Gold Border Trim */}
      <mesh position={[0, 0, 0.082]}>
        <ringGeometry args={[1.6, 1.65, 4]} />
        <meshBasicMaterial color="#e6b87d" transparent opacity={0.12} />
      </mesh>
      {/* Top Flap */}
      <group ref={flapRef} position={[0, 1.17, 0.09]}>
        <mesh geometry={flapGeo}>
          <meshStandardMaterial color="#3b1224" roughness={0.45} metalness={0.22} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* Golden Crimson Wax Seal */}
      <group position={[0, -0.05, 0.14]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.45, 0.1, 28]} />
          <meshStandardMaterial color="#c9184a" emissive="#ff3366" emissiveIntensity={0.45} roughness={0.28} metalness={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.055]}>
          <torusGeometry args={[0.28, 0.03, 12, 32]} />
          <meshStandardMaterial color="#ffd180" emissive="#ffb74d" emissiveIntensity={0.6} metalness={0.8} roughness={0.2} />
        </mesh>
        <pointLight color="#ff7aa8" intensity={3.2} distance={5} />
      </group>
    </group>
  )
}

function OrigamiLotus({ opened, selectedIdx, onSelectPetal, paused }) {
  const groupRef = useRef()
  const bloomT = useRef(0)
  const petalGeo = useMemo(() => createOrigamiPetalGeo(0.76, 1.75), [])
  const innerGeo = useMemo(() => createOrigamiPetalGeo(0.56, 1.32), [])
  const targetRotY = useRef(0)

  const petals = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const isInner = i < 4
        const ringIdx = isInner ? i : i - 4
        const ringCount = isInner ? 4 : 8
        const angle = (ringIdx / ringCount) * Math.PI * 2 + (isInner ? 0.35 : 0)
        return { i, isInner, angle }
      }),
    []
  )

  useEffect(() => {
    if (selectedIdx !== null) {
      targetRotY.current = -petals[selectedIdx].angle
    }
  }, [selectedIdx, petals])

  useFrame((_, dt) => {
    if (opened) bloomT.current = Math.min(1, bloomT.current + dt * 0.65)
    else bloomT.current = Math.max(0, bloomT.current - dt * 1.4)

    if (!groupRef.current) return
    const b = bloomT.current
    const ease = b * b * (3 - 2 * b)
    groupRef.current.position.y = 0.55 + ease * 1.35
    groupRef.current.scale.setScalar(Math.max(0.001, ease))
    groupRef.current.visible = ease > 0.01

    if (selectedIdx !== null) {
      // smoothly turn selected petal toward viewer
      let diff = targetRotY.current - groupRef.current.rotation.y
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      groupRef.current.rotation.y += diff * Math.min(1, dt * 3.5)
    } else if (!paused) {
      groupRef.current.rotation.y += dt * 0.24
    }
  })

  const petalDown = useRef(null)

  return (
    <group ref={groupRef} position={[0, 1.9, 0]}>
      {/* Glowing Stamen Core */}
      <mesh position={[0, 0.35, 0]}>
        <icosahedronGeometry args={[0.26, 1]} />
        <meshBasicMaterial color="#ffe4a3" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.6, 0]} color="#ffb7d2" intensity={8} distance={8} />

      {petals.map((p) => {
        const isSel = selectedIdx === p.i
        const tilt = (p.isInner ? 0.55 : 0.98) * (0.35 + 0.65 * (opened ? 1 : 0))
        return (
          <group key={p.i} rotation={[0, p.angle, 0]}>
            <mesh
              geometry={p.isInner ? innerGeo : petalGeo}
              position={[0, 0, p.isInner ? 0.16 : 0.28]}
              rotation={[tilt + (isSel ? 0.16 : 0), 0, 0]}
              onPointerDown={(e) => { petalDown.current = { x: e.clientX, y: e.clientY } }}
              onPointerUp={(e) => {
                if (!petalDown.current) return
                const d = Math.hypot(e.clientX - petalDown.current.x, e.clientY - petalDown.current.y)
                petalDown.current = null
                if (d < 16) { e.stopPropagation(); onSelectPetal(p.i) }
              }}
            >
              <meshPhysicalMaterial
                color={isSel ? '#ffd2e4' : p.isInner ? '#ff8fb8' : '#e64d84'}
                emissive={isSel ? '#ff5c93' : '#7a1940'}
                emissiveIntensity={isSel ? 1.15 : 0.28}
                roughness={0.22}
                metalness={0.18}
                clearcoat={0.9}
                flatShading
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export default function OrigamiLoveLetter({ playId, paused, recipientName, senderName, loveNote, petalMessages }) {
  const [opened, setOpened] = useState(false)
  const [burstId, setBurstId] = useState(0)
  const [selectedPetal, setSelectedPetal] = useState(null)
  const [cardCollapsed, setCardCollapsed] = useState(false)
  const mobile = isMobileDevice()

  useEffect(() => {
    setOpened(false)
    setBurstId(0)
    setSelectedPetal(null)
    setCardCollapsed(false)
  }, [playId])

  const handleOpen = () => {
    ensureAudio()
    setOpened(true)
    setBurstId((b) => b + 1)
    setSelectedPetal(0)
    playSparkleBurst()
  }

  const handleSelectPetal = (idx) => {
    ensureAudio()
    setSelectedPetal(idx)
    setCardCollapsed(false)
    playChime(idx, 0.2, 2.2)
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#070307' }}>
      <Canvas
        key={playId}
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: mobile ? 46 : 40, near: 0.1, far: 120, position: [0, 3.3, 7.2] }}
      >
        <color attach="background" args={['#070307']} />
        <fog attach="fog" args={['#070307', 12, 32]} />
        <ambientLight intensity={0.75} color="#ffdbe9" />
        <pointLight position={[4, 6, 5]} intensity={24} color="#ffc2d6" />
        <spotLight position={[-5, 9, 3]} angle={0.5} penumbra={1} intensity={35} color="#ffe4b5" />

        <SealedEnvelope opened={opened} onOpen={handleOpen} paused={paused} />
        <SparkleBurst burstId={burstId} />
        <OrigamiLotus opened={opened} selectedIdx={selectedPetal} onSelectPetal={handleSelectPetal} paused={paused} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[100, 100]} />
          <MeshReflectorMaterial
            resolution={getReflectorResolution()}
            blur={mobile ? [0, 0] : [200, 50]}
            mixBlur={mobile ? 0 : 0.35}
            mixStrength={52}
            mirror={0.92}
            color="#120911"
            metalness={0.2}
            roughness={0.55}
          />
        </mesh>

        <OrbitControls enableDamping dampingFactor={0.05} maxPolarAngle={Math.PI / 2 - 0.05} minDistance={4} maxDistance={13} target={[0, 1.9, 0]} />
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.78} intensity={0.62} radius={0.58} />
          <Vignette eskil={false} offset={0.28} darkness={0.58} />
        </EffectComposer>
      </Canvas>

      {/* Sealed Call-To-Action */}
      {!opened && (
        <div
          style={{
            position: 'absolute',
            bottom: 92,
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center',
            zIndex: 20,
            width: '90vw',
          }}
        >
          <button
            onClick={handleOpen}
            className="hg-pill"
            style={{
              padding: '0 22px',
              minHeight: 44,
              background: 'rgba(201, 24, 74, 0.42)',
              borderColor: 'rgba(255, 190, 210, 0.7)',
              fontSize: 14,
            }}
          >
            💌 Tap the Wax Seal to Unfold Your Lotus
          </button>
        </div>
      )}

      {/* Opened Love Letter & Petal Secret Panel */}
      {opened && (
        <div
          style={
            mobile
              ? {
                  position: 'absolute',
                  bottom: 74,
                  left: 12,
                  right: 12,
                  background: 'rgba(18, 8, 16, 0.8)',
                  border: '1px solid rgba(255, 185, 210, 0.34)',
                  backdropFilter: 'blur(14px)',
                  borderRadius: 18,
                  padding: cardCollapsed ? '10px 14px' : '14px 16px',
                  color: '#fff2f7',
                  zIndex: 20,
                }
              : {
                  position: 'absolute',
                  top: 20,
                  right: 20,
                  width: 'min(340px, 88vw)',
                  background: 'rgba(18, 8, 16, 0.72)',
                  border: '1px solid rgba(255, 185, 210, 0.32)',
                  backdropFilter: 'blur(16px)',
                  borderRadius: 20,
                  padding: '18px 20px',
                  color: '#fff2f7',
                  zIndex: 20,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
                }
          }
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: cardCollapsed ? 0 : 6 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#ff9ec0' }}>
              {recipientName?.trim() ? `For ${recipientName.trim()}` : 'A Letter in Origami'}
            </div>
            {mobile && (
              <button className="hg-mini-btn" onClick={() => setCardCollapsed((c) => !c)}>
                {cardCollapsed ? '▴' : '▾'}
              </button>
            )}
          </div>
          {!cardCollapsed && (
            <>
              <p style={{ fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic', fontSize: mobile ? 15.5 : 18, lineHeight: 1.4, margin: '0 0 8px' }}>
                “{loveNote}”
              </p>
              {senderName?.trim() && (
                <div style={{ fontSize: 12, color: 'rgba(255,215,230,0.75)', marginBottom: 8 }}>
                  — Always yours, {senderName.trim()}
                </div>
              )}
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: '#ffd39b', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                    Petal {(selectedPetal ?? 0) + 1} of 12
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleSelectPetal(((selectedPetal ?? 0) - 1 + 12) % 12)} className="hg-mini-btn">
                      ‹
                    </button>
                    <button onClick={() => handleSelectPetal(((selectedPetal ?? 0) + 1) % 12)} className="hg-mini-btn">
                      ›
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.45, color: '#ffe6ef' }}>
                  {petalMessages[selectedPetal ?? 0]}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
