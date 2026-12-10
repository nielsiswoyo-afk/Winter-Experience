import { useEffect, useRef } from 'react'

const AREA_PER_FLAKE = 14000 // one flake per this many square pixels
const MIN_FLAKES = 40
const MAX_FLAKES = 140
const BURST_RADIUS = 140

// Falling snow on a canvas. Interactive: moving the pointer sweeps the flakes
// sideways like a gust of wind, and tapping or clicking blows nearby flakes away.
export default function Snow({ density = 1 }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    let w = 0
    let h = 0
    let raf = 0
    let flakes = []
    let wind = 0
    let targetWind = 0
    let lastX = null

    const spawn = (anywhere) => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -8,
      r: Math.random() * 1.8 + 0.6,
      v: Math.random() * 0.5 + 0.25,
      s: Math.random() * 6,
      vx: 0,
      vy: 0,
    })

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = 'rgba(247,240,229,.75)'
      for (const p of flakes) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(MIN_FLAKES, Math.min(MAX_FLAKES, Math.round((w * h) / AREA_PER_FLAKE))) * density
      flakes = Array.from({ length: Math.round(count) }, () => spawn(true))
      if (reduceMotion) draw() // a still snowfall, no animation
    }

    const step = () => {
      wind += (targetWind - wind) * 0.05
      targetWind *= 0.96
      for (const p of flakes) {
        p.s += 0.01
        p.vx *= 0.95
        p.vy *= 0.95
        p.x += Math.sin(p.s) * 0.4 + wind * p.r * 0.5 + p.vx
        p.y += p.v + p.vy
        if (p.y > h + 6) Object.assign(p, spawn(false))
        if (p.x > w + 6) p.x = -6
        if (p.x < -6) p.x = w + 6
      }
      draw()
      raf = requestAnimationFrame(step)
    }

    const onMove = (e) => {
      if (lastX !== null) {
        const gust = (e.clientX - lastX) * 0.15
        targetWind = Math.max(-3, Math.min(3, targetWind + gust))
      }
      lastX = e.clientX
    }

    const onLeave = () => {
      lastX = null
    }

    const onDown = (e) => {
      for (const p of flakes) {
        const dx = p.x - e.clientX
        const dy = p.y - e.clientY
        const d = Math.hypot(dx, dy)
        if (d > 0 && d < BURST_RADIUS) {
          const force = (1 - d / BURST_RADIUS) * 6
          p.vx += (dx / d) * force
          p.vy += (dy / d) * force
        }
      }
    }

    resize()
    window.addEventListener('resize', resize)

    if (!reduceMotion) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown, { passive: true })
      window.addEventListener('pointerleave', onLeave)
      raf = requestAnimationFrame(step)
    }

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [density])

  return <canvas ref={ref} className="snow" aria-hidden="true" />
}
