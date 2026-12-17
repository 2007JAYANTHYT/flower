import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PATH, heightAt } from '../world/terrain'
import { SUN, FOG } from '../world/Landscape'
import { tod, todAt, reel, sm, MOON, DUR, CODE, SCENE_H } from './tod'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/600.css'
import '@fontsource/great-vibes/400.css'

const SUN_DAY = new THREE.Vector3(-0.5, 0.2, -0.84).normalize()
const SUN_SET = new THREE.Vector3(-0.56, -0.05, -0.83).normalize()
const FOG_DAY = new THREE.Color('#e9c59a')
const FOG_DUSK = new THREE.Color('#e0957f')
const FOG_NIGHT = new THREE.Color('#7a7f96')
export { DUR }

export function applyTime(t, scene) {
  const { dusk, night, bloom } = todAt(t)
  tod.uDusk.value = dusk
  tod.uNight.value = night
  tod.uBloomT.value = bloom
  SUN.copy(SUN_DAY).lerp(SUN_SET, sm(4, 11, t)).lerp(MOON, night).normalize()
  FOG.color.copy(FOG_DAY).lerp(FOG_DUSK, dusk).lerp(FOG_NIGHT, night)
  if (scene?.fog) scene.fog.color.copy(FOG.color)
}

const P0 = 0.19, P1 = 0.282, STOP = 16.5
const _a = new THREE.Vector3(), _b = new THREE.Vector3()
const ease = (x) => x * x * (3 - 2 * x)

export function walkPose(t, pos, look, fwd = new THREE.Vector3()) {
  const u = Math.min(t / STOP, 1)
  const p = P0 + (P1 - P0) * (u * (2 - u))
  const a = PATH.getPointAt(p, _a)
  const dir = PATH.getPointAt(Math.min(p + 0.03, 1), _b).sub(a).setY(0).normalize()
  const yaw = -0.12 + 0.3 * sm(10.5, 16, t)
  fwd.set(dir.x * Math.cos(yaw) - dir.z * Math.sin(yaw), 0, dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw))
  const eye = heightAt(a.x, a.z) + 0.85 + Math.sin(t * 0.8) * 0.02
  const tilt = -0.3 + 0.75 * sm(14, 17.5, t)
  pos.set(a.x, eye, a.z)
  look.set(a.x + fwd.x * 6, eye + tilt, a.z + fwd.z * 6)
  return fwd
}

export const ARCS = [
  { t0: 4.4, t1: 9.8, amp: 0.85, at: 7.1 },
  { t0: 10.4, t1: 15.2, amp: -0.9, at: 12.8 },
]
const ARC_R = 3.0

export function arcCentre(arc, out = new THREE.Vector3()) {
  const p = new THREE.Vector3(), l = new THREE.Vector3(), f = walkPose(arc.at, p, l)
  return out.copy(p).addScaledVector(f, ARC_R).setY(heightAt(p.x + f.x * ARC_R, p.z + f.z * ARC_R))
}
const _c = new THREE.Vector3()

export function camPose(t, pos, look, fwd = new THREE.Vector3()) {
  walkPose(t, pos, look, fwd)
  const a = _a.copy(pos)
  for (const arc of ARCS) {
    const w = ease(sm(arc.t0, arc.t0 + 2.2, t) * (1 - sm(arc.t1 - 2.2, arc.t1, t)))
    if (w <= 0) continue
    if (!arc.C) {
      arc.C = arcCentre(arc)
      const p0 = new THREE.Vector3(), l0 = new THREE.Vector3()
      walkPose(arc.at, p0, l0)
      arc.r0 = p0.sub(arc.C).setY(0)
    }
    const ang = arc.amp * (2 * (t - arc.t0) / (arc.t1 - arc.t0) - 1)
    const c = Math.cos(ang), s = Math.sin(ang), r = arc.r0
    const ox = arc.C.x + r.x * c - r.z * s, oz = arc.C.z + r.x * s + r.z * c
    pos.set(pos.x + (ox - pos.x) * w, pos.y + 0.12 * w, pos.z + (oz - pos.z) * w)
    look.lerp(_c.set(arc.C.x, arc.C.y + 0.55, arc.C.z), w)
  }
  const e = ease(sm(0, 4.6, t))
  if (e < 1) {
    const k = 1 - e, th = 1.35 * k * k
    const bx = -fwd.x * 30 * k, bz = -fwd.z * 30 * k, c = Math.cos(th), s = Math.sin(th)
    pos.set(a.x + bx * c - bz * s, pos.y + 19 * k * (2 - k) * 0.5 + 9.5 * k * k, a.z + bx * s + bz * c)
    const hl = _b.set(a.x + fwd.x * 70, a.y - 9, a.z + fwd.z * 70)
    look.lerpVectors(hl, look, ease(e))
  }
  return fwd
}

export function ReelDriver({ paused, playId }) {
  const { advance, scene, camera } = useThree()
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const fw = camPose(DUR, new THREE.Vector3(), new THREE.Vector3())
    const yaw = 0.2
    const fx = fw.x * Math.cos(yaw) - fw.z * Math.sin(yaw), fz = fw.x * Math.sin(yaw) + fw.z * Math.cos(yaw)
    let elapsed = 0
    let last = performance.now()

    const applyAt = (t) => {
      const el = 0.05 + (CODE ? 0.3 : 0.44) * sm(10, 17, t)
      MOON.set(fx * Math.cos(el), Math.sin(el), fz * Math.cos(el)).normalize()
      reel.t = t
      applyTime(t, scene)
      advance(t)
    }

    window.setTime = applyAt
    window.__moon = MOON
    window.__cam = camera
    window.reelReady = true

    applyAt(0)
    let raf = 0
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!pausedRef.current) {
        elapsed = (elapsed + dt) % DUR
      }
      applyAt(elapsed)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      delete window.setTime
    }
  }, [advance, scene, camera, playId])

  return null
}

export function ReelCamera() {
  const { camera } = useThree()
  const v = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  useFrame(() => {
    camPose(reel.t, v.p, v.l)
    camera.position.copy(v.p)
    camera.lookAt(v.l)
  })
  return null
}

export function ReelOverlay({ recipientName }) {
  const sh = '0 2px 22px rgba(60,20,0,.45), 0 1px 3px rgba(0,0,0,.25)'
  return (
    <div id="reel-ov" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', color: '#fff', textAlign: 'center' }}>
      <div id="r-clock" style={{ position: 'absolute', top: 64, left: 0, right: 0, font: '600 13px Manrope', letterSpacing: 4, opacity: 0, textShadow: '0 1px 8px rgba(0,0,0,.4)' }} />
      <div id="r-shade" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420, background: 'linear-gradient(rgba(45,18,4,.42), rgba(45,18,4,.18) 55%, transparent)', opacity: 0 }} />
      <div id="r-title" style={{ position: 'absolute', top: '18%', left: 20, right: 20, textShadow: sh, opacity: 0 }}>
        <div style={{ font: '600 13px Manrope', letterSpacing: 5, opacity: 0.9, marginBottom: 10 }}>
          {recipientName?.trim() ? `FOR ${recipientName.trim().toUpperCase()}` : 'POV'}
        </div>
        <div style={{ font: '600 clamp(30px, 7.5vw, 48px)/1.04 "Cormorant Garamond"' }}>she loves flowers…</div>
        <div style={{ font: 'italic 500 clamp(20px, 5vw, 30px)/1.18 "Cormorant Garamond"', marginTop: 10 }}>
          so I coded {recipientName?.trim() ? recipientName.trim() : 'her'} a garden<br />that never wilts
        </div>
      </div>
    </div>
  )
}

export function updateOverlay(t) {
  const $ = (id) => document.getElementById(id)
  if (!$('r-clock')) return
  const mins = 17 * 60 + 40 + Math.round(sm(0, DUR, t) * 230)
  $('r-clock').textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}  ${t < 10 ? '☀' : '☾'}`
  $('r-clock').style.opacity = sm(5, 6, t) * 0.85 * (1 - sm(15.5, 16.5, t))
  $('r-title').style.opacity = $('r-shade').style.opacity = sm(0.05, 0.45, t) * (1 - sm(5.2, 6.0, t))
}
