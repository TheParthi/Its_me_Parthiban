import { motion } from 'framer-motion'
import type { PublicMedia } from '@pg/shared'
import { useEffect, useRef } from 'react'
import { useContent } from '../../content/context'
import { safeHref } from '../../content/format'
import { headingSize, PAD_DEFAULT, SectionBackdrop, sectionAttrs, useSection } from '../../content/sections'
import { EASE, useLowPerf, useReducedMotion } from '../../lib/motion'
import { aboutMotion, useAnime } from '../../lib/sections'
import { Reveal, SectionLabel, SplitHeading } from '../ui/Reveal'

/**
 * Abstract "digital portrait": a dot matrix whose dots swell along
 * interfering waves and bend towards the pointer. Not a photograph.
 */
interface PortraitProps {
  name: string
  initials: string
  degree: string
  school: string
  photo: PublicMedia | null
}

function SignalPortrait({ name, initials, degree, school, photo }: PortraitProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const low = useLowPerf()
  const photoUrl = safeHref(photo?.url)

  useEffect(() => {
    if (photoUrl) return
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    let visible = true
    let running = false
    const pointer = { x: -1, y: -1 }
    // Weak devices draw at 1x and ~30fps; the motion itself is unchanged.
    const dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 2)
    const frameGap = low ? 32 : 0
    let lastDraw = 0
    let client = { x: -1, y: -1 }

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      canvas.width = r.width * dpr
      canvas.height = r.height * dpr
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !reduced && !running) loop(performance.now())
    })
    io.observe(canvas)

    // Only the client position is stored here; it is mapped onto the canvas
    // once per drawn frame instead of reading layout on every pointer event.
    const move = (e: PointerEvent) => {
      client = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointermove', move, { passive: true })

    const draw = (t: number) => {
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const cols = 34
      const gap = w / cols
      const rows = Math.floor(h / gap)
      const time = t / 1000
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const u = i / cols
          const v = j / rows
          // Oval "head" mask with a soft edge.
          const dx = (u - 0.5) / 0.36
          const dy = (v - 0.46) / 0.44
          const mask = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy))
          if (mask <= 0.01) continue
          const wave =
            Math.sin(u * 9 + time * 1.2) * 0.5 +
            Math.sin(v * 11 - time * 0.9) * 0.5 +
            Math.sin((u + v) * 7 + time * 0.6)
          const pd = Math.hypot(u - pointer.x, v - pointer.y)
          const lift = Math.max(0, 0.25 - pd) * 5
          const s = (0.35 + 0.35 * (wave / 2 + 0.5) + lift) * mask
          const x = (i + 0.5) * gap
          const y = (j + 0.5) * gap
          const hue = u + lift * 0.3 > 0.55 ? '0,229,255' : '139,92,246'
          ctx.fillStyle = `rgba(${hue},${0.25 + s * 0.75})`
          ctx.beginPath()
          ctx.arc(x, y, Math.max(0.6, s * gap * 0.42), 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const loop = (t: number) => {
      if (t - lastDraw >= frameGap) {
        lastDraw = t
        if (client.x >= 0) {
          const r = canvas.getBoundingClientRect()
          pointer.x = (client.x - r.left) / r.width
          pointer.y = (client.y - r.top) / r.height
        }
        draw(t)
      }
      running = visible && !reduced
      if (running) raf = requestAnimationFrame(loop)
    }
    loop(performance.now())

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', move)
    }
  }, [reduced, photoUrl, low])

  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] border border-line bg-ink-2">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={photo?.alt || name}
          width={photo?.width ?? undefined}
          height={photo?.height ?? undefined}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
      )}
      <div className={`absolute inset-x-0 top-0 flex justify-between p-5 font-mono text-[10px] tracking-widest ${photoUrl ? 'bg-gradient-to-b from-ink/70 to-transparent text-fg/70' : 'text-dim'}`}>
        <span>{photoUrl ? 'PORTRAIT' : 'SIGNAL / PORTRAIT'}</span>
        <span>{initials}-01</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 border-t border-line bg-ink/60 p-5 backdrop-blur">
        <div className="font-display text-lg font-medium">{name}</div>
        {degree && <div className="mt-1 font-mono text-[11px] text-mute">{degree}</div>}
        {school && <div className="font-mono text-[11px] text-dim">{school}</div>}
      </div>
    </div>
  )
}

export function About() {
  const { bundle } = useContent()
  const profile = bundle.profile
  const about = profile.about
  const view = useSection('about')
  const edu = bundle.education[0]
  const degree = edu ? [edu.degree, edu.field].filter(Boolean).join(' ') : ''
  const root = useAnime<HTMLElement>(aboutMotion, [bundle])
  const lead = view.description || about.lead

  return (
    <section ref={root} id="about" className="sec-y relative px-5 sm:px-8" {...sectionAttrs(view, PAD_DEFAULT)}>
      <SectionBackdrop view={view} />
      <div className="mx-auto max-w-7xl">
        <SectionLabel index={view.index}>{view.eyebrow || 'Identity'}</SectionLabel>

        <div className="mt-10 grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SplitHeading
              text={view.heading || about.heading || 'Beyond the Code.'}
              className={`font-display ${headingSize.xl} font-semibold leading-[0.92] tracking-[-0.04em]`}
            />
            {(view.description || about.lead) && (
              <Reveal delay={0.1}>
                <p key={lead} data-lead className="mt-12 font-display text-[clamp(1.4rem,2.5vw,2.1rem)] font-normal leading-[1.3] tracking-tight text-fg/90">
                  {lead}
                </p>
              </Reveal>
            )}
            <div className="mt-10 grid gap-6 sm:grid-cols-2 sm:pl-[12%]">
              {about.paragraphs.map((p, i) => (
                <Reveal key={i} delay={0.15 + i * 0.1}>
                  <p className="text-[15.5px] leading-relaxed text-mute">{p}</p>
                </Reveal>
              ))}
            </div>

            {about.facts.length > 0 && <Reveal delay={0.2}>
              <dl data-facts className="mt-14 grid grid-cols-2 gap-px overflow-hidden [perspective:900px] rounded-2xl border border-line bg-line sm:grid-cols-4">
                {about.facts.map((f) => (
                  <div key={f.k} className="bg-ink p-4">
                    <dt className="eyebrow !text-[10px]">{f.k}</dt>
                    <dd className="mt-2 text-[13px] leading-snug text-fg/90">{f.v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>}
          </div>

          <div className="lg:col-span-4 lg:col-start-9 lg:pt-24">
            <Reveal y={60}>
              <SignalPortrait
                name={profile.fullName}
                initials={profile.initials}
                degree={degree}
                school={edu?.institution ?? ''}
                photo={profile.photo}
              />
            </Reveal>
          </div>
        </div>

        {/* Engineering philosophy */}
        {about.principles.length > 0 && <div className="mt-28 border-t border-line">
          {about.principles.map((p, i) => (
            <motion.div
              key={p.title + i}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10% 0px' }}
              transition={{ duration: 0.9, ease: EASE, delay: i * 0.08 }}
              data-principle
              className="group relative grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2 overflow-hidden border-b border-line py-8 sm:grid-cols-[80px_1fr_1fr] md:py-10"
              tabIndex={0}
            >
              <span className="absolute inset-0 -z-10 origin-left scale-x-0 bg-gradient-to-r from-violet/10 via-cyan/5 to-transparent transition-transform duration-700 ease-out-expo group-hover:scale-x-100 group-focus:scale-x-100" />
              <span className="font-mono text-sm text-cyan">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="font-display text-[clamp(2.2rem,5vw,4.5rem)] font-semibold uppercase leading-none tracking-[-0.03em] transition-transform duration-700 ease-out-expo group-hover:translate-x-3">
                {p.title}
              </h3>
              <p className="col-start-2 text-base text-mute sm:col-start-3 sm:text-right sm:text-lg">{p.text}</p>
            </motion.div>
          ))}
        </div>}
      </div>
    </section>
  )
}
