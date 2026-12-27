// Device capability tier. Animations stay on everywhere; on a "low" device
// they are made cheaper (fewer particles, lower resolution, lighter effects).
//
// The tier starts from hardware hints and can drop once at runtime if the
// first seconds of real frames show the device struggling.

export type PerfTier = 'high' | 'low'

type NavHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }

function initialTier(): PerfTier {
  if (typeof window === 'undefined') return 'high'
  const nav = navigator as NavHints
  const cores = nav.hardwareConcurrency || 4
  const memory = nav.deviceMemory ?? 8
  const saveData = !!nav.connection?.saveData
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (saveData || cores <= 4 || memory <= 4) return 'low'
  // Phones with many cores are still GPU/thermal limited.
  if (coarse && cores <= 6) return 'low'
  return 'high'
}

let tier: PerfTier = initialTier()
const listeners = new Set<() => void>()

function apply() {
  if (typeof document !== 'undefined') document.documentElement.dataset.perf = tier
}
apply()

export const getPerfTier = () => tier
export const isLowPerf = () => tier === 'low'

export function subscribePerf(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

function downgrade() {
  if (tier === 'low') return
  tier = 'low'
  apply()
  listeners.forEach((l) => l())
}

/**
 * Watches real frame times for a few seconds after load. If the median frame
 * is slower than ~30fps, the device is treated as low tier from then on.
 */
export function startFrameProbe() {
  if (typeof window === 'undefined' || tier === 'low') return () => {}
  const samples: number[] = []
  let last = 0
  let raf = 0
  let started = 0
  const tick = (t: number) => {
    if (document.hidden) {
      last = 0
    } else {
      if (!started) started = t
      if (last) samples.push(t - last)
      last = t
    }
    if (t - started < 1500 || samples.length < 60) {
      raf = requestAnimationFrame(tick)
      return
    }
    const sorted = samples.slice().sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1] ?? 0
    if (median > 34) downgrade()
  }
  // Skip the first second: loading work is not representative.
  const t = window.setTimeout(() => (raf = requestAnimationFrame(tick)), 1200)
  return () => {
    window.clearTimeout(t)
    cancelAnimationFrame(raf)
  }
}
