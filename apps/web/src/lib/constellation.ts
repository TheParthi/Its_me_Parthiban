import { animate, stagger, svg, utils } from 'animejs'

// Anime.js motion for the Skills section. Everything else on the site is
// animated with Framer Motion / GSAP; this file is the only place Anime.js is
// used, so the two never write to the same element.
//
// The markup carries the ordering as data attributes:
//   data-ci  index of the skill's category around the ring
//   data-ni  index of the skill inside its category
//   data-d   distance of the skill from the centre of the canvas
//   data-cat category name

const HUB_STEP = 90 // ms between one category starting and the next
const NODE_STEP = 35 // ms between skills of the same category

const num = (el: unknown, key: string) => Number((el as HTMLElement).dataset[key] ?? 0)
const all = <T extends Element>(root: ParentNode, selector: string) => Array.from(root.querySelectorAll<T>(selector))

/** Removes what the line-drawing effect leaves behind, so the CSS dash styles work again. */
function clearDraw(els: Element[]) {
  els.forEach((el) => {
    el.removeAttribute('pathLength')
    el.removeAttribute('stroke-dasharray')
    el.removeAttribute('stroke-dashoffset')
    ;(el as SVGElement).style.strokeLinecap = ''
  })
}

function clearInline(els: Element[]) {
  els.forEach((el) => {
    const s = (el as HTMLElement).style
    s.opacity = ''
    s.transform = ''
  })
}

/**
 * The constellation assembles itself the first time it is scrolled into view:
 * category hubs appear, each hub draws a line out to its skills, the skills
 * land at the end of their line, then the links between related skills draw.
 * Returns a cleanup function.
 */
export function igniteConstellation(root: HTMLElement) {
  const hubs = all(root, '[data-hub]')
  const spokes = all(root, '[data-spoke]')
  const nodes = all(root, '[data-node]')
  const links = all(root, '[data-link]')
  const readout = all(root, '[data-readout]')
  const faded = [...hubs, ...nodes, ...readout]
  const lines = [...spokes, ...links]

  // Start states are set here, from script, so the section is never left
  // invisible if this code does not run.
  delete root.dataset.ignited
  if (faded.length) utils.set(faded, { opacity: 0 })
  const spokeDraw = svg.createDrawable(spokes)
  const linkDraw = svg.createDrawable(links)

  let running: { pause: () => unknown }[] = []
  const clear = () => {
    clearDraw(lines)
    clearInline(faded)
  }
  // Filter waves are only allowed once the entrance has finished.
  const settle = () => {
    clear()
    root.dataset.ignited = '1'
  }

  const play = () => {
    const turn = (el: unknown) => num(el, 'ci') * HUB_STEP + num(el, 'ni') * NODE_STEP
    // data-dx / data-dy are in drawing units (the canvas is 1000 wide).
    const unit = root.clientWidth / 1000
    const last = links.length ? 'links' : 'nodes'
    running = [
      animate(hubs, {
        opacity: [0, 1],
        scale: [0, 1],
        duration: 700,
        delay: (el: unknown) => num(el, 'ci') * HUB_STEP,
        ease: 'outBack(2.4)',
      }),
      animate(spokeDraw, {
        draw: ['0 0', '0 1'],
        duration: 850,
        delay: (el: unknown) => 250 + turn(el),
        ease: 'outExpo',
      }),
      // Each skill flies out of its hub, riding the tip of its line.
      animate(nodes, {
        opacity: { from: 0, to: 1, duration: 250, ease: 'outQuad' },
        scale: [0.2, 1],
        translateX: [(el: unknown) => num(el, 'dx') * unit, 0],
        translateY: [(el: unknown) => num(el, 'dy') * unit, 0],
        duration: 850,
        delay: (el: unknown) => 250 + turn(el),
        ease: 'outExpo',
        ...(last === 'nodes' ? { onComplete: settle } : {}),
      }),
      animate(readout, { opacity: [0, 1], duration: 400, delay: 1200, ease: 'outQuad' }),
      animate(linkDraw, {
        draw: ['0 0', '0 1'],
        duration: 650,
        delay: stagger(16, { start: 1300 }),
        ease: 'inOutQuad',
        ...(last === 'links' ? { onComplete: settle } : {}),
      }),
    ]
  }

  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      io.disconnect()
      play()
    },
    { threshold: 0.25 },
  )
  io.observe(root)

  return () => {
    io.disconnect()
    running.forEach((a) => a.pause())
    clear()
  }
}

let pulseRun = 0

/**
 * Answers a filter click: the chosen category's lines redraw from the hub and
 * its skills pulse in order. "All" sends one wave out from the centre.
 */
export function pulseConstellation(root: HTMLElement, category: string) {
  if (root.dataset.ignited !== '1') return
  const match = (el: Element) => category === 'All' || (el as HTMLElement).dataset.cat === category
  const allSpokes = all(root, '[data-spoke]')
  const spokes = allSpokes.filter(match)
  const nodes = all(root, '[data-node]').filter(match)
  if (!nodes.length) return

  const run = ++pulseRun
  const wave = (el: unknown) => (category === 'All' ? num(el, 'd') * 0.55 : num(el, 'ni') * 26)
  clearDraw(allSpokes)
  animate(nodes, {
    scale: [
      { to: 1.1, duration: 150, ease: 'outQuad' },
      { to: 1, duration: 340, ease: 'outBack(2)' },
    ],
    delay: wave,
  })
  animate(svg.createDrawable(spokes), {
    draw: ['0 0', '0 1'],
    duration: 460,
    delay: wave,
    ease: 'outQuart',
    // A newer click owns the lines; only the latest run cleans up.
    onComplete: () => run === pulseRun && clearDraw(allSpokes),
  })
}

/** Phones and tablets: each category's rows arrive one after another, once. */
export function staggerSkillRows(container: HTMLElement) {
  const groups = all<HTMLElement>(container, '[data-skill-group]')
  const rowsOf = (group: Element) => all<HTMLElement>(group, 'li')
  groups.forEach((g) => {
    const rows = rowsOf(g)
    if (rows.length) utils.set(rows, { opacity: 0 })
  })

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        io.unobserve(entry.target)
        const rows = rowsOf(entry.target)
        animate(rows, {
          opacity: [0, 1],
          translateY: [10, 0],
          duration: 380,
          delay: stagger(40),
          ease: 'outQuart',
          onComplete: () => clearInline(rows),
        })
      })
    },
    { threshold: 0.15 },
  )
  groups.forEach((g) => io.observe(g))

  return () => {
    io.disconnect()
    groups.forEach((g) => clearInline(rowsOf(g)))
  }
}
