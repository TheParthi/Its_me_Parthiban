import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { startDotField } from '../../lib/dotfield'
import { useLowPerf, useReducedMotion } from '../../lib/motion'

/**
 * Hero backdrop: a grid of dots that ripples (Anime.js). With reduced motion
 * the dots are drawn and stay still.
 */
export function DotField() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  // Weak devices get a sparser field: same ripples, far fewer elements to animate.
  const low = useLowPerf()
  const [grid, setGrid] = useState({ cols: 0, rows: 0 })

  // About 560 dots at most (240 on weak devices), never closer than 40px.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const { width, height } = el.getBoundingClientRect()
      const cell = Math.max(low ? 48 : 40, Math.sqrt((width * height) / (low ? 240 : 560)))
      const cols = Math.max(1, Math.round(width / cell))
      const rows = Math.max(1, Math.round(height / cell))
      setGrid((g) => (g.cols === cols && g.rows === rows ? g : { cols, rows }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [low])

  useEffect(() => {
    const el = ref.current
    const host = el?.closest('section')
    if (!el || !host || reduced || !grid.cols) return
    return startDotField(el, host, grid.cols, grid.rows)
  }, [reduced, grid])

  return (
    <div
      ref={ref}
      aria-hidden
      data-deco
      className="absolute inset-0 -z-10 grid [mask-image:radial-gradient(ellipse_75%_65%_at_58%_42%,#000_25%,transparent_80%)]"
      style={{ gridTemplateColumns: `repeat(${grid.cols || 1}, 1fr)`, gridTemplateRows: `repeat(${grid.rows || 1}, 1fr)` }}
    >
      {Array.from({ length: grid.cols * grid.rows }, (_, i) => (
        <span key={i} className="grid place-items-center">
          <i data-dot className="block h-[3px] w-[3px] rounded-full bg-fg opacity-[0.22]" />
        </span>
      ))}
    </div>
  )
}
