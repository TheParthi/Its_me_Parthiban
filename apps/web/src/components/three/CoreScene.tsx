import { Canvas, useFrame } from '@react-three/fiber'
import { Float, PerformanceMonitor } from '@react-three/drei'
import { animate } from 'animejs'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useLowPerf } from '../../lib/motion'

// "Computational core": a living, liquid-metal kernel whose surface is moved
// by noise on the graphics card, inside a holographic shell and a breathing
// wire lattice, with a swarm of particles orbiting it like a disc.
//
// It reacts: it assembles itself when the page opens, sends out a shockwave
// when the hero is clicked or tapped, grows restless as the cursor comes
// near, and breaks apart into particles as the visitor scrolls away.

/** Values every part of the scene reads. Anime.js animates `intro` and `pulse`. */
const fx = {
  time: { value: 0 },
  intro: { value: 0 }, // 0 = not assembled, 1 = assembled
  pulse: { value: 0 }, // 1 right after a click, decays to 0
  hover: { value: 0 }, // 0..1, how close the cursor is to the core
  hoverTarget: { value: 0 }, // set by pointer events, eased towards in the frame loop
  scatter: { value: 0 }, // 0..1, how far the hero has been scrolled away
}

// Simplex noise (Ian McEwan / Ashima Arts, MIT licence).
const noise = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`

const A = new THREE.Color('#8B5CF6')
const B = new THREE.Color('#00E5FF')

/** A fresh set of uniforms for one material. */
const makeUniforms = () => ({
  uTime: { value: 0 },
  uIntro: { value: 0 },
  uPulse: { value: 0 },
  uHover: { value: 0 },
  uScatter: { value: 0 },
  uScale: { value: 1000 },
  uA: { value: A.clone() },
  uB: { value: B.clone() },
})

/** Copies the shared values into a shader material on every frame. */
function useFx(mat: React.RefObject<THREE.ShaderMaterial | null>) {
  useFrame(() => {
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value = fx.time.value
    u.uIntro.value = fx.intro.value
    u.uPulse.value = fx.pulse.value
    u.uHover.value = fx.hover.value
    u.uScatter.value = fx.scatter.value
  })
}

// ---------- Kernel: the liquid-metal body ----------

const kernelVertex = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uPulse;
  uniform float uHover;
  uniform float uScatter;
  varying vec3 vView;
  varying float vDisp;
  ${noise}
  void main() {
    float slow = snoise(normal * 1.25 + uTime * 0.28);
    float fine = snoise(normal * 3.1 - uTime * 0.45) * 0.32;
    float amp = 0.2 + uHover * 0.12 + uPulse * 0.42;
    float disp = (slow + fine) * amp;
    vDisp = disp;
    vec3 p = position * (1.0 + disp);
    p *= uIntro * (1.0 - uScatter * 0.75);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`
const kernelFragment = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec3 vView;
  varying float vDisp;
  void main() {
    // The surface normal is rebuilt from the moved shape, so light follows the waves.
    vec3 N = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 V = normalize(-vView);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    vec3 L = normalize(vec3(0.5, 0.7, 0.8));
    float diff = max(dot(N, L), 0.0);
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 48.0);
    vec3 base = mix(vec3(0.02, 0.015, 0.07), uA * 0.5, smoothstep(-0.25, 0.4, vDisp));
    vec3 irid = mix(uA, uB, 0.5 + 0.5 * sin(vDisp * 10.0 + uTime * 0.8 + fres * 3.0));
    vec3 col = base * (0.3 + 0.9 * diff) + irid * fres * 1.5 + vec3(spec) * 0.9 + uB * uPulse * 0.35;
    gl_FragColor = vec4(col, 1.0);
  }
`

function Kernel({ detail = 40 }: { detail?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(makeUniforms, [])
  useFx(mat)
  useFrame((_, dt) => {
    if (!ref.current) return
    // A click gives the kernel a spin that dies down with the pulse.
    const kick = 1 + fx.pulse.value * 6
    ref.current.rotation.x += dt * 0.12 * kick
    ref.current.rotation.y += dt * 0.2 * kick
  })
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[1.02, detail]} />
      <shaderMaterial ref={mat} vertexShader={kernelVertex} fragmentShader={kernelFragment} uniforms={uniforms} />
    </mesh>
  )
}

// ---------- Shell: holographic halo ----------

const shellVertex = /* glsl */ `
  uniform float uIntro;
  uniform float uPulse;
  uniform float uScatter;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 p = position * uIntro * (1.0 + uPulse * 0.35) * (1.0 - uScatter * 0.5);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const shellFragment = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform float uScatter;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float f = pow(1.0 - abs(dot(vNormal, vView)), 2.6);
    float band = 0.5 + 0.5 * sin(vNormal.y * 14.0 + uTime * 1.4);
    vec3 col = mix(uA, uB, band);
    gl_FragColor = vec4(col, f * (0.7 + uPulse * 0.6) * (1.0 - uScatter));
  }
`

function Shell() {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(makeUniforms, [])
  useFx(mat)
  return (
    <mesh scale={1.62}>
      <icosahedronGeometry args={[1, 6]} />
      <shaderMaterial
        ref={mat}
        vertexShader={shellVertex}
        fragmentShader={shellFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

// ---------- Lattice: breathing wire cage ----------

function Lattice() {
  const ref = useRef<THREE.LineSegments>(null)
  const mat = useRef<THREE.LineBasicMaterial>(null)
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.95, 1)), [])
  useFrame((_, dt) => {
    if (!ref.current || !mat.current) return
    const { intro, pulse, scatter, time } = fx
    ref.current.rotation.y -= dt * (0.08 + pulse.value * 1.2)
    ref.current.rotation.z += dt * 0.04
    const breathe = 1 + Math.sin(time.value * 0.9) * 0.025
    ref.current.scale.setScalar((0.55 + 0.45 * intro.value) * breathe * (1 + pulse.value * 0.22) * (1 + scatter.value * 0.9))
    mat.current.opacity = (0.26 + pulse.value * 0.5) * intro.value * (1 - scatter.value)
  })
  return (
    <lineSegments ref={ref} geometry={geo}>
      <lineBasicMaterial ref={mat} color="#8B5CF6" transparent opacity={0} />
    </lineSegments>
  )
}

// ---------- Rings with a data packet ----------

function Ring({ radius, tilt, speed, color, dots }: { radius: number; tilt: [number, number, number]; speed: number; color: string; dots: number }) {
  const outer = useRef<THREE.Group>(null)
  const ref = useRef<THREE.Group>(null)
  const points = useMemo(() => {
    const arr = new Float32Array(dots * 3)
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2
      arr[i * 3] = Math.cos(a) * radius
      arr[i * 3 + 2] = Math.sin(a) * radius
    }
    return arr
  }, [radius, dots])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed * (1 + fx.pulse.value * 5)
    outer.current?.scale.setScalar(Math.max(0.0001, fx.intro.value) * (1 + fx.pulse.value * 0.12) * (1 + fx.scatter.value * 1.4))
  })
  return (
    <group ref={outer} rotation={tilt}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.004, 8, 160]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} />
      </mesh>
      <group ref={ref}>
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[points, 3]} />
          </bufferGeometry>
          <pointsMaterial color={color} size={0.045} sizeAttenuation transparent opacity={0.9} />
        </points>
        {/* A single brighter "packet" riding the ring. */}
        <mesh position={[radius, 0, 0]}>
          <sphereGeometry args={[0.05, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

// ---------- Swarm: particles orbiting as a disc and a halo ----------

const swarmVertex = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uPulse;
  uniform float uScatter;
  uniform float uScale;
  attribute float aRand;
  attribute float aSize;
  varying float vMix;
  varying float vAlpha;
  ${noise}
  void main() {
    vec3 dir = normalize(position);
    float r = mix(2.05, 3.7, aRand);
    // Inner particles orbit faster than outer ones, like a real disc.
    float ang = (uTime * 0.5 + uPulse * 0.6) / r + aRand * 6.2831;
    float c = cos(ang), s = sin(ang);
    dir.xz = mat2(c, -s, s, c) * dir.xz;
    vec3 p = dir * r;
    // Most particles are pressed into a thin disc; the rest form a loose halo.
    float inDisc = step(aSize, 0.62);
    p.y *= mix(1.0, 0.14, inDisc);
    p += 0.22 * vec3(
      snoise(p * 0.7 + uTime * 0.12),
      snoise(p * 0.7 + 7.0 - uTime * 0.12),
      snoise(p * 0.7 + 13.0 + uTime * 0.1));
    p *= mix(5.0, 1.0, uIntro);
    p *= 1.0 + uPulse * 0.55 * (1.0 - aRand * 0.6);
    p *= 1.0 + uScatter * (1.2 + aRand * 2.4);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.018 + aSize * 0.03) * (1.0 + uPulse * 1.2) * uScale / -mv.z;
    vMix = aRand;
    vAlpha = (0.35 + 0.65 * aSize) * uIntro * (1.0 - uScatter * 0.7);
  }
`
const swarmFragment = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vMix;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    vec3 col = mix(uB, uA, vMix) + vec3(0.25);
    gl_FragColor = vec4(col, a * vAlpha);
  }
`

function Swarm({ count = 4200 }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(makeUniforms, [])
  useFx(mat)
  const { positions, rand, size } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const rand = new Float32Array(count)
    const size = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = Math.random() * Math.PI * 2
      const p = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = Math.sin(p) * Math.cos(t)
      positions[i * 3 + 1] = Math.sin(p) * Math.sin(t)
      positions[i * 3 + 2] = Math.cos(p)
      rand[i] = Math.random()
      size[i] = Math.random()
    }
    return { positions, rand, size }
  }, [count])
  useFrame(({ size: view, viewport, camera }) => {
    // Converts a size in scene units into pixels for the current canvas.
    const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180
    if (mat.current) mat.current.uniforms.uScale.value = (view.height * viewport.dpr) / (2 * Math.tan(fov / 2))
  })
  return (
    <points rotation={[0.42, 0, 0.22]} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aRand" args={[rand, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[size, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        vertexShader={swarmVertex}
        fragmentShader={swarmFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/** Drives the shared values, and eases the whole rig towards the pointer. */
function Rig({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ pointer }, dt) => {
    fx.time.value += dt
    const k = 1 - Math.pow(0.001, dt)
    // Cursor proximity eases here instead of starting a tween per pointer event.
    fx.hover.value += (fx.hoverTarget.value - fx.hover.value) * (1 - Math.pow(0.004, dt))
    const scrolled = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.85)))
    fx.scatter.value += (scrolled - fx.scatter.value) * k
    if (!ref.current) return
    ref.current.rotation.y += (pointer.x * 0.5 - ref.current.rotation.y) * k
    ref.current.rotation.x += (-pointer.y * 0.35 - ref.current.rotation.x) * k
  })
  return <group ref={ref}>{children}</group>
}

export default function CoreScene() {
  const wrap = useRef<HTMLDivElement>(null)
  const low = useLowPerf()
  // Rendering pauses while the hero is off-screen or the tab is hidden.
  const [active, setActive] = useState(true)
  // Resolution can step down at runtime if frames start dropping.
  const cap = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75)
  const [dpr, setDpr] = useState(cap)
  useEffect(() => setDpr(cap), [cap])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    let onScreen = true
    const update = () => setActive(onScreen && !document.hidden)
    const io = new IntersectionObserver(([e]) => {
      onScreen = !!e?.isIntersecting
      update()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  useEffect(() => {
    const hero = document.getElementById('home')
    // Assemble once, shortly after the canvas appears.
    fx.intro.value = 0
    fx.pulse.value = 0
    fx.hover.value = 0
    fx.hoverTarget.value = 0
    const intro = animate(fx.intro, { value: [0, 1], duration: 2600, delay: 350, ease: 'outExpo' })
    const pulse = () => animate(fx.pulse, { value: [1, 0], duration: 1600, ease: 'outExpo' })
    // The cursor coming near the core makes the surface restless. The rect is
    // read at most once per frame, and only a target value is written.
    let pending: PointerEvent | null = null
    let raf = 0
    const read = () => {
      raf = 0
      const e = pending
      const r = wrap.current?.getBoundingClientRect()
      if (!e || !r || !r.width) return
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / (r.width / 2)
      fx.hoverTarget.value = Math.max(0, 1 - d)
    }
    const near = (e: PointerEvent) => {
      pending = e
      if (!raf) raf = requestAnimationFrame(read)
    }
    hero?.addEventListener('pointerdown', pulse, { passive: true })
    window.addEventListener('pointermove', near, { passive: true })
    return () => {
      intro.pause()
      cancelAnimationFrame(raf)
      hero?.removeEventListener('pointerdown', pulse)
      window.removeEventListener('pointermove', near)
    }
  }, [])

  return (
    <div ref={wrap} className="h-full w-full [mask-image:radial-gradient(circle_closest-side,#000_76%,transparent_100%)]">
      <Canvas
        dpr={dpr}
        frameloop={active ? 'always' : 'never'}
        camera={{ position: [0, 0, 8], fov: 42 }}
        gl={{ antialias: !low, alpha: true, powerPreference: 'high-performance' }}
        eventSource={document.body}
        eventPrefix="client"
      >
        <PerformanceMonitor flipflops={2} onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />
        <Rig>
          <Float speed={1.2} rotationIntensity={0.25} floatIntensity={0.6}>
            <Kernel detail={low ? 18 : 40} />
            <Shell />
            <Lattice />
            <Ring radius={2.35} tilt={[0.35, 0, 0.2]} speed={0.35} color="#00E5FF" dots={64} />
            <Ring radius={2.7} tilt={[-0.6, 0.3, -0.1]} speed={-0.22} color="#8B5CF6" dots={90} />
          </Float>
          <Swarm count={low ? 1600 : 4200} />
        </Rig>
      </Canvas>
    </div>
  )
}
