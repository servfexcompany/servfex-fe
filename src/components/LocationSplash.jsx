import { useEffect, useRef } from 'react'

const liveLanding = import.meta.env.PROD

export function LocationSplash({ status, place, address, mapLabel, searching, sinking = false, onSunk }) {
  const rootRef = useRef(null)
  const searchingRef = useRef(searching)
  const sinkingRef = useRef(sinking)
  const frameRef = useRef(0)
  const sunkRef = useRef(onSunk)
  searchingRef.current = searching
  sinkingRef.current = sinking
  sunkRef.current = onSunk

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const mark = root.querySelector('#mark')
    const spin = root.querySelector('#spin')
    const target = root.querySelector('#target')
    const solid = root.querySelector('#solid')
    const hole = root.querySelector('#hole')
    const copy = root.querySelector('#copy')
    const mapBase = root.querySelector('#mapBase')
    const pinFinal = root.querySelector('#pinFinal')
    const mapWave = root.querySelector('#mapWave')
    const mapWaveRing = root.querySelector('#mapWaveRing')
    const mapDot = root.querySelector('#mapDot')
    const mapMesh = root.querySelector('#mapMesh')
    const pieces = {
      left: root.querySelector('#left'),
      top: root.querySelector('#top'),
      right: root.querySelector('#right'),
      bottom: root.querySelector('#bottom'),
    }

    const N = 96
    const BOX_W = 112
    const BOX_H = 150
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
    const lerp = (a, b, t) => a + (b - a) * t
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
    const easeOut = (t) => 1 - Math.pow(1 - t, 3)

    function resampleClosed(points, count) {
      const pts = points.slice()
      if (pts.length && (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1])) pts.push(pts[0])
      const seg = []
      let total = 0
      for (let i = 1; i < pts.length; i++) {
        const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
        seg.push(len)
        total += len
      }
      const out = []
      for (let i = 0; i < count; i++) {
        let dist = (i / count) * total
        let idx = 0
        while (idx < seg.length - 1 && dist > seg[idx]) {
          dist -= seg[idx]
          idx += 1
        }
        const t = seg[idx] ? dist / seg[idx] : 0
        out.push([lerp(pts[idx][0], pts[idx + 1][0], t), lerp(pts[idx][1], pts[idx + 1][1], t)])
      }
      return out
    }

    function circlePoints(cx, cy, r) {
      const pts = []
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (i / N) * Math.PI * 2
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
      }
      return pts
    }

    function cubic(p0, p1, p2, p3, t) {
      const u = 1 - t
      return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
    }

    function pinPoints() {
      const dense = []
      const mapX = (x) => 10 + ((x - 10) * (BOX_W - 20)) / 80
      const mapY = (y) => 8 + ((y - 6) * (BOX_H - 16)) / 122
      for (let i = 0; i <= 48; i++) {
        const a = Math.PI + (i / 48) * Math.PI
        dense.push([mapX(50 + 40 * Math.cos(a)), mapY(46 + 40 * Math.sin(a))])
      }
      for (let i = 1; i <= 36; i++) {
        const t = i / 36
        dense.push([mapX(cubic(90, 90, 50, 50, t)), mapY(cubic(46, 75.4, 128, 128, t))])
      }
      for (let i = 1; i < 36; i++) {
        const t = i / 36
        dense.push([mapX(cubic(50, 50, 10, 10, t)), mapY(cubic(128, 128, 75.4, 46, t))])
      }
      const sampled = resampleClosed(dense, N)
      let best = 0
      sampled.forEach((p, i) => {
        if (p[1] < sampled[best][1]) best = i
      })
      return sampled.slice(best).concat(sampled.slice(0, best))
    }

    const startShape = circlePoints(BOX_W / 2, 58, 46).map(([x, y]) => [(x / BOX_W) * 100, (y / BOX_H) * 100])
    const endShape = pinPoints().map(([x, y]) => [(x / BOX_W) * 100, (y / BOX_H) * 100])

    function setClip(t) {
      const pts = startShape.map((p, i) => [lerp(p[0], endShape[i][0], t), lerp(p[1], endShape[i][1], t)])
      target.style.clipPath = `polygon(${pts.map((p) => `${p[0].toFixed(2)}% ${p[1].toFixed(2)}%`).join(',')})`
    }

    function setPiece(el, dx, dy, rot, sc, cx, cy) {
      el.setAttribute('transform', `translate(${dx} ${dy}) rotate(${rot} ${cx} ${cy}) translate(${cx} ${cy}) scale(${sc}) translate(${-cx} ${-cy})`)
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    function render(raw) {
      const t = raw * 2.15
      const appear = easeOut(clamp(t / 0.28, 0, 1))
      const spinT = ease(clamp((t - 0.16) / 1.05, 0, 1))
      const change = spinT

      setPiece(pieces.top, lerp(0, -18, change), lerp(0, 42, change), lerp(0, -8, change), lerp(1, 0.92, change), 284, 70)
      setPiece(pieces.left, lerp(0, 48, change), lerp(0, 28, change), lerp(0, 16, change), lerp(1, 0.9, change), 110, 130)
      setPiece(pieces.right, lerp(0, -46, change), lerp(0, -36, change), lerp(0, -14, change), lerp(1, 0.9, change), 337, 310)
      setPiece(pieces.bottom, lerp(0, 28, change), lerp(0, -52, change), lerp(0, 10, change), lerp(1, 0.9, change), 164, 364)
      spin.setAttribute('transform', `rotate(${spinT * 360} 225 220) translate(225 220) scale(${lerp(1, 0.78, change)}) translate(-225 -220)`)

      const clipOn = change > 0.34
      target.style.clipPath = clipOn ? target.style.clipPath : 'none'
      const form = ease(clamp((change - 0.18) / 0.82, 0, 1))
      if (clipOn) setClip(form)
      solid.style.opacity = String(ease(clamp((change - 0.28) / 0.42, 0, 1)))
      mark.style.opacity = String(appear * (1 - ease(clamp((change - 0.55) / 0.35, 0, 1))))
      hole.style.top = `${lerp(48, 32, form)}px`
      hole.style.transform = `scale(${easeOut(clamp((form - 0.8) / 0.2, 0, 1))})`
      target.style.transform = `scale(${lerp(1.18, 1, change)})`
      const settle = ease(clamp((t - 1.22) / 0.42, 0, 1))
      target.style.opacity = String(1 - settle)
      pinFinal.style.opacity = String(settle)

      const mapT = easeOut(clamp((t - 0.92) / 0.42, 0, 1))
      mapBase.style.opacity = String(mapT)
      mapBase.style.transform = `scale(${lerp(0.72, 1, mapT)})`

      const copyT = easeOut(clamp((t - 1.5) / 0.4, 0, 1))
      copy.style.opacity = String(copyT)
      copy.style.transform = `translateY(${lerp(10, 0, copyT)}px)`

      const waveOn = searchingRef.current && mapT > 0.9
      if (waveOn) {
        const p = ((t - 1.35) % 1.4) / 1.4
        const grow = easeOut(clamp(p / 0.72, 0, 1))
        const blink = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28
        mapWave.setAttribute('rx', (108 * grow).toFixed(2))
        mapWave.setAttribute('ry', (40 * grow).toFixed(2))
        mapWave.style.opacity = String(0.9 * blink)
        mapWaveRing.setAttribute('rx', (108 * grow).toFixed(2))
        mapWaveRing.setAttribute('ry', (40 * grow).toFixed(2))
        mapWaveRing.style.opacity = String(blink)
        mapDot.setAttribute('r', (2.4 + (1 - grow) * 1.1).toFixed(2))
      } else {
        mapWave.setAttribute('rx', '0')
        mapWave.setAttribute('ry', '0')
        mapWave.style.opacity = '0'
        mapWaveRing.setAttribute('rx', '0')
        mapWaveRing.setAttribute('ry', '0')
        mapWaveRing.style.opacity = '0'
        mapDot.setAttribute('r', '2.4')
      }
    }

    if (reduce) {
      mark.style.opacity = '0'
      target.style.opacity = '0'
      pinFinal.style.opacity = '1'
      mapBase.style.opacity = '1'
      mapBase.style.transform = 'none'
      copy.style.opacity = '1'
      copy.style.transform = 'none'
      return undefined
    }

    const t0 = performance.now()
    const tick = (now) => {
      if (sinkingRef.current) return
      render((now - t0) / 1000)
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  useEffect(() => {
    if (!sinking) return undefined
    let cancelled = false
    const root = rootRef.current
    const pin = root?.querySelector('.loc-pin')
    cancelAnimationFrame(frameRef.current)
    document.body.classList.add('loc-sinking')

    const finish = () => {
      document.body.classList.remove('loc-sinking', 'loc-landed')
      document.querySelectorAll('.loc-pin-fly').forEach((node) => node.remove())
      if (!cancelled) sunkRef.current?.()
    }

    const visibleTarget = () => {
      const nodes = [
        document.querySelector('.home-hero .loc-btn svg'),
        document.querySelector('.desk-nav .loc-line'),
      ]
      return nodes.find((node) => {
        if (!node) return false
        const box = node.getBoundingClientRect()
        return box.width > 0 && box.height > 0
      }) || null
    }

    const start = () => {
      if (cancelled || !pin) {
        finish()
        return
      }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const target = visibleTarget()
      root?.classList.add('is-sinking')
      if (!target || reduce) {
        window.setTimeout(finish, reduce ? 180 : 360)
        return
      }
      const from = pin.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      const flyer = pin.cloneNode(true)
      flyer.classList.add('loc-pin-fly')
      flyer.style.left = `${from.left}px`
      flyer.style.top = `${from.top}px`
      flyer.style.width = `${from.width}px`
      flyer.style.height = `${from.height}px`
      flyer.style.opacity = '1'
      flyer.style.transform = 'translate(0px, 0px) scale(1)'
      document.body.appendChild(flyer)
      pin.style.opacity = '0'
      const landH = Math.max(18, Math.min(22, to.height + 2))
      const scale = landH / from.height
      const landX = to.width > 40 ? to.left + 8 : to.left + to.width / 2
      const landY = to.top + to.height / 2
      const dx = landX - (from.left + from.width / 2)
      const dy = landY - (from.top + from.height / 2)
      requestAnimationFrame(() => {
        flyer.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`
      })
      window.setTimeout(() => {
        document.body.classList.add('loc-landed')
        flyer.style.opacity = '0'
      }, 460)
      window.setTimeout(finish, 580)
    }

    requestAnimationFrame(() => requestAnimationFrame(start))
    return () => {
      cancelled = true
      document.body.classList.remove('loc-sinking', 'loc-landed')
      document.querySelectorAll('.loc-pin-fly').forEach((node) => node.remove())
    }
  }, [sinking])

  return (
    <main ref={rootRef} className="loc-splash" aria-label="Servfex location splash screen">
      <div className="loc-stage">
        <div className="loc-mark-stage" aria-hidden="true">
          <div className="loc-map-base" id="mapBase">
            <svg viewBox="0 0 214 82">
              <defs>
                <clipPath id="mapClip">
                  <ellipse cx="107" cy="44" rx="102" ry="32" />
                </clipPath>
              </defs>
              <ellipse cx="107" cy="44" rx="102" ry="32" fill="#161616" />
              <g clipPath="url(#mapClip)">
                <ellipse id="mapWave" cx="107" cy="40" rx="0" ry="0" fill="rgba(255,255,255,.22)" />
                <ellipse id="mapWaveRing" cx="107" cy="40" rx="0" ry="0" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.6" />
              </g>
              <ellipse cx="107" cy="44" rx="102" ry="32" fill="none" stroke="rgba(255,255,255,.16)" />
              <g clipPath="url(#mapClip)">
                <g id="mapMesh" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <g fill="rgba(255,255,255,.045)" stroke="none">
                    <path d="M-40 20 H-8 V32 H-40 Z" />
                    <path d="M36 18 H68 V30 H36 Z" />
                    <path d="M118 48 H150 V62 H118 Z" />
                    <path d="M188 20 H222 V34 H188 Z" />
                    <path d="M250 46 H286 V60 H250 Z" />
                  </g>
                  <g stroke="rgba(255,255,255,.32)" strokeWidth="0.85">
                    <path d="M-70 16 H36 M48 16 H110 M122 16 H198 M210 16 H330" />
                    <path d="M-70 23 H24 M36 23 H88 M100 23 H164 M176 23 H246 M258 23 H330" />
                    <path d="M-70 31 H16 M28 31 H70 M82 31 H136 M148 31 H206 M218 31 H330" />
                    <path d="M-70 39 H30 M42 39 H98 M110 39 H172 M184 39 H252 M264 39 H330" />
                    <path d="M-70 47 H20 M32 47 H84 M96 47 H152 M164 47 H230 M242 47 H330" />
                    <path d="M-70 55 H34 M46 55 H108 M120 55 H186 M198 55 H264 M276 55 H330" />
                    <path d="M-70 63 H12 M24 63 H78 M90 63 H154 M166 63 H228 M240 63 H330" />
                    <path d="M-70 70 H28 M40 70 H102 M114 70 H176 M188 70 H250 M262 70 H330" />
                    <path d="M-52 8 V76 M-36 10 V74 M-20 8 V76 M-4 12 V72 M12 8 V40 M12 48 V76" />
                    <path d="M28 10 V28 M28 36 V76 M44 8 V76 M60 12 V34 M60 42 V74 M76 8 V76" />
                    <path d="M92 10 V26 M92 34 V76 M108 8 V70 M124 12 V46 M124 54 V76 M140 8 V76" />
                    <path d="M156 10 V30 M156 38 V76 M172 8 V72 M188 12 V48 M188 56 V76 M204 8 V76" />
                    <path d="M220 10 V28 M220 36 V76 M236 8 V70 M252 12 V44 M252 52 V76 M268 8 V76" />
                    <path d="M284 10 V74 M300 8 V76 M316 12 V72" />
                    <path d="M-28 18 L-12 30 M20 18 L36 30 M84 18 L100 30 M132 46 L148 58 M180 18 L196 30 M228 46 L244 58 M276 18 L292 32" />
                  </g>
                  <g stroke="rgba(255,255,255,.42)" strokeWidth="1.15">
                    <path d="M-60 30 C-20 24, 8 40, 42 36 S96 22, 132 30 S188 44, 228 34 S286 20, 340 28" />
                    <path d="M-54 56 C-8 62, 24 48, 64 54 S118 66, 158 52 S214 42, 258 56 S310 64, 346 50" />
                    <path d="M18 10 C22 28, 16 46, 28 72" />
                    <path d="M96 8 C90 26, 104 44, 98 74" />
                    <path d="M176 10 C184 30, 170 48, 182 74" />
                    <path d="M248 12 C240 32, 256 50, 246 72" />
                  </g>
                  <g stroke="rgba(255,255,255,.7)" strokeWidth="2.1">
                    <path d="M-66 64 C-24 58, 4 42, 36 34 C68 26, 92 40, 124 46 C156 52, 178 30, 214 24 C248 18, 286 34, 338 42" />
                    <path d="M-58 16 C-18 22, 12 18, 40 28 C72 40, 88 58, 122 62 C158 66, 186 48, 220 40 C256 32, 292 46, 342 38" />
                  </g>
                </g>
                <text x="48" y="36" textAnchor="middle" fill="rgba(255,255,255,.42)" fontSize="7.5">Park</text>
                <text x="164" y="52" textAnchor="middle" fill="rgba(255,255,255,.42)" fontSize="7.5">Main Rd</text>
              </g>
              <g fill="rgba(255,255,255,.9)">
                <circle id="mapDot" cx="107" cy="40" r="2.4" />
              </g>
              <text id="mapPlace" x="107" y="62" textAnchor="middle" fill="rgba(255,255,255,.78)" fontSize="9">{mapLabel}</text>
            </svg>
          </div>
          <div className="loc-morph" id="target">
            <svg className="loc-mark" id="mark" viewBox="0 0 450 439">
              <g id="spin">
                <path id="left" d="M 96 0 L 101 7 L 98 9 L 100 14 L 218 222 L 215 226 L 190 243 L 157 256 L 141 259 L 106 258 L 86 253 L 59 240 L 44 229 L 25 208 L 10 181 L 3 158 L 1 145 L 2 109 L 10 80 L 20 59 L 35 38 L 53 21 L 81 5 L 95 1 Z" />
                <path id="top" d="M 153 1 L 414 1 L 414 18 L 409 45 L 398 71 L 384 92 L 367 110 L 351 122 L 333 131 L 309 138 L 280 140 L 258 137 L 233 129 L 208 115 L 182 91 L 171 75 L 157 42 L 153 22 L 153 2 Z" />
                <path id="right" d="M 305 184 L 334 184 L 355 188 L 381 198 L 397 208 L 418 227 L 431 245 L 441 266 L 447 288 L 449 305 L 447 332 L 441 354 L 429 378 L 418 393 L 393 416 L 375 427 L 348 437 L 344 437 L 340 425 L 225 220 L 241 207 L 261 196 L 283 188 L 304 185 Z" />
                <path id="bottom" d="M 154 292 L 176 292 L 202 297 L 227 308 L 248 323 L 270 347 L 285 373 L 295 405 L 297 435 L 32 435 L 31 417 L 38 384 L 49 359 L 64 338 L 81 322 L 101 309 L 132 296 L 153 293 Z" />
              </g>
            </svg>
            <div className="loc-solid" id="solid" />
            <div className="loc-hole" id="hole" />
          </div>
          <svg className="loc-pin" id="pinFinal" viewBox="0 0 100 140" aria-hidden="true">
            <path fill="#fff" d="M50 6C27.9 6 10 23.9 10 46c0 29.4 40 82 40 82s40-52.6 40-82C90 23.9 72.1 6 50 6z" />
            <circle cx="50" cy="46" r="19" fill="#000" />
          </svg>
        </div>
        <div className="loc-brand">
          {liveLanding ? (
            <>
              <p className="loc-brand-wish">Happy New Year</p>
              <p className="loc-brand-year">2027</p>
              <p className="loc-brand-tag">Every services. one platform</p>
            </>
          ) : (
            <p className="loc-brand-name">servfex</p>
          )}
        </div>
        <div className="loc-copy" id="copy">
          <p className="loc-status">{status}</p>
          <h1>{place}</h1>
          <p className="loc-address" aria-live="polite">{address}</p>
        </div>
      </div>
    </main>
  )
}
