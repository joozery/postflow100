import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, LineSegments, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer, WireframeGeometry,
} from "three";
import type { Bands } from "./sound";

export const MODES = ["chrome", "wire", "vortex"] as const;

export interface Stage {
  mode: number;
  warp: number; // 0..1
  speed: number; // 0..1
  glow: number; // 0..1
  paused: boolean;
  /** 0 in the opening, 1 beside the steps. */
  travel: number;
}

const noise = /* glsl */ `
vec4 permute(vec4 x){return mod(((x*34.)+1.)*x,289.);}
float noise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);
  vec3 i=floor(v+dot(v,C.yyy)),x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g.xyz,l.zxy),i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx,x2=x0-i2+C.yyy,x3=x0-.5;
  i=mod(i,289.);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec4 j=p-49.*floor(p/49.),x_=floor(j/7.),y_=floor(j-7.*x_);
  vec4 x=(x_*2.+.5)/7.-1.,y=(y_*2.+.5)/7.-1.,h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw),s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=normalize(vec3(a0.xy,h.x)),p1=normalize(vec3(a0.zw,h.y)),p2=normalize(vec3(a1.xy,h.z)),p3=normalize(vec3(a1.zw,h.w));
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);
  m*=m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/**
 * The house is a rounded solid cut by seven planes: floor, four walls and two roof slopes.
 * Every direction from its middle meets the surface once, so any sphere can be pushed onto it.
 */
const house = /* glsl */ `
uniform float uTime,uWarp,uBass,uMid,uHigh,uSharp;
float side(float towards,float far){return pow(max(towards,0.)/far,uSharp);}
float reach(vec3 d){
  float s=side(-d.y,.72)+side(d.x,.86)+side(-d.x,.86)+side(d.z,.74)+side(-d.z,.74)
    +side(.62*d.x+.785*d.y,.76)+side(-.62*d.x+.785*d.y,.76);
  return pow(s,-1./uSharp);
}
vec3 surface(vec3 d){
  float n=noise(d*1.35+vec3(0.,uTime*.5,uTime*.3));
  float fine=noise(d*3.6-uTime*.7);
  float push=(uWarp*.26+uMid*.11)*n+(uWarp*uWarp*.09+uMid*.035)*fine;
  return d*(reach(d)*(1.+uBass*.13)+push);
}`;

const chromeVertex = /* glsl */ `
${noise}${house}
varying vec3 vNormal,vView,vPlace;
void main(){
  vec3 d=normalize(position);
  vec3 a=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(d,a);
  vec3 p=surface(d),pa=surface(normalize(d+a*.012)),pb=surface(normalize(d+b*.012));
  vPlace=d*reach(d);
  vNormal=normalize(normalMatrix*cross(pa-p,pb-p));
  vec4 v=modelViewMatrix*vec4(p,1.);
  vView=normalize(v.xyz);
  gl_Position=projectionMatrix*v;
}`;
const chromeFragment = /* glsl */ `
${noise}
uniform float uTime,uFade,uGlow;
varying vec3 vNormal,vView,vPlace;
float box(vec2 p,vec2 at,vec2 size){
  vec2 q=smoothstep(size+.008,size-.008,abs(p-at));
  return q.x*q.y;
}
/** A window of four panes. */
float window(vec2 p,vec2 at){
  return box(p,at,vec2(.13,.14))*(1.-box(p,at,vec2(.012,.2)))*(1.-box(p,at,vec2(.2,.012)));
}
void main(){
  vec3 n=normalize(vNormal);
  if(dot(n,vView)>0.)n=-n;
  vec3 r=reflect(vView,n);
  float flow=noise(r*1.1+vec3(0.,uTime*.22,0.));
  float h=r.y*.8+r.x*.25+flow*.38;
  // Metal shows bands of its surroundings: here a night sky, a horizon and a studio light.
  float horizon=smoothstep(-.1,.02,h)*smoothstep(.3,.08,h);
  float lamp=smoothstep(.5,.62,h)*smoothstep(1.05,.75,h);
  float rim=pow(1.-abs(dot(n,vView)),3.);

  vec3 wall=mix(vec3(.4,.5,.74),vec3(.9,.95,1.),smoothstep(-.55,.3,h));
  wall=mix(wall,vec3(.2,.3,.6),horizon*.6)+lamp*.2;
  wall*=.7+.3*smoothstep(-.9,.2,vPlace.y);
  vec3 roof=mix(vec3(.01,.07,.5),vec3(.05,.33,1.),smoothstep(-.6,.4,h));
  roof=mix(roof,vec3(.0,.05,.36),horizon*.6)+vec3(.55,.8,1.)*lamp*.8;

  float slope=.62*abs(vPlace.x)+.785*vPlace.y;
  float top=smoothstep(.655,.67,slope);
  vec3 c=mix(wall,roof,top);
  // The shadow the roof throws on the wall.
  c*=1.-.45*(1.-top)*smoothstep(.55,.665,slope);
  if(vPlace.z>.45){
    float lit=window(vPlace.xy,vec2(-.45,-.08))+window(vPlace.xy,vec2(.45,-.08));
    c=mix(c,vec3(1.,.93,.74)*(.9+uGlow*.25),clamp(lit,0.,1.)*(1.-top));
    c=mix(c,roof*.8+vec3(.0,.06,.25),box(vPlace.xy,vec2(0.,-.42),vec2(.145,.3)));
    c=mix(c,vec3(.9,.96,1.),smoothstep(.022,.014,length(vPlace.xy-vec2(.09,-.42))));
  }
  c+=vec3(.3,.62,1.)*rim*(.3+uGlow*.45);
  gl_FragColor=vec4(c,uFade);
}`;

const wireVertex = /* glsl */ `
${noise}${house}
varying float vNear;
void main(){
  vec4 v=modelViewMatrix*vec4(surface(normalize(position))*1.02,1.);
  vNear=smoothstep(-7.4,-5.2,v.z);
  gl_Position=projectionMatrix*v;
}`;
const wireFragment = /* glsl */ `
uniform float uFade,uGlow;
varying float vNear;
void main(){
  gl_FragColor=vec4(mix(vec3(.05,.24,.95),vec3(.62,.87,1.),vNear),uFade*(.12+.6*vNear)*(.75+uGlow*.4));
}`;

const vortexVertex = /* glsl */ `
${noise}${house}
attribute float seed;
uniform float uPixels;
varying float vAlpha,vHeat;
void main(){
  vec3 d=normalize(position);
  vec3 p=surface(d)*(1.+.035*sin(seed*90.+uTime));
  float leaves=step(.52,seed),life=fract(seed*37.+uTime*.075);
  // Listings leaving the house: outwards, turning, and settling into a flat disc.
  float far=leaves*life*(2.3+uBass*.5),turn=leaves*(life*3.4+uTime*.12);
  p*=1.+far;
  p.y*=1.-leaves*smoothstep(0.,.5,life)*.84;
  p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
  vec4 v=modelViewMatrix*vec4(p,1.);
  vHeat=mix(fract(seed*11.),life,leaves*.6);
  vAlpha=mix(.85,smoothstep(0.,.08,life)*pow(1.-life,1.2),leaves)*(.85+uHigh);
  gl_PointSize=uPixels*(2.1+uHigh*2.+2.2*fract(seed*53.))*(6./-v.z);
  gl_Position=projectionMatrix*v;
}`;
const vortexFragment = /* glsl */ `
uniform float uFade;
varying float vAlpha,vHeat;
void main(){
  float dot_=smoothstep(.5,.12,length(gl_PointCoord-.5));
  gl_FragColor=vec4(mix(vec3(.1,.33,1.),vec3(.72,.92,1.),vHeat),dot_*vAlpha*uFade);
}`;

const haloFragment = /* glsl */ `
uniform float uGlow;
varying vec2 vUv;
void main(){
  float d=length(vUv-.5)*2.;
  gl_FragColor=vec4(.05,.27,1.,pow(max(1.-d,0.),2.)*(.34+uGlow*.3));
}`;

export function mount(canvas: HTMLCanvasElement, stage: Stage, listen: () => Bands | null, onFrame: (bands: Bands) => void) {
  const small = innerWidth < 700;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  const pixels = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  renderer.setPixelRatio(pixels);
  renderer.setClearColor(new Color(0), 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 30);
  camera.position.z = 6.4;

  const shared = {
    uTime: { value: 0 }, uWarp: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 },
    uGlow: { value: 0 }, uSharp: { value: 30 }, uPixels: { value: pixels },
  };
  const material = (vertexShader: string, fragmentShader: string, extra = {}) =>
    new ShaderMaterial({ uniforms: { ...shared, uFade: { value: 0 } }, vertexShader, fragmentShader, transparent: true, depthWrite: false, ...extra });
  const light = { blending: AdditiveBlending };

  const count = small ? 12_000 : 30_000;
  const cloud = new BufferGeometry();
  const places = new Float32Array(count * 3), seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // An even spread over a sphere.
    const y = 1 - (2 * (i + 0.5)) / count, ring = Math.sqrt(1 - y * y), angle = i * 2.399963;
    places.set([Math.cos(angle) * ring, y, Math.sin(angle) * ring], i * 3);
    seeds[i] = Math.random();
  }
  cloud.setAttribute("position", new BufferAttribute(places, 3));
  cloud.setAttribute("seed", new BufferAttribute(seeds, 1));

  const ball = new IcosahedronGeometry(1, small ? 9 : 13);
  const forms = [
    new Mesh(new SphereGeometry(1, small ? 120 : 200, small ? 80 : 130), material(chromeVertex, chromeFragment, { depthWrite: true })),
    new LineSegments(new WireframeGeometry(ball), material(wireVertex, wireFragment, light)),
    new Points(cloud, material(vortexVertex, vortexFragment, light)),
  ];
  ball.dispose();
  const model = new Group();
  for (const form of forms) {
    form.frustumCulled = false; // the shaders move the points, so their stored bounds are wrong
    model.add(form);
  }
  const halo = new Mesh(new PlaneGeometry(6.5, 6.5), material("varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", haloFragment, light));
  halo.renderOrder = -1;
  halo.position.z = -1.5;
  const place = new Group();
  place.add(halo, model);
  scene.add(place);

  const drag = { x: 0, y: 0, active: false };
  const down = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button === 0) drag.active = true; };
  const move = (e: PointerEvent) => {
    if (!drag.active) return;
    drag.x += e.movementX * 0.006;
    drag.y = Math.max(-0.5, Math.min(0.5, drag.y + e.movementY * 0.004));
  };
  const up = () => { drag.active = false; };
  const area = canvas.parentElement!.parentElement!.parentElement!;
  area.addEventListener("pointerdown", down);
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);

  const heard: Bands = { bass: 0, mid: 0, high: 0, level: 0 };
  let frame = 0, last = 0, seen = true, travel = stage.travel, first = true, drawn = "";
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    drawn = "";
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
  sight.observe(canvas);

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!seen) return;
    const still = stage.paused;
    // When motion is off, a picture is only drawn again after something was changed.
    const key = [stage.mode, stage.warp, stage.glow, stage.travel, drag.x, drag.y].join();
    if (still && key === drawn) return;
    drawn = key;

    const now_ = still ? null : listen();
    // Rising is quicker than falling, and both are slow enough never to flash.
    for (const name of ["bass", "mid", "high", "level"] as const) {
      const target = now_ ? now_[name] : 0;
      heard[name] += (target - heard[name]) * Math.min(1, passed * (target > heard[name] ? 9 : 3.5));
    }
    if (!still) shared.uTime.value += passed * (0.15 + stage.speed * 1.3);
    shared.uWarp.value = stage.warp;
    shared.uBass.value = heard.bass;
    shared.uMid.value = heard.mid;
    shared.uHigh.value = heard.high;
    shared.uGlow.value = Math.min(1, stage.glow * 0.8 + heard.level * 0.7);
    shared.uSharp.value = 44 - stage.warp * 34;

    const settle = first || still ? 1 : Math.min(1, passed * 4);
    travel += (stage.travel - travel) * settle;
    forms.forEach((form, i) => {
      const fade = form.material.uniforms.uFade;
      fade.value += ((i === stage.mode ? 1 : 0) - fade.value) * settle;
      form.visible = fade.value > 0.01;
    });
    first = false;

    const half = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
    const wide = camera.aspect > 1;
    place.position.set(wide ? half * (0.47 - travel * 1.09) : 0, wide ? 0.08 - travel * 1.02 : 0.86 - travel * 0.5, 0);
    place.scale.setScalar(wide ? 1.12 - travel * 0.6 : 0.6);
    if (!drag.active) {
      drag.x *= 1 - passed * 0.5;
      drag.y *= 1 - passed * 0.8;
    }
    // On a phone the steps are written over the house, so it steps back.
    canvas.style.opacity = wide ? "1" : String(1 - travel * 0.75);
    const time = shared.uTime.value;
    model.rotation.set(0.16 + drag.y + 0.06 * Math.sin(time * 0.6), -0.46 + drag.x + 0.3 * Math.sin(time * 0.35), 0);
    renderer.render(scene, camera);
    onFrame(heard);
  }
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    sight.disconnect();
    area.removeEventListener("pointerdown", down);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    for (const form of [...forms, halo]) {
      form.geometry.dispose();
      form.material.dispose();
    }
    renderer.dispose();
  };
}
