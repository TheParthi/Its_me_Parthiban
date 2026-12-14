import{r as e}from"./rolldown-runtime-hePW80VL.js";import{a as t,t as n}from"./react-CabsC5_0.js";import{a as r}from"./index-Devk5bxk.js";import{a as i,i as a,n as o,o as s,r as c,t as l}from"./three-hPh5lBNH.js";var u=e(t(),1),d=n(),f={time:{value:0},intro:{value:0},pulse:{value:0},hover:{value:0},scatter:{value:0}},p=`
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
`,m=new a(`#8B5CF6`),h=new a(`#00E5FF`),g=()=>({uTime:{value:0},uIntro:{value:0},uPulse:{value:0},uHover:{value:0},uScatter:{value:0},uScale:{value:1e3},uA:{value:m.clone()},uB:{value:h.clone()}});function _(e){c(()=>{let t=e.current?.uniforms;t&&(t.uTime.value=f.time.value,t.uIntro.value=f.intro.value,t.uPulse.value=f.pulse.value,t.uHover.value=f.hover.value,t.uScatter.value=f.scatter.value)})}var v=`
  uniform float uTime;
  uniform float uIntro;
  uniform float uPulse;
  uniform float uHover;
  uniform float uScatter;
  varying vec3 vView;
  varying float vDisp;
  ${p}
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
`,y=`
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
`;function b(){let e=(0,u.useRef)(null),t=(0,u.useRef)(null),n=(0,u.useMemo)(g,[]);return _(t),c((t,n)=>{if(!e.current)return;let r=1+f.pulse.value*6;e.current.rotation.x+=n*.12*r,e.current.rotation.y+=n*.2*r}),(0,d.jsxs)(`mesh`,{ref:e,children:[(0,d.jsx)(`icosahedronGeometry`,{args:[1.02,40]}),(0,d.jsx)(`shaderMaterial`,{ref:t,vertexShader:v,fragmentShader:y,uniforms:n})]})}var x=`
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
`,S=`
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
`;function C(){let e=(0,u.useRef)(null),t=(0,u.useMemo)(g,[]);return _(e),(0,d.jsxs)(`mesh`,{scale:1.62,children:[(0,d.jsx)(`icosahedronGeometry`,{args:[1,6]}),(0,d.jsx)(`shaderMaterial`,{ref:e,vertexShader:x,fragmentShader:S,uniforms:t,transparent:!0,depthWrite:!1,blending:2})]})}function w(){let e=(0,u.useRef)(null),t=(0,u.useRef)(null),n=(0,u.useMemo)(()=>new i(new s(1.95,1)),[]);return c((n,r)=>{if(!e.current||!t.current)return;let{intro:i,pulse:a,scatter:o,time:s}=f;e.current.rotation.y-=r*(.08+a.value*1.2),e.current.rotation.z+=r*.04;let c=1+Math.sin(s.value*.9)*.025;e.current.scale.setScalar((.55+.45*i.value)*c*(1+a.value*.22)*(1+o.value*.9)),t.current.opacity=(.26+a.value*.5)*i.value*(1-o.value)}),(0,d.jsx)(`lineSegments`,{ref:e,geometry:n,children:(0,d.jsx)(`lineBasicMaterial`,{ref:t,color:`#8B5CF6`,transparent:!0,opacity:0})})}function T({radius:e,tilt:t,speed:n,color:r,dots:i}){let a=(0,u.useRef)(null),o=(0,u.useRef)(null),s=(0,u.useMemo)(()=>{let t=new Float32Array(i*3);for(let n=0;n<i;n++){let r=n/i*Math.PI*2;t[n*3]=Math.cos(r)*e,t[n*3+2]=Math.sin(r)*e}return t},[e,i]);return c((e,t)=>{o.current&&(o.current.rotation.y+=t*n*(1+f.pulse.value*5)),a.current?.scale.setScalar(Math.max(1e-4,f.intro.value)*(1+f.pulse.value*.12)*(1+f.scatter.value*1.4))}),(0,d.jsxs)(`group`,{ref:a,rotation:t,children:[(0,d.jsxs)(`mesh`,{rotation:[Math.PI/2,0,0],children:[(0,d.jsx)(`torusGeometry`,{args:[e,.004,8,160]}),(0,d.jsx)(`meshBasicMaterial`,{color:r,transparent:!0,opacity:.35})]}),(0,d.jsxs)(`group`,{ref:o,children:[(0,d.jsxs)(`points`,{children:[(0,d.jsx)(`bufferGeometry`,{children:(0,d.jsx)(`bufferAttribute`,{attach:`attributes-position`,args:[s,3]})}),(0,d.jsx)(`pointsMaterial`,{color:r,size:.045,sizeAttenuation:!0,transparent:!0,opacity:.9})]}),(0,d.jsxs)(`mesh`,{position:[e,0,0],children:[(0,d.jsx)(`sphereGeometry`,{args:[.05,16,16]}),(0,d.jsx)(`meshBasicMaterial`,{color:`#ffffff`})]})]})]})}var E=`
  uniform float uTime;
  uniform float uIntro;
  uniform float uPulse;
  uniform float uScatter;
  uniform float uScale;
  attribute float aRand;
  attribute float aSize;
  varying float vMix;
  varying float vAlpha;
  ${p}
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
`,D=`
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
`;function O({count:e=4200}){let t=(0,u.useRef)(null),n=(0,u.useMemo)(g,[]);_(t);let{positions:r,rand:i,size:a}=(0,u.useMemo)(()=>{let t=new Float32Array(e*3),n=new Float32Array(e),r=new Float32Array(e);for(let i=0;i<e;i++){let e=Math.random()*Math.PI*2,a=Math.acos(2*Math.random()-1);t[i*3]=Math.sin(a)*Math.cos(e),t[i*3+1]=Math.sin(a)*Math.sin(e),t[i*3+2]=Math.cos(a),n[i]=Math.random(),r[i]=Math.random()}return{positions:t,rand:n,size:r}},[e]);return c(({size:e,viewport:n,camera:r})=>{let i=r.fov*Math.PI/180;t.current&&(t.current.uniforms.uScale.value=e.height*n.dpr/(2*Math.tan(i/2)))}),(0,d.jsxs)(`points`,{rotation:[.42,0,.22],frustumCulled:!1,children:[(0,d.jsxs)(`bufferGeometry`,{children:[(0,d.jsx)(`bufferAttribute`,{attach:`attributes-position`,args:[r,3]}),(0,d.jsx)(`bufferAttribute`,{attach:`attributes-aRand`,args:[i,1]}),(0,d.jsx)(`bufferAttribute`,{attach:`attributes-aSize`,args:[a,1]})]}),(0,d.jsx)(`shaderMaterial`,{ref:t,vertexShader:E,fragmentShader:D,uniforms:n,transparent:!0,depthWrite:!1,blending:2})]})}function k({children:e}){let t=(0,u.useRef)(null);return c(({pointer:e},n)=>{f.time.value+=n;let r=1-.001**n,i=Math.min(1,Math.max(0,window.scrollY/(window.innerHeight*.85)));f.scatter.value+=(i-f.scatter.value)*r,t.current&&(t.current.rotation.y+=(e.x*.5-t.current.rotation.y)*r,t.current.rotation.x+=(-e.y*.35-t.current.rotation.x)*r)}),(0,d.jsx)(`group`,{ref:t,children:e})}function A(){let e=(0,u.useRef)(null);return(0,u.useEffect)(()=>{let t=document.getElementById(`home`);f.intro.value=0,f.pulse.value=0;let n=r(f.intro,{value:[0,1],duration:2600,delay:350,ease:`outExpo`}),i=()=>r(f.pulse,{value:[1,0],duration:1600,ease:`outExpo`}),a=t=>{let n=e.current?.getBoundingClientRect();if(!n)return;let i=Math.hypot(t.clientX-(n.left+n.width/2),t.clientY-(n.top+n.height/2))/(n.width/2);r(f.hover,{value:Math.max(0,1-i),duration:500,ease:`outQuad`})};return t?.addEventListener(`pointerdown`,i,{passive:!0}),window.addEventListener(`pointermove`,a,{passive:!0}),()=>{n.pause(),t?.removeEventListener(`pointerdown`,i),window.removeEventListener(`pointermove`,a)}},[]),(0,d.jsx)(`div`,{ref:e,className:`h-full w-full [mask-image:radial-gradient(circle_closest-side,#000_76%,transparent_100%)]`,children:(0,d.jsx)(o,{dpr:[1,1.75],camera:{position:[0,0,8],fov:42},gl:{antialias:!0,alpha:!0,powerPreference:`high-performance`},eventSource:document.body,eventPrefix:`client`,children:(0,d.jsxs)(k,{children:[(0,d.jsxs)(l,{speed:1.2,rotationIntensity:.25,floatIntensity:.6,children:[(0,d.jsx)(b,{}),(0,d.jsx)(C,{}),(0,d.jsx)(w,{}),(0,d.jsx)(T,{radius:2.35,tilt:[.35,0,.2],speed:.35,color:`#00E5FF`,dots:64}),(0,d.jsx)(T,{radius:2.7,tilt:[-.6,.3,-.1],speed:-.22,color:`#8B5CF6`,dots:90})]}),(0,d.jsx)(O,{})]})})})}export{A as default};