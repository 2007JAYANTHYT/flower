import * as THREE from 'three'

export const tod = {
  uDusk: { value: 0 },
  uNight: { value: 0 },
  uBloomT: { value: 0 },
}
export const MOON = new THREE.Vector3(0.42, 0.3, -0.86).normalize()
export const reelState = { isReel: true }
export const REEL = true
export const reel = { t: 0 }
export const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const NIGHT_TINT = new THREE.Vector3(0.16, 0.2, 0.32)
export const DUR = 20

export function todAt(t) {
  return {
    dusk: sm(5.5, 9.5, t) * (1 - sm(10.5, 13.5, t)),
    night: sm(10, 14, t),
    bloom: Math.max(0, t - 12.8),
  }
}

export function resetTod() {
  tod.uDusk.value = 0
  tod.uNight.value = 0
  tod.uBloomT.value = 0
  reel.t = 0
}

export const CODE = false
export const SCENE_H = 860
