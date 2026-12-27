import { animate, scrambleText } from 'animejs'

// Anime.js effects that are not tied to one section: the dot field behind the
// hero, and the scramble on section labels.

const BASE = 0.22 // resting opacity of a dot
const SPEED = 34 // ms a ripple takes to cross one cell

/**
 * A field of dots that ripples: once from the core when the page opens, from
 * wherever the visitor clicks or taps, under the cursor as it moves, and
 * every few seconds on its own while the hero is on screen.
 * `host` receives the pointer events (the dots themselves sit behind the text).
 */
export function startDotField(root: HTMLElement, host: HTMLElement, cols: number, rows: number) {
  const dots = Array.from(root.querySelectorAll<HTMLElement>('[data-dot]'))
  if (!dots.length || !cols) return () => {}

  const cellAt = (clientX: number, clientY: number) => {
    const r = root.getBoundingClientRect()
    return {
      col: Math.min(cols - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * cols))),
      row: Math.min(rows - 1, Math.max(0, Math.floor(((clientY - r.top) / r.height) * rows))),
    }
  }

  const ripple = (col: number, row: number) => {
    animate(dots, {
      scale: [
        { to: 3.2, duration: 240, ease: 'outQuad' },
        { to: 1, duration: 760, ease: 'outBack(3)' },
      ],
      opacity: [
        { to: 0.8, duration: 240, ease: 'outQuad' },
        { to: BASE, duration: 760, ease: 'outQuad' },
      ],
      backgroundColor: [
        { to: '#00E5FF', duration: 240 },
        { to: '#F5F7FA', duration: 760 },
      ],
      // Each dot waits in proportion to its distance from the origin.
      delay: (_el: unknown, i?: number) => Math.hypot(((i ?? 0) % cols) - col, Math.floor((i ?? 0) / cols) - row) * SPEED,
    })
  }

  // A single dot lighting up under the cursor.
  let last = -1
  let pending: PointerEvent | null = null
  let raf = 0
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    pending = e
    // One layout read and at most one new tween per frame.
    if (!raf) raf = requestAnimationFrame(light)
  }
  const light = () => {
    raf = 0
    const e = pending
    if (!e) return
    const { col, row } = cellAt(e.clientX, e.clientY)
    const i = row * cols + col
    if (i === last || !dots[i]) return
    last = i
    animate(dots[i], {
      scale: [{ to: 5, duration: 120, ease: 'outQuad' }, { to: 1, duration: 900, ease: 'outElastic(1, .45)' }],
      opacity: [{ to: 1, duration: 120 }, { to: BASE, duration: 900 }],
      backgroundColor: [{ to: '#8B5CF6', duration: 120 }, { to: '#F5F7FA', duration: 900 }],
    })
  }
  const onDown = (e: PointerEvent) => {
    const { col, row } = cellAt(e.clientX, e.clientY)
    ripple(col, row)
  }

  let onScreen = true
  const io = new IntersectionObserver(([entry]) => (onScreen = !!entry?.isIntersecting), { threshold: 0.2 })
  io.observe(root)

  // Opening ripple starts where the 3D core sits (right of centre on wide screens).
  const first = window.setTimeout(() => ripple(Math.round(cols * (cols > 16 ? 0.72 : 0.5)), Math.round(rows * 0.45)), 500)
  const idle = window.setInterval(() => {
    if (!onScreen || document.hidden) return
    ripple(Math.floor(Math.random() * cols), Math.floor(Math.random() * rows))
  }, 6500)

  host.addEventListener('pointermove', onMove, { passive: true })
  host.addEventListener('pointerdown', onDown, { passive: true })
  return () => {
    window.clearTimeout(first)
    window.clearInterval(idle)
    cancelAnimationFrame(raf)
    io.disconnect()
    host.removeEventListener('pointermove', onMove)
    host.removeEventListener('pointerdown', onDown)
    dots.forEach((d) => {
      d.style.transform = ''
      d.style.opacity = ''
      d.style.backgroundColor = ''
    })
  }
}

/** The label's letters shuffle and lock into place, once, when it scrolls into view. */
export function scrambleOnView(el: HTMLElement) {
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      io.disconnect()
      animate(el, { innerHTML: scrambleText({ chars: 'A-Z0-9', from: 'left', cursor: true }), duration: 900 })
    },
    { threshold: 0.6 },
  )
  io.observe(el)
  return () => io.disconnect()
}
