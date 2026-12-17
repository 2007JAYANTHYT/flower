import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Billboard, Text } from '@react-three/drei'
import gsap from 'gsap'
import TypographyFlower from './TypographyFlower'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'
import quoteFontUrl from '../fonts/quote.woff?url'

function Lighting() {
  return (
    <>
      <ambientLight intensity={1} color="#ffe6ee" />
      <pointLight position={[3, 8, 5]} intensity={40} distance={30} color="#ffb3c8" />
      <spotLight position={[-6, 10, -4]} angle={0.5} penumbra={1} intensity={60} color="#ffe2b8" />
    </>
  )
}

function ClosingQuote({ visible, text }) {
  const ref = useRef()
  useLayoutEffect(() => {
    if (ref.current) ref.current.fillOpacity = 0
  }, [])
  useEffect(() => {
    const t = ref.current
    if (!t) return
    gsap.to(t, { fillOpacity: visible ? 0.92 : 0, duration: visible ? 2.4 : 0.4, ease: 'sine.inOut' })
  }, [visible])
  return (
    <Billboard position={[0, 9.4, 0]}>
      <Text
        ref={ref}
        font={quoteFontUrl}
        fontSize={0.38}
        lineHeight={1.28}
        letterSpacing={0.01}
        maxWidth={11}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
        color="#ffe1ec"
        material-toneMapped={false}
      >
        {text}
      </Text>
    </Billboard>
  )
}

export default function Experience({ atlas, flower, playId, paused, quoteText }) {
  const [free, setFree] = useState(false)
  const tlRef = useRef(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uAssemble: { value: 0 },
      uBudScale: { value: 0.16 },
      uBloom: { value: 0 },
      uLeaf: { value: 0 },
      uLeafOpen: { value: 0 },
      uSway: { value: 0 },
      uDust: { value: 0 },
      uB0: { value: STEM.P0 },
      uB1: { value: STEM.P1 },
      uB2: { value: STEM.P2 },
      uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])

  useLayoutEffect(() => {
    setFree(false)
    const tl = createGrowthTimeline(uniforms, cam, { onComplete: () => setFree(true) })
    tlRef.current = tl
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
    } else if (pausedRef.current) {
      tl.pause()
    }
    return () => {
      tl.kill()
      tlRef.current = null
    }
  }, [uniforms, cam, playId])

  useEffect(() => {
    const tl = tlRef.current
    if (!tl) return
    if (paused) tl.pause()
    else if (tl.progress() < 1) tl.play()
  }, [paused])

  useFrame((_, dt) => {
    if (!pausedRef.current) {
      uniforms.uTime.value += Math.min(dt, 0.05)
    }
  })

  return (
    <>
      <color attach="background" args={['#070306']} />
      <fogExp2 attach="fog" args={['#070306', 0.03]} />
      <Lighting />
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <ParticleSystem uniforms={uniforms} />
      <ReflectiveFloor />
      <ClosingQuote
        visible={free}
        text={quoteText || 'Love has no language,\nyet every language knows how to express it.'}
      />
      <CameraController cam={cam} uniforms={uniforms} free={free} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.35} radius={0.6} />
        <Vignette eskil={false} offset={0.3} darkness={0.6} />
      </EffectComposer>
    </>
  )
}
