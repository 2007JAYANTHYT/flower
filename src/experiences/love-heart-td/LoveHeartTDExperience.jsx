import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import LANG from './phrases.json'
import { loadFonts } from '../love-words-flower/utils/fonts'
import { isMobileDevice } from '../../utils/device'

let cachedStacks = null
async function ensureStacks() {
  if (!cachedStacks) cachedStacks = await loadFonts()
  return cachedStacks
}

export default function LoveHeartTDExperience({ playId, paused, recipientName }) {
  const containerRef = useRef(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const mobile = isMobileDevice()

  const [hudState, setHudState] = useState({
    tl: 'LOVE_v2.toe\nframe   0000 / 0600\nstate   FLOCK',
    tr: 'birds    4,000\npoints   0\nnoise    0.350',
    bl: 'rot.y  0.0°\nfeedback 0.50',
    bigOp: 0,
    midOp: 0,
    endOp: 0,
    ready: false,
  })

  useEffect(() => {
    const host = containerRef.current
    if (!host) return

    let disposed = false
    let raf = 0

    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;'
    host.appendChild(canvas)

    let W = host.clientWidth || window.innerWidth
    let H = host.clientHeight || window.innerHeight

    const DUR = 20, FPS = 30, SUB = 2
    const NB = mobile ? 1200 : 4000
    const NT = mobile ? 72000 : 260000
    const NS = mobile ? 48000 : 200000
    const NP = NT + NS
    const HS_ = 4.4
    const TD0 = 4.4, TD1 = 6.0, FORM0 = 6.0, FORM1 = 8.8, VAN0 = 14.4, VAN1 = 16.6
    let seed = 21
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const sm = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
      return t * t * (3 - 2 * t)
    }
    const lerp = (a, b, t) => a + (b - a) * t
    const ROT_GLSL = `float heartRot(float t){ float k = clamp((t-9.2)/5.2, 0.0, 1.0); return 3.14159265*k*k*(3.0-2.0*k) + 0.2*sin(t*0.6); }`
    const heartRot = (t) => {
      const k = Math.min(1, Math.max(0, (t - 9.2) / 5.2))
      return Math.PI * k * k * (3 - 2 * k) + 0.2 * Math.sin(t * 0.6)
    }

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' })
    const PX = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2)
    renderer.setPixelRatio(PX)
    renderer.setSize(W, H, false)
    renderer.setClearColor(0x000000, 1)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 400)
    const U = { uTime: { value: 0 }, uPx: { value: PX } }

    // Reference floor grid + fine ambient points
    {
      const g = new THREE.BufferGeometry(), v = []
      for (let i = -30; i <= 30; i++) {
        v.push(i, 0, -30, i, 0, 30, -30, 0, i, 30, 0, i)
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: U,
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `varying vec3 vW; void main(){ float d = length(vW.xz); gl_FragColor = vec4(vec3(1.0), 0.07*smoothstep(28.0, 6.0, d)); }`,
      })
      const grid = new THREE.LineSegments(g, m)
      grid.position.y = -6.2
      scene.add(grid)
    }
    {
      const n = mobile ? 2000 : 6000, p = new Float32Array(n * 3), s = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        p.set([(rnd() - 0.5) * 70, (rnd() - 0.5) * 50, (rnd() - 0.5) * 70 - 6], i * 3)
        s[i] = rnd()
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(p, 3))
      g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
      scene.add(
        new THREE.Points(
          g,
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: U,
            vertexShader: `uniform float uTime, uPx; attribute float aS; varying float vA;
              void main(){ vec3 p = position + vec3(sin(uTime*0.3 + aS*40.0)*0.8 + uTime*0.3, sin(uTime*0.25 + aS*23.0)*0.7, cos(uTime*0.2 + aS*17.0)*0.8);
                vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; vA = 0.18 + 0.5*aS*aS; gl_PointSize = 1.2*uPx; }`,
            fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(vA), 1.); }`,
          })
        )
      )
    }

    // Heart implicit function & MarchingCubes occluder core
    const F = (x, y, z) => {
      const a = x * x + 2.25 * z * z + y * y - 1
      return a * a * a - x * x * y * y * y - 0.1125 * z * z * y * y * y
    }
    const gradF = (x, y, z) => {
      const e = 1e-4, f = F(x, y, z)
      const g = [(F(x + e, y, z) - f) / e, (F(x, y + e, z) - f) / e, (F(x, y, z + e) - f) / e]
      const l = Math.hypot(...g) || 1
      return [g[0] / l, g[1] / l, g[2] / l, l]
    }
    const core = new MarchingCubes(mobile ? 48 : 84, new THREE.MeshBasicMaterial({ color: 0x000000 }), false, false, mobile ? 48000 : 140000)
    {
      const R = core.size
      core.isolation = 0
      for (let z = 0; z < R; z++) {
        for (let y = 0; y < R; y++) {
          for (let x = 0; x < R; x++) {
            const fx = (x / (R - 1)) * 2 - 1
            const fy = (y / (R - 1)) * 2 - 1
            const fz = (z / (R - 1)) * 2 - 1
            core.field[x + y * R + z * R * R] = -F(fx * 1.5, fy * 1.5, fz * 1.5) * 40
          }
        }
      }
      core.update()
    }
    scene.add(core)

    const NL = LANG.length
    const CW = mobile ? 512 : 1024
    const CH = mobile ? 56 : 112
    const widths = new Float32Array(NL)
    const masks = []
    const ATW = mobile ? 2048 : 4096
    const COLS = 4
    const atlas = document.createElement('canvas')
    atlas.width = atlas.height = ATW
    const actx = atlas.getContext('2d')
    const atlasTex = new THREE.CanvasTexture(atlas)
    atlasTex.minFilter = THREE.LinearFilter
    atlasTex.generateMipmaps = false

    async function buildMasks(stacks) {
      const c = document.createElement('canvas')
      c.width = CW
      c.height = CH
      const x = c.getContext('2d', { willReadFrequently: true })
      const baseFs = mobile ? 32 : 64
      const padPx = mobile ? 12 : 24
      LANG.forEach(([, s, f], i) => {
        const fontStack = stacks[f] || '"Noto Serif", serif'
        x.fillStyle = '#000'
        x.fillRect(0, 0, CW, CH)
        x.fillStyle = '#fff'
        x.textBaseline = 'middle'
        let fs = baseFs
        x.font = `600 ${fs}px ${fontStack}`
        let w = x.measureText(s).width
        if (w > CW - padPx) {
          fs = Math.floor((fs * (CW - padPx)) / Math.max(w, 1))
          x.font = `600 ${fs}px ${fontStack}`
          w = x.measureText(s).width
        }
        const rtl = /[\u0590-\u06ff]/.test(s)
        x.direction = rtl ? 'rtl' : 'ltr'
        x.textAlign = rtl ? 'right' : 'left'
        x.fillText(s, rtl ? padPx / 2 + w : padPx / 2, CH / 2 + 1)
        widths[i] = Math.max(0.5, (w + padPx) / CH)
        actx.drawImage(c, (i % COLS) * CW, Math.floor(i / COLS) * CH)
        const d = x.getImageData(0, 0, CW, CH).data
        const pts = []
        const scanW = Math.min(CW, Math.ceil(w + padPx))
        for (let yy = 0; yy < CH; yy++) {
          for (let xx = 0; xx < scanW; xx++) {
            if (d[(yy * CW + xx) * 4] > 110) pts.push(xx, yy)
          }
        }
        if (pts.length === 0) pts.push(Math.floor(scanW / 2), Math.floor(CH / 2))
        masks.push(Int16Array.from(pts))
      })
      atlasTex.needsUpdate = true
    }

    const TH = 0.36, LINE = 0.46, WD = []
    function layout() {
      let L = 0
      for (let Y = -0.98; Y <= 1.2; Y += LINE / HS_) {
        let centres = []
        if (F(0, Y, 0) < 0) centres = [0]
        else {
          let best = 1e9, bx = 0
          for (let x = 0.05; x < 1.3; x += 0.01) {
            const f = F(x, Y, 0)
            if (f < best) { best = f; bx = x }
          }
          if (best < 0) centres = [-bx, bx]
        }
        for (const cx of centres) {
          const K = 360, pts = []
          for (let k = 0; k < K; k++) {
            const a = (k / K) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a)
            let lo = 0, hi = 1.8
            if (F(cx + dx * hi, Y, dz * hi) < 0) continue
            for (let it = 0; it < 30; it++) {
              const mid = (lo + hi) / 2
              if (F(cx + dx * mid, Y, dz * mid) < 0) lo = mid
              else hi = mid
            }
            pts.push([cx + dx * lo, Y, dz * lo])
          }
          if (pts.length < 20) continue
          const S = [0]
          for (let k = 1; k <= pts.length; k++) {
            const a = pts[k - 1], b = pts[k % pts.length]
            S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]) * HS_)
          }
          const total = S[pts.length]
          if (total < 1.2) continue
          const at = (s) => {
            s = ((s % total) + total) % total
            let k = 0
            while (S[k + 1] < s) k++
            const u = (s - S[k]) / (S[k + 1] - S[k])
            const a = pts[k], b = pts[(k + 1) % pts.length]
            return [lerp(a[0], b[0], u), Y, lerp(a[2], b[2], u)]
          }
          let s = (Y * 37.1) % 3
          while (true) {
            const w = widths[L % NL] * TH
            if (s + w > total - 0.25 * TH) break
            const c = at(s + w / 2), p0 = at(s + w / 2 - 0.05), p1 = at(s + w / 2 + 0.05)
            let R = [p1[0] - p0[0], 0, p1[2] - p0[2]]
            const rl = Math.hypot(R[0], R[2]) || 1
            R = [R[0] / rl, 0, R[2] / rl]
            const n = gradF(c[0], c[1], c[2])
            let B = [n[1] * R[2] - n[2] * R[1], n[2] * R[0] - n[0] * R[2], n[0] * R[1] - n[1] * R[0]]
            if (B[1] < 0) { R = R.map((v) => -v); B = B.map((v) => -v) }
            const bl = Math.hypot(...B)
            B = B.map((v) => v / bl)
            const hc = (Math.sin(L * 12.9898 + Y * 78.233) * 43758.5453) % 1, h2 = Math.abs(hc)
            WD.push({
              c: [c[0] * HS_ + n[0] * 0.05, c[1] * HS_ + n[1] * 0.05, c[2] * HS_ + n[2] * 0.05],
              R,
              B,
              L: L % NL,
              w,
              row: (Y + 0.98) / 2.2,
              col: h2 < 0.14 ? 1 : h2 < 0.26 ? 2 : 0,
            })
            L++
            s += w + 0.32 * TH
          }
        }
      }
    }

    // Wireframe birds
    const birdLines = new THREE.InstancedBufferGeometry()
    {
      const v = [], w = []
      const seg = (a, b, wa = 0, wb = 0) => { v.push(...a, ...b); w.push(wa, wb) }
      seg([0.5, 0, 0], [-0.5, 0, 0])
      for (const s of [-1, 1]) {
        seg([0.15, 0, 0], [0.02, 0, 0.45 * s], 0, 0.5)
        seg([0.02, 0, 0.45 * s], [-0.32, 0, 0.92 * s], 0.5, 1.0)
        seg([-0.15, 0, 0], [-0.3, 0, 0.48 * s], 0, 0.6)
        seg([-0.3, 0, 0.48 * s], [-0.32, 0, 0.92 * s], 0.6, 1.0)
      }
      seg([-0.5, 0, 0], [-0.62, 0, -0.12])
      seg([-0.5, 0, 0], [-0.62, 0, 0.12])
      birdLines.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      birdLines.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1))
    }
    const P = new Float32Array(NB * 3), V = new Float32Array(NB * 3), HD = new Float32Array(NB * 3)
    const PH = new Float32Array(NB), TDB = new Float32Array(NB), BS = new Float32Array(NB)
    const aPos = new THREE.InstancedBufferAttribute(P, 3)
    const aHead = new THREE.InstancedBufferAttribute(HD, 3)
    const aPh = new THREE.InstancedBufferAttribute(PH, 1)
    for (const a of [aPos, aHead, aPh]) a.setUsage(THREE.DynamicDrawUsage)
    birdLines.setAttribute('aPos', aPos)
    birdLines.setAttribute('aHead', aHead)
    birdLines.setAttribute('aPh', aPh)
    birdLines.setAttribute('aTd', new THREE.InstancedBufferAttribute(TDB, 1))
    birdLines.setAttribute('aBs', new THREE.InstancedBufferAttribute(BS, 1))
    birdLines.instanceCount = NB
    const birdMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: U,
      vertexShader: `uniform float uTime; attribute vec3 aPos, aHead; attribute float aPh, aWing, aTd, aBs; varying float vA; varying float vRed;
        void main(){ vec3 f = normalize(aHead + vec3(1e-4,0.,0.)); vec3 r = normalize(cross(f, vec3(0.,1.,0.)) + 1e-4); vec3 u = cross(r, f);
          float gone = smoothstep(aTd - 0.05, aTd + 0.25, uTime);
          vec3 p = position; float flap = sin(aPh); p.y += aWing*flap*0.6; p.z *= 1.0 - aWing*0.15*abs(flap);
          vec3 wp = aPos + (f*p.x + u*p.y + r*p.z)*aBs*(1.0 + 0.6*gone);
          vec4 mv = viewMatrix*vec4(wp,1.); gl_Position = projectionMatrix*mv;
          vA = (1.0 - gone)*(1.0 - smoothstep(22.0, 60.0, -mv.z)*0.7)*smoothstep(2.5, 6.0, -mv.z);
          float hh = fract(aBs*731.0); vRed = hh > 0.97 ? 1.0 : (hh > 0.94 ? 2.0 : 0.0); }`,
      fragmentShader: `varying float vA; varying float vRed; void main(){ vec3 c = vRed > 1.5 ? vec3(0.22,1.0,0.45) : (vRed > 0.5 ? vec3(1.0,0.13,0.24) : vec3(0.95)); gl_FragColor = vec4(c*vA, 1.); }`,
    })
    const birds = new THREE.LineSegments(birdLines, birdMat)
    birds.frustumCulled = false
    scene.add(birds)

    // Use HalfFloatType DataTexture for universal Android WebGL2 compatibility
    const toHalf = THREE.DataUtils.toHalfFloat
    const BTEX = new Uint16Array(64 * 64 * 4)
    const H0 = toHalf(0)
    const H99 = toHalf(99)
    for (let i = 0; i < 64 * 64; i++) {
      BTEX[i * 4] = H0
      BTEX[i * 4 + 1] = H0
      BTEX[i * 4 + 2] = H0
      BTEX[i * 4 + 3] = H99
    }
    const birdTex = new THREE.DataTexture(BTEX, 64, 64, THREE.RGBAFormat, THREE.HalfFloatType)
    birdTex.minFilter = THREE.NearestFilter
    birdTex.magFilter = THREE.NearestFilter
    birdTex.needsUpdate = true

    const COMMON = `${ROT_GLSL}
      vec3 heartXf(vec3 p, float t){ float a = heartRot(t), c = cos(a), s = sin(a); float ph = mod(t, 0.95); p *= 1.0 + 0.014*exp(-pow((ph-0.1)/0.06,2.0)); return vec3(p.x*c + p.z*s, p.y, -p.x*s + p.z*c); }
      vec3 flow(vec3 p, float t){
        return vec3(sin(p.y*0.55 + t*0.9) + 0.5*sin(p.z*1.3 - t*1.4), sin(p.z*0.5 - t*0.8) + 0.5*cos(p.x*1.2 + t*1.1), cos(p.x*0.6 + t*0.7) + 0.5*sin(p.y*1.4 - t*1.2)); }`

    function buildParticles() {
      seed = 777
      const A = new Float32Array(NP * 4), R = new Float32Array(NP * 4)
      let i = 0
      while (i < NT) {
        const d = WD[Math.floor(rnd() * WD.length)], m = masks[d.L]
        const k = Math.floor(rnd() * (m.length / 2))
        const u = (m[k * 2] + rnd()) / (widths[d.L] * CH), v = 0.5 - (m[k * 2 + 1] + rnd()) / CH
        A.set([d.c[0] + d.R[0] * (u - 0.5) * d.w + d.B[0] * v * TH, d.c[1] + d.R[1] * (u - 0.5) * d.w + d.B[1] * v * TH, d.c[2] + d.R[2] * (u - 0.5) * d.w + d.B[2] * v * TH, d.row], i * 4)
        R.set([rnd(), rnd(), rnd(), 1 + d.col], i * 4)
        i++
      }
      let GM = 0
      for (let k = 0; k < 24000; k++) {
        const x = rnd() * 3 - 1.5, y = rnd() * 3 - 1.5, z = rnd() * 2 - 1
        if (Math.abs(F(x, y, z)) < 0.01) GM = Math.max(GM, gradF(x, y, z)[3])
      }
      GM *= 0.7
      while (i < NP) {
        let x = rnd() * 3 - 1.5, y = rnd() * 3 - 1.5, z = rnd() * 2 - 1
        if (Math.abs(F(x, y, z)) > 0.03) continue
        for (let k = 0; k < 6; k++) {
          const e = 1e-4, f = F(x, y, z)
          const gx = (F(x + e, y, z) - f) / e, gy = (F(x, y + e, z) - f) / e, gz = (F(x, y, z + e) - f) / e
          const g2 = gx * gx + gy * gy + gz * gz + 1e-9
          x -= (f * gx) / g2; y -= (f * gy) / g2; z -= (f * gz) / g2
        }
        const g = gradF(x, y, z)
        if (!(g[3] > 0) || rnd() * GM > g[3]) continue
        A.set([x * HS_ + g[0] * 0.01, y * HS_ + g[1] * 0.01, z * HS_ + g[2] * 0.01, (y + 0.98) / 2.2], i * 4)
        R.set([rnd(), rnd(), rnd(), 0], i * 4)
        i++
      }
      const BI = new Float32Array(NP)
      for (let k = 0; k < NP; k++) BI[k] = k % NB
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3))
      g.setAttribute('aA', new THREE.BufferAttribute(A, 4))
      g.setAttribute('aR', new THREE.BufferAttribute(R, 4))
      g.setAttribute('aBi', new THREE.BufferAttribute(BI, 1))
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        uniforms: { ...U, uBirds: { value: birdTex }, uForm: { value: new THREE.Vector2(FORM0, FORM1) }, uVan: { value: new THREE.Vector2(VAN0, VAN1) } },
        vertexShader: `${COMMON} uniform float uTime, uPx; uniform sampler2D uBirds; uniform vec2 uForm, uVan; attribute vec4 aA, aR; attribute float aBi;
          varying vec3 vC; varying float vA;
          void main(){
            float t = uTime; vec4 b = texture2D(uBirds, (vec2(mod(aBi, 64.0), floor(aBi/64.0)) + 0.5)/64.0);
            float isText = aR.w;
            float fs = mix(uForm.x, uForm.y, aA.w) + aR.x*0.5;
            float vs = mix(uVan.y, uVan.x, aA.w) + aR.y*0.6;
            vec3 tgt = heartXf(aA.xyz, t);
            vec3 p; float a;
            if (t < b.w) { p = vec3(0.0); a = 0.0; }
            else {
              float tau = t - b.w;
              vec3 src = b.xyz + (aR.xyz - 0.5)*0.6;
              vec3 fl = src + flow(src*0.35 + aR.xyz*2.0, t)*min(tau, 2.5)*1.6 + vec3(0.0, 0.25, 0.0)*tau;
              float k = smoothstep(fs - 1.2, fs + 0.6, t); float e = k*k*(3.0 - 2.0*k);
              p = mix(fl, tgt, e);
              a = smoothstep(0.0, 0.25, tau);
              if (t > vs) {
                float d = t - vs;
                vec3 st = heartXf(aA.xyz, vs);
                p = st + flow(st*0.45 + aR.xyz*3.0, t*1.3)*d*2.6 + vec3(1.0, 0.55, -0.4)*d*d*1.3*(0.5 + aR.z);
                a *= (1.0 - smoothstep(0.2, 2.6 + aR.x*1.2, d)) * (1.0 - 0.55*smoothstep(0.0, 0.6, d));
              }
            }
            float sy = mod(t*0.42, 1.25) - 0.1; float band = exp(-pow((aA.w - sy)/0.018, 2.0)) * step(uForm.x + 1.0, t) * (1.0 - step(uVan.x, t));
            vec3 RED = vec3(1.0, 0.13, 0.24), GRN = vec3(0.22, 1.0, 0.45), WHT = vec3(1.0, 0.98, 0.96);
            vC = isText > 2.5 ? GRN : (isText > 1.5 ? RED : (isText > 0.5 ? WHT : vec3(0.42, 0.42, 0.44)));
            if (isText < 0.5 && aR.z > 0.99) vC = RED; else if (isText < 0.5 && aR.z > 0.98) vC = GRN;
            float pass = floor(t*0.42/1.25);
            vC = mix(vC, mod(pass, 2.0) < 0.5 ? RED : GRN, band*0.85);
            float held = isText > 0.5 ? smoothstep(fs + 0.5, fs + 1.2, t) * (1.0 - smoothstep(vs - 0.1, vs + 0.15, t)) : 0.0;
            a *= isText > 0.5 ? 0.85*(1.0 - 0.85*held) : 0.3;
            a *= 1.0 + band*1.5;
            vec4 mv = viewMatrix*vec4(p,1.); gl_Position = a <= 0.001 ? vec4(2.,2.,2.,1.) : projectionMatrix*mv;
            gl_PointSize = (isText > 0.5 ? 1.35 : 1.05) * uPx;
            vA = a;
          }`,
        fragmentShader: `varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC*vA, 1.); }`,
      })
      const pts = new THREE.Points(g, m)
      pts.frustumCulled = false
      scene.add(pts)
    }

    function buildWords() {
      const n = WD.length, g = new THREE.InstancedBufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0]), 3))
      g.setIndex([0, 1, 2, 0, 2, 3])
      const aC = new Float32Array(n * 4), aRr = new Float32Array(n * 4), aB = new Float32Array(n * 3), aU = new Float32Array(n * 4)
      WD.forEach((d, i) => {
        aC.set([...d.c, d.row], i * 4)
        aRr.set([...d.R, d.col], i * 4)
        aB.set(d.B, i * 3)
        aU.set([((d.L % COLS) * CW) / ATW, 1 - ((Math.floor(d.L / COLS) + 1) * CH) / ATW, CH / ATW, widths[d.L]], i * 4)
      })
      g.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4))
      g.setAttribute('aRt', new THREE.InstancedBufferAttribute(aRr, 4))
      g.setAttribute('aBt', new THREE.InstancedBufferAttribute(aB, 3))
      g.setAttribute('aU', new THREE.InstancedBufferAttribute(aU, 4))
      g.instanceCount = n
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        uniforms: { ...U, uAtlas: { value: atlasTex }, uTH: { value: TH }, uForm: { value: new THREE.Vector2(FORM0, FORM1) }, uVan: { value: new THREE.Vector2(VAN0, VAN1) } },
        vertexShader: `${COMMON} uniform float uTime, uTH; uniform vec2 uForm, uVan; attribute vec4 aC, aU, aRt; attribute vec3 aBt;
          varying vec2 vL; varying vec4 vU; varying float vOn; varying vec3 vC;
          void main(){
            vec3 lp = aC.xyz + aRt.xyz*(position.x - 0.5)*aU.w*uTH + aBt*position.y*uTH;
            vec3 wp = heartXf(lp, uTime);
            vec4 mv = viewMatrix*vec4(wp,1.); gl_Position = projectionMatrix*mv;
            vL = vec2(position.x*aU.w, position.y + 0.5); vU = aU;
            float fs = mix(uForm.x, uForm.y, aC.w) + 0.25, vs = mix(uVan.y, uVan.x, aC.w) + 0.3;
            vOn = smoothstep(fs + 0.5, fs + 1.2, uTime) * (1.0 - smoothstep(vs - 0.1, vs + 0.15, uTime));
            vC = aRt.w > 1.5 ? vec3(0.22,1.0,0.45) : (aRt.w > 0.5 ? vec3(1.0,0.13,0.24) : vec3(1.0,0.98,0.96));
          }`,
        fragmentShader: `uniform sampler2D uAtlas; varying vec2 vL; varying vec4 vU; varying float vOn; varying vec3 vC;
          void main(){
            const float CELL = 1.0/17.0;
            vec2 cc = (floor(vL/CELL) + 0.5)*CELL;
            float cov = texture2D(uAtlas, vec2(vU.x + cc.x*vU.z, vU.y + cc.y*vU.z)).r;
            vec2 f = fract(vL/CELL) - 0.5; float d = length(f);
            float r = 0.5*sqrt(cov);
            float aa = fwidth(d)*1.2 + 0.02;
            float dotm = 1.0 - smoothstep(r - aa, r + aa, d);
            float on = dotm*vOn*step(0.08, cov);
            if (on < 0.004) discard;
            gl_FragColor = vec4(vC*on*1.05, 1.);
          }`,
      })
      const wordMesh = new THREE.Mesh(g, m)
      wordMesh.frustumCulled = false
      wordMesh.renderOrder = 3
      scene.add(wordMesh)
    }

    const CELL = 0.9, HSZ = 1 << 15
    const cellCount = new Int32Array(HSZ), cellStart = new Int32Array(HSZ), sorted = new Int32Array(NB), cellOf = new Int32Array(NB)
    const hash = (x, y, z) => (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) & (HSZ - 1)
    let simT = 0
    const captured = new Uint8Array(NB)

    function initFlock() {
      seed = 99
      captured.fill(0)
      for (let i = 0; i < NB; i++) {
        const th = rnd() * 6.283, rr = 4 + Math.pow(rnd(), 0.7) * 9, h = rnd() - 0.5
        P.set([Math.cos(th) * rr, h * 6 + Math.sin(th * 2) * 1.5, Math.sin(th) * rr * 0.8 - 2], i * 3)
        const sp = 4.5 + rnd() * 1.5
        V.set([-Math.sin(th) * sp, (rnd() - 0.5) * 0.8, Math.cos(th) * sp], i * 3)
        HD.set([V[i * 3], V[i * 3 + 1], V[i * 3 + 2]], i * 3)
        PH[i] = rnd() * 6.283
        BS[i] = 0.3 + rnd() * 0.1
      }
      for (let i = 0; i < NB; i++) {
        TDB[i] = TD0 + rnd() * (TD1 - TD0)
        BTEX[i * 4 + 3] = H99
      }
      birdTex.needsUpdate = true
    }

    function step(dt) {
      const t = simT
      cellCount.fill(0)
      for (let i = 0; i < NB; i++) {
        const h = hash(Math.floor(P[i * 3] / CELL), Math.floor(P[i * 3 + 1] / CELL), Math.floor(P[i * 3 + 2] / CELL))
        cellOf[i] = h
        cellCount[h]++
      }
      let acc = 0
      for (let h = 0; h < HSZ; h++) { cellStart[h] = acc; acc += cellCount[h]; cellCount[h] = 0 }
      for (let i = 0; i < NB; i++) { const h = cellOf[i]; sorted[cellStart[h] + cellCount[h]++] = i }
      const R2 = CELL * CELL, SEP2 = 0.3 * 0.3, dive = sm(3.4, 5.0, t)
      const cx = Math.sin(t * 0.5) * 1.5 * (1 - dive), cy = Math.sin(t * 0.9) * (1 - dive), cz = (Math.cos(t * 0.4) * 1.2 - 2) * (1 - dive)
      let changed = false
      for (let i = 0; i < NB; i++) {
        const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2]
        let vx = V[i * 3], vy = V[i * 3 + 1], vz = V[i * 3 + 2]
        let n = 0, ax = 0, ay = 0, az = 0, cxs = 0, cys = 0, czs = 0, sx = 0, sy = 0, sz = 0
        const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL), gz = Math.floor(pz / CELL)
        outer: for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            for (let oz = -1; oz <= 1; oz++) {
              const h = hash(gx + ox, gy + oy, gz + oz), st = cellStart[h], en = st + cellCount[h]
              for (let k = st; k < en; k++) {
                const j = sorted[k]
                if (j === i) continue
                const dx = P[j * 3] - px, dy = P[j * 3 + 1] - py, dz = P[j * 3 + 2] - pz
                const d2 = dx * dx + dy * dy + dz * dz
                if (d2 > R2) continue
                ax += V[j * 3]; ay += V[j * 3 + 1]; az += V[j * 3 + 2]
                cxs += dx; cys += dy; czs += dz
                if (d2 < SEP2) { const inv = 1 / (d2 + 0.01); sx -= dx * inv; sy -= dy * inv; sz -= dz * inv }
                if (++n >= 8) break outer
              }
            }
          }
        }
        let fx = 0, fy = 0, fz = 0
        if (n > 0) {
          const inv = 1 / n
          fx += (ax * inv - vx) * 1.5 + cxs * inv + sx * 0.05
          fy += (ay * inv - vy) * 1.5 + cys * inv + sy * 0.05
          fz += (az * inv - vz) * 1.5 + czs * inv + sz * 0.05
        }
        const rx = px - cx, ry = py - cy, rz = pz - cz, tight = 1 + dive * 2.5
        fx += -rz * 0.6 - rx * 0.16 * tight + Math.sin(py * 0.6 + t * 1.3) * 1.3
        fy += -ry * 0.45 * tight + Math.sin(px * 0.4 + t * 1.7) * 1.7 + Math.cos(pz * 0.5 - t) * 0.8
        fz += rx * 0.6 - rz * 0.16 * tight + Math.cos(px * 0.4 - t * 1.1) * 1.3
        vx += fx * dt; vy += fy * dt; vz += fz * dt
        let sp = Math.hypot(vx, vy, vz)
        const mx = 8 + dive * 3, mn = 3.4
        if (sp > mx) { vx *= mx / sp; vy *= mx / sp; vz *= mx / sp; sp = mx }
        else if (sp < mn) { vx *= mn / sp; vy *= mn / sp; vz *= mn / sp; sp = mn }
        V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz
        P[i * 3] = px + vx * dt; P[i * 3 + 1] = py + vy * dt; P[i * 3 + 2] = pz + vz * dt
        const hk = 0.16
        HD[i * 3] += (vx - HD[i * 3]) * hk
        HD[i * 3 + 1] += (vy * 0.5 - HD[i * 3 + 1]) * hk
        HD[i * 3 + 2] += (vz - HD[i * 3 + 2]) * hk
        PH[i] += dt * (12 + sp * 1.3 + (i % 7))
        if (!captured[i] && t + dt >= TDB[i]) {
          captured[i] = 1
          BTEX[i * 4] = toHalf(P[i * 3])
          BTEX[i * 4 + 1] = toHalf(P[i * 3 + 1])
          BTEX[i * 4 + 2] = toHalf(P[i * 3 + 2])
          BTEX[i * 4 + 3] = toHalf(TDB[i])
          changed = true
        }
      }
      if (changed) birdTex.needsUpdate = true
      simT += dt
    }

    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const feedback = new AfterimagePass(0.82)
    composer.addPass(feedback)
    const lens = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uCA: { value: 0.0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uCA; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 d = vUv - 0.5; float r2 = dot(d, d);
          vec3 c = vec3(texture2D(tDiffuse, vUv + d*uCA*r2*8.0).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d*uCA*r2*8.0).b);
          c *= 1.0 - smoothstep(0.12, 0.55, r2)*0.55;
          float g = h(vUv*vec2(1080.0,1920.0) + fract(uTime*7.31)*91.0) - 0.5; c += g*0.01;
          gl_FragColor = vec4(c, 1.); }`,
    })
    composer.addPass(lens)
    composer.addPass(new OutputPass())

    const KEYS = [
      [0.0, -24, 6, 23.0, 1.2], [4.0, -8, 4, 26.0, 0.6], [6.0, 0, 4, 29.0, 0.0], [8.8, 6, 6, 25.5, 0.0],
      [10.8, 10, 4, 14.5, 1.6], [12.8, 14, 3, 14.5, -0.9], [14.4, 10, 6, 27.0, 0.0], [17.0, 8, 6, 32.0, 0.6], [20.0, 4, 6, 33.0, 0.6],
    ]
    const aspectScale = () => Math.max(1, (16 / 9) * (H / Math.max(W, 1)) * 0.55)
    function cameraAt(t) {
      let i = 0
      while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++
      const a = KEYS[i], b = KEYS[i + 1], u = sm(a[0], b[0], t)
      const az = (lerp(a[1], b[1], u) * Math.PI) / 180
      const el = (lerp(a[2], b[2], u) * Math.PI) / 180
      const d = lerp(a[3], b[3], u) * (W > H ? 0.78 : aspectScale())
      const ty = lerp(a[4], b[4], u)
      camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
      camera.lookAt(0, ty, 0)
    }

    const pad = (n, k) => String(n).padStart(k, '0')
    let hudTick = 0
    function setTime(t) {
      const target = Math.round(Math.min(t, 7.0) * FPS * SUB)
      let cur = Math.round(simT * FPS * SUB)
      if (target < cur) { initFlock(); simT = 0; cur = 0 }
      while (cur < target) { step(1 / (FPS * SUB)); cur++ }
      aPos.needsUpdate = aHead.needsUpdate = aPh.needsUpdate = true
      birds.visible = t < TD1 + 0.5
      U.uTime.value = t
      lens.uniforms.uTime.value = t
      feedback.uniforms.damp.value = 0.5 * (1 - sm(3.6, 4.6, t))
      core.visible = t > FORM0 + 1.2 && t < VAN0 + 0.8
      core.scale.setScalar(1.5 * HS_ * 0.955)
      core.rotation.y = heartRot(t)
      cameraAt(t)
      composer.render()

      if (++hudTick % 3 === 0) {
        const f = Math.round(t * FPS)
        const phase = t < TD0 ? 'FLOCK' : t < FORM1 ? 'ASSEMBLE' : t < VAN0 ? 'HOLD' : 'DISSOLVE'
        const livePts = t < TD0 ? 0 : Math.round(NP * Math.min(1, sm(TD0, FORM1, t)))
        setHudState({
          tl: `LOVE_v2.toe\nframe   ${pad(f, 4)} / 0600\nstate   ${phase}`,
          tr: `birds    ${t < TD1 + 0.3 ? NB.toLocaleString('en-US') : '0'}\npoints   ${livePts.toLocaleString('en-US')}\nnoise    ${(0.35 + 0.25 * Math.sin(t * 0.7)).toFixed(3)}`,
          bl: `rot.y  ${(heartRot(t) * 57.2958).toFixed(1)}°\nfeedback ${feedback.uniforms.damp.value.toFixed(2)}`,
          bigOp: sm(0.05, 0.35, t) * (1 - sm(3.4, 3.9, t)),
          midOp: sm(9.0, 9.6, t) * (1 - sm(14.0, 14.5, t)),
          endOp: sm(17.6, 18.3, t),
          ready: true,
        })
      }
    }

    const onResize = () => {
      W = host.clientWidth || window.innerWidth
      H = host.clientHeight || window.innerHeight
      camera.aspect = W / H
      camera.updateProjectionMatrix()
      renderer.setSize(W, H, false)
      composer.setSize(W, H)
    }
    window.addEventListener('resize', onResize)

    ;(async () => {
      const stacks = await ensureStacks()
      if (disposed) return
      await buildMasks(stacks)
      if (disposed) return
      layout()
      buildParticles()
      buildWords()
      initFlock()
      setTime(0)
      let t = 0
      let last = performance.now()
      const loop = (n) => {
        if (disposed) return
        const dt = Math.min(0.1, (n - last) / 1000)
        last = n
        if (!pausedRef.current) {
          t += dt
          if (t >= DUR) t = 0
        }
        setTime(t)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      composer.dispose()
      renderer.dispose()
      atlasTex.dispose()
      birdTex.dispose()
      canvas.remove()
    }
  }, [playId, mobile])

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', height: '100%', background: '#000', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: mobile ? 12 : 22, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: 14, height: 14, borderTop: '1px solid rgba(255,255,255,0.35)', borderLeft: '1px solid rgba(255,255,255,0.35)' }} />
        <div style={{ position: 'absolute', top: 0, right: 0, width: 14, height: 14, borderTop: '1px solid rgba(255,255,255,0.35)', borderRight: '1px solid rgba(255,255,255,0.35)' }} />
        <div style={{ position: 'absolute', bottom: mobile ? 64 : 68, left: 0, width: 14, height: 14, borderBottom: '1px solid rgba(255,255,255,0.35)', borderLeft: '1px solid rgba(255,255,255,0.35)' }} />
        <div style={{ position: 'absolute', bottom: mobile ? 64 : 68, right: 0, width: 14, height: 14, borderBottom: '1px solid rgba(255,255,255,0.35)', borderRight: '1px solid rgba(255,255,255,0.35)' }} />
        {!mobile && <pre style={{ position: 'absolute', top: 14, left: 16, margin: 0, font: '11px/1.55 "JetBrains Mono", monospace', color: 'rgba(255,255,255,0.6)' }}>{hudState.tl}</pre>}
        <pre style={{ position: 'absolute', top: mobile ? 8 : 14, right: mobile ? 10 : 16, margin: 0, textAlign: 'right', font: `${mobile ? 9.5 : 11}px/1.5 "JetBrains Mono", monospace`, color: 'rgba(255,255,255,0.6)' }}>{hudState.tr}</pre>
        {!mobile && <pre style={{ position: 'absolute', bottom: 80, left: 16, margin: 0, font: '11px/1.55 "JetBrains Mono", monospace', color: 'rgba(255,255,255,0.6)' }}>{hudState.bl}</pre>}
      </div>

      <div style={{ position: 'absolute', top: '14%', left: 16, right: 16, textAlign: 'center', pointerEvents: 'none', font: '600 clamp(26px, 7vw, 42px)/1.1 "Cormorant Garamond", serif', color: '#fff', opacity: hudState.bigOp }}>
        {mobile ? '1,200 birds' : '4,000 birds'}<span style={{ color: '#ff2a43' }}>.</span>
      </div>
      <div style={{ position: 'absolute', top: '14%', left: 16, right: 16, textAlign: 'center', pointerEvents: 'none', font: '11px "JetBrains Mono", monospace', letterSpacing: 2.5, color: 'rgba(255,255,255,0.8)', opacity: hudState.midOp }}>
        “I LOVE YOU” · <span style={{ color: '#ff2a43' }}>117</span> LANGUAGES
      </div>
      <div style={{ position: 'absolute', bottom: '20%', left: 16, right: 16, textAlign: 'center', pointerEvents: 'none', opacity: hudState.endOp }}>
        <div style={{ font: '600 clamp(24px, 6.5vw, 38px)/1.15 "Cormorant Garamond", serif', color: '#fff' }}>
          {recipientName?.trim() ? `For ${recipientName.trim()} — The language of love` : 'The language of love'}
        </div>
        <div style={{ font: '10.5px "JetBrains Mono", monospace', letterSpacing: 3, color: '#ff2a43', marginTop: 8 }}>
          117 SCRIPTS · LOVE IN PARTICLES
        </div>
      </div>

      {!hudState.ready && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'rgba(255,200,210,0.8)', fontFamily: '"JetBrains Mono", monospace', fontSize: 12 }}>
          Initializing birds &amp; 117-language heart…
        </div>
      )}
    </div>
  )
}
