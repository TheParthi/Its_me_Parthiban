import { animate, createAnimatable, onScroll, scrambleText, splitText, stagger, svg, utils } from 'animejs'
import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from './motion'

// One Anime.js effect per section, each chosen for what that section shows.
// Every setup function takes the section's root element, hides only what it
// is about to animate, and returns a cleanup. With reduced motion none of
// them run, so everything is simply present.

type Cleanup = () => void
const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => Array.from(root.querySelectorAll<T>(selector))

/** Runs `setup` on the returned ref's element, unless motion is reduced. */
export function useAnime<T extends HTMLElement>(setup: (root: T) => Cleanup | void, deps: unknown[] = []) {
  const ref = useRef<T>(null)
  const reduced = useReducedMotion()
  useLayoutEffect(() => {
    if (reduced || !ref.current) return
    return setup(ref.current) ?? undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, ...deps])
  return ref
}

/** Calls `play` once, the first time `el` is on screen. */
function onceInView(el: Element, play: () => void, threshold = 0.3): Cleanup {
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      io.disconnect()
      play()
    },
    { threshold },
  )
  io.observe(el)
  return () => io.disconnect()
}

const hide = (els: Element[]) => els.length && utils.set(els, { opacity: 0 })
/** animate(), skipped when there is nothing to animate. */
const run = (els: Element[], params: Parameters<typeof animate>[1]) => (els.length ? animate(els, params) : null)
const clear = (els: Element[]) =>
  els.forEach((el) => {
    const s = (el as HTMLElement).style
    s.opacity = ''
    s.transform = ''
  })

// ---------- About: the text is read along with the scroll ----------

export function aboutMotion(root: HTMLElement): Cleanup {
  const cleanups: Cleanup[] = []

  // The lead paragraph lights up word by word, tied to scroll position.
  const lead = root.querySelector<HTMLElement>('[data-lead]')
  if (lead) {
    const split = splitText(lead, { words: true })
    const read = animate(split.words, {
      opacity: [0.16, 1],
      duration: 400,
      delay: stagger(120),
      ease: 'linear',
      autoplay: onScroll({ target: lead, enter: 'bottom-=12% top', leave: 'center bottom', sync: 0.5 }),
    })
    cleanups.push(() => {
      read.revert()
      split.revert()
    })
  }

  // The fact tiles flip up one after another.
  const facts = all(root, '[data-facts] > div')
  const factsBox = root.querySelector('[data-facts]')
  if (factsBox && facts.length) {
    hide(facts)
    cleanups.push(
      onceInView(factsBox, () =>
        run(facts, {
          opacity: [0, 1],
          rotateX: [-85, 0],
          translateY: [24, 0],
          duration: 800,
          delay: stagger(90),
          ease: 'outExpo',
          onComplete: () => clear(facts),
        }),
      ),
      () => clear(facts),
    )
  }

  // Each principle's title arrives letter by letter.
  all(root, '[data-principle]').forEach((row) => {
    const title = row.querySelector<HTMLElement>('h3')
    if (!title) return
    const split = splitText(title, { chars: true })
    hide(split.chars)
    cleanups.push(
      onceInView(row, () =>
        animate(split.chars, {
          opacity: [0, 1],
          translateY: ['90%', 0],
          rotate: [14, 0],
          duration: 900,
          delay: stagger(26),
          ease: 'outExpo',
        }),
      ),
      () => split.revert(),
    )
  })

  return () => cleanups.forEach((c) => c())
}

// ---------- Projects: the preview tilts towards the cursor ----------

export function projectMotion(root: HTMLElement): Cleanup {
  const cleanups: Cleanup[] = []

  // The outlined number spins through digits before it settles.
  const index = root.querySelector<HTMLElement>('[data-index]')
  if (index) {
    cleanups.push(
      onceInView(index, () => {
        animate(index, { innerHTML: scrambleText({ chars: '0-9' }), duration: 1100 })
      }),
    )
  }

  const card = root.querySelector<HTMLElement>('[data-tilt]')
  const glare = root.querySelector<HTMLElement>('[data-glare]')
  if (card && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const tilt = createAnimatable(card, { rotateX: 500, rotateY: 500, ease: 'out(4)' })
    const move = (e: PointerEvent) => {
      const r = card.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      tilt.rotateY((x - 0.5) * 11)
      tilt.rotateX((0.5 - y) * 8)
      if (glare) {
        glare.style.opacity = '1'
        glare.style.setProperty('--gx', `${x * 100}%`)
        glare.style.setProperty('--gy', `${y * 100}%`)
      }
    }
    const leave = () => {
      tilt.rotateX(0)
      tilt.rotateY(0)
      if (glare) glare.style.opacity = '0'
    }
    card.addEventListener('pointermove', move, { passive: true })
    card.addEventListener('pointerleave', leave, { passive: true })
    cleanups.push(() => {
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerleave', leave)
      tilt.revert()
      card.style.transform = ''
    })
  }

  return () => cleanups.forEach((c) => c())
}

// ---------- Lab: the console powers on like a screen ----------

export function labMotion(root: HTMLElement): Cleanup {
  const box = root.querySelector<HTMLElement>('[data-console]')
  if (!box) return () => {}
  const lights = all(box, '[data-light]')
  const tabs = all(box, '[data-tab]')
  hide([box, ...lights, ...tabs])
  const stop = onceInView(
    box,
    () => {
      animate(box, {
        opacity: { from: 0, to: 1, duration: 180, ease: 'linear' },
        scaleY: [0.012, 1],
        scaleX: [0.55, 1],
        duration: 950,
        ease: 'outExpo',
        onComplete: () => clear([box]),
      })
      run(lights, { opacity: [0, 1], scale: [0, 1], duration: 500, delay: stagger(110, { start: 450 }), ease: 'outBack(3)' })
      run(tabs, {
        opacity: [0, 1],
        translateY: [26, 0],
        duration: 700,
        delay: stagger(110, { start: 520 }),
        ease: 'outExpo',
        onComplete: () => clear(tabs),
      })
    },
    0.2,
  )
  return () => {
    stop()
    clear([box, ...lights, ...tabs])
  }
}

/** The address in the console header re-types itself when the experiment changes. */
export function scrambleNow(el: HTMLElement | null) {
  if (!el) return
  animate(el, { innerHTML: scrambleText({ chars: 'a-z0-9/:', cursor: true }), duration: 650 })
}

// ---------- Experience: each milestone lands with a shockwave ----------

export function experienceMotion(root: HTMLElement): Cleanup {
  const cleanups: Cleanup[] = []
  all(root, '[data-milestone]').forEach((item) => {
    const ring = all(item, '[data-ring]')
    const badge = all(item, '[data-badge]')
    const bullets = all(item, '[data-bullet]')
    hide([...bullets, ...badge])
    cleanups.push(
      onceInView(
        item,
        () => {
          run(ring, { opacity: [0.9, 0], scale: [1, 5], duration: 1100, ease: 'outExpo' })
          run(badge, { opacity: [0, 1], scale: [0.4, 1], duration: 600, delay: 120, ease: 'outBack(3)', onComplete: () => clear(badge) })
          run(bullets, {
            opacity: [0, 1],
            translateX: [-18, 0],
            duration: 600,
            delay: stagger(110, { start: 320 }),
            ease: 'outExpo',
            onComplete: () => clear(bullets),
          })
        },
        0.4,
      ),
      () => clear([...bullets, ...badge]),
    )
  })
  return () => cleanups.forEach((c) => c())
}

// ---------- Now: the topic cards turn over from the centre outwards ----------

export function exploringMotion(root: HTMLElement): Cleanup {
  const grid = root.querySelector<HTMLElement>('[data-explore]')
  const cards = grid ? all(grid, ':scope > li') : []
  if (!grid || !cards.length) return () => {}
  hide(cards)
  const stop = onceInView(
    grid,
    () => {
      // How many cards sit on the first row at this screen width.
      const top = cards[0].offsetTop
      const cols = cards.filter((c) => c.offsetTop === top).length || 1
      run(cards, {
        opacity: [0, 1],
        rotateY: [-75, 0],
        scale: [0.86, 1],
        duration: 1000,
        delay: stagger(120, { grid: [cols, Math.ceil(cards.length / cols)], from: 'center' }),
        ease: 'outExpo',
        onComplete: () => clear(cards),
      })
    },
    0.2,
  )
  return () => {
    stop()
    clear(cards)
  }
}

// ---------- Contact: a line of light traces the form ----------

export function contactMotion(root: HTMLElement): Cleanup {
  const cleanups: Cleanup[] = []
  const form = root.querySelector<HTMLElement>('form')
  const trace = root.querySelector<SVGSVGElement>('[data-trace]')
  const rect = trace?.querySelector('rect')
  if (form && trace && rect) {
    cleanups.push(
      onceInView(
        form,
        () => {
          const { width, height } = form.getBoundingClientRect()
          rect.setAttribute('width', String(Math.max(0, width - 2)))
          rect.setAttribute('height', String(Math.max(0, height - 2)))
          trace.style.opacity = '1'
          animate(svg.createDrawable(rect), {
            draw: ['0 0', '0 1'],
            duration: 1900,
            ease: 'inOutQuart',
            // The traced line is sized once; fade it out so a later resize cannot leave it misplaced.
            onComplete: () => animate(trace, { opacity: [1, 0], duration: 900, ease: 'outQuad' }),
          })
        },
        0.35,
      ),
    )
  }

  const tiles = all(root, '[data-tile]')
  const tilesBox = tiles[0]?.closest('ul')
  if (tilesBox) {
    hide(tiles)
    cleanups.push(
      onceInView(tilesBox, () =>
        run(tiles, {
          opacity: [0, 1],
          rotateX: [-90, 0],
          duration: 800,
          delay: stagger(120),
          ease: 'outBack(1.6)',
          onComplete: () => clear(tiles),
        }),
      ),
      () => clear(tiles),
    )
  }
  return () => cleanups.forEach((c) => c())
}

// ---------- Footer: the name rises letter by letter ----------

export function footerMotion(root: HTMLElement): Cleanup {
  const name = root.querySelector<HTMLElement>('[data-footer-name]')
  if (!name) return () => {}
  const split = splitText(name, { chars: true })
  hide(split.chars)
  const stop = onceInView(
    name,
    () => animate(split.chars, { opacity: [0, 1], translateY: [18, 0], duration: 700, delay: stagger(28), ease: 'outExpo' }),
    0.6,
  )
  return () => {
    stop()
    split.revert()
  }
}
