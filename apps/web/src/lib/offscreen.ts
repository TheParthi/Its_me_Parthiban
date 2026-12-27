// Pauses looping CSS animations (pulses, dashed flows, marquees, scan lines)
// inside sections that are scrolled out of view. Many of them animate SVG
// properties that the browser cannot hand to the GPU, so each one costs a
// style recalculation on every frame even when nobody can see it.
// Nothing changes on screen: a section resumes before it scrolls back in.

export function pauseOffscreenAnimations(root: ParentNode = document) {
  const sections = Array.from(root.querySelectorAll<HTMLElement>('main > section, body > footer, #root footer'))
  if (!sections.length || typeof IntersectionObserver === 'undefined') return () => {}
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        const el = e.target as HTMLElement
        if (e.isIntersecting) delete el.dataset.offscreen
        else el.dataset.offscreen = ''
      })
    },
    { rootMargin: '200px 0px' },
  )
  sections.forEach((s) => io.observe(s))
  return () => {
    io.disconnect()
    sections.forEach((s) => delete s.dataset.offscreen)
  }
}
