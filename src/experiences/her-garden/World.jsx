import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette, DepthOfField } from '@react-three/postprocessing'
import { Terrain, Grass, SpriteFlowers, LeafSprites, SpriteScale, Sky, Clouds, SUN, FOG } from './world/Landscape'
import { Pollen, DriftingPetals, LightRays } from './world/Atmosphere'
import Flowers from './flowers/Flowers'
import PhotoFlowers from './garden/PhotoFlowers'
import Butterflies from './creatures/Butterflies'
import Rabbits from './creatures/Rabbits'
import CameraDirector from './camera/CameraDirector'
import { windUniforms } from './shaders/wind'
import { live } from './store'
import { reel, resetTod } from './night/tod'
import { NightGrade } from './night/NightGrade'
import Fireflies from './night/Fireflies'
import NightFlowers from './night/NightFlowers'
import FireflyHearts from './night/FireflyHearts'
import DayNightFlowers from './night/DayNightFlowers'
import RealGrass from './night/RealGrass'
import { ReelDriver, ReelCamera, applyTime, updateOverlay } from './night/Reel'

const QUALITY = {
  mobile: { flowers: 0.25, grass: 16000, realGrass: 32000, sprites: 40000, leaves: 22000, butterflies: 8, shadows: 512, dof: false },
  low: { flowers: 0.45, grass: 60000, realGrass: 90000, sprites: 160000, leaves: 90000, butterflies: 14, shadows: 1024, dof: false },
  medium: { flowers: 0.7, grass: 100000, realGrass: 140000, sprites: 260000, leaves: 160000, butterflies: 18, shadows: 2048, dof: false },
  high: { flowers: 1, grass: 140000, realGrass: 200000, sprites: 380000, leaves: 240000, butterflies: 24, shadows: 2048, dof: true },
}

function Clock({ isReel, paused }) {
  useFrame((_, dt) => {
    if (isReel) {
      live.time = 40 + reel.t
      windUniforms.uTime.value = live.time
      updateOverlay(reel.t)
    } else if (!paused) {
      live.time += Math.min(dt, 0.05)
      windUniforms.uTime.value = live.time
    }
  }, -10)
  return null
}

function Sun({ mapSize }) {
  const light = useRef()
  useFrame(({ camera }) => {
    const l = light.current
    if (!l) return
    l.target.position.set(camera.position.x, camera.position.y - 1, camera.position.z - 6)
    l.position.copy(l.target.position).addScaledVector(SUN, 40)
    l.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={light}
      intensity={2.3}
      color="#ffb877"
      castShadow
      shadow-mapSize={[mapSize, mapSize]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
      shadow-camera-left={-14}
      shadow-camera-right={14}
      shadow-camera-top={14}
      shadow-camera-bottom={-14}
      shadow-camera-near={1}
      shadow-camera-far={90}
    />
  )
}

export default function World({ quality = 'high', isReel = true, paused = false, playId = 0, recipientName = '' }) {
  const q = QUALITY[quality] || QUALITY.high
  const { scene } = useThree()

  useEffect(() => {
    resetTod()
    applyTime(0, scene)
  }, [isReel, playId, scene])

  const fireflyText = recipientName?.trim() ? `for ${recipientName.trim()}` : 'for you'

  return (
    <>
      <Clock isReel={isReel} paused={paused} />
      <SpriteScale />
      <fog attach="fog" args={[FOG.color, FOG.near, FOG.far]} />
      <hemisphereLight args={['#ffd9b4', '#4f6a2a', 1.05]} />
      <Sun mapSize={q.shadows} />
      <Sky />
      <Clouds />
      <Terrain />
      <Grass count={isReel ? Math.round(q.grass * 0.5) : q.grass} />
      {isReel && <RealGrass blades={q.realGrass} />}
      <LeafSprites count={q.leaves} />
      <SpriteFlowers count={q.sprites} />
      {!isReel && <Flowers density={q.flowers * 0.5} />}
      <PhotoFlowers quality={quality === 'mobile' ? 'low' : quality} />
      {!isReel && <Rabbits />}
      <Butterflies count={q.butterflies} />
      <Pollen />
      <DriftingPetals />
      <LightRays />
      {isReel ? <><ReelDriver paused={paused} playId={playId} /><ReelCamera /></> : <CameraDirector />}
      {isReel && <DayNightFlowers count={quality === 'mobile' ? 420 : undefined} />}
      <NightFlowers count={quality === 'mobile' ? 240 : undefined} />
      <Fireflies />
      {isReel && <FireflyHearts text={fireflyText} />}
      <EffectComposer multisampling={0}>
        {q.dof ? <DepthOfField worldFocusDistance={4.5} worldFocusRange={9} bokehScale={2.2} /> : <></>}
        <NightGrade />
        <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.25} intensity={0.45} radius={0.65} />
        <Vignette eskil={false} offset={0.35} darkness={0.42} />
      </EffectComposer>
    </>
  )
}
