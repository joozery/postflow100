import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene,
  ShadowMaterial, Shape, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3, WebGLRenderer, type BufferGeometry, type Material, type Object3D,
} from "three";

const BLUE = "#3b6fd4";
const CARD = { width: 1.12, height: 0.94 };
// Where each website card floats, and how much it leans towards the house.
const CARDS: [number, number, number, number][] = [
  [-2.35, 1.0, 0.5, 0.3], [-1.95, 2.35, -0.2, 0.22], [-0.68, 3.02, -0.6, 0.08],
  [0.72, 3.02, -0.6, -0.08], [1.98, 2.35, -0.2, -0.22], [2.38, 1.0, 0.5, -0.3],
];
const SKIES = ["#cfe0f7", "#dbe7f4", "#d5e6ee", "#d3def5", "#dfe9f5", "#cfe3f0"];
const ROUND = 9; // seconds for every website to receive the listing
const HOLD = 3; // then a rest before it starts again

/** One website showing the listing. The tick is a separate picture, so it can appear later. */
function picture(sky: string, done: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 448;
  canvas.height = 376;
  const c = canvas.getContext("2d")!;
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  if (done) {
    c.fillStyle = "#2f9e6e";
    c.beginPath();
    c.arc(384, 316, 34, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#fff";
    c.lineWidth = 8;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(369, 317);
    c.lineTo(380, 328);
    c.lineTo(400, 305);
    c.stroke();
  } else {
    box(2, 2, 444, 372, 26, "#d5e0ee");
    box(5, 5, 438, 366, 24, "#ffffff");
    for (let i = 0; i < 3; i++) box(26 + i * 20, 24, 11, 11, 6, "#c3d0e2");
    box(110, 20, 306, 19, 10, "#eef3f9");
    c.save();
    c.beginPath();
    c.roundRect(26, 58, 396, 186, 12);
    c.clip();
    c.fillStyle = sky;
    c.fillRect(26, 58, 396, 186);
    c.fillStyle = "#b9d3c4";
    c.fillRect(26, 214, 396, 30);
    box(152, 148, 144, 76, 2, "#ffffff");
    c.fillStyle = BLUE;
    c.beginPath();
    c.moveTo(134, 152);
    c.lineTo(224, 92);
    c.lineTo(314, 152);
    c.fill();
    box(172, 168, 32, 28, 2, "#a9c4ea");
    box(244, 168, 28, 56, 2, "#6f93d2");
    c.restore();
    box(26, 264, 210, 20, 10, "#5b7296");
    box(26, 298, 270, 14, 7, "#d8e1ec");
    box(26, 324, 190, 14, 7, "#d8e1ec");
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const smooth = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};

/** A small model house sending its listing to the websites around it. */
export function mount(canvas: HTMLCanvasElement, still: boolean) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 40);
  camera.position.set(0, 2.9, 12.4);
  camera.lookAt(0, 1.42, 0);

  scene.add(new HemisphereLight("#ffffff", "#c9d8ec", 2.1));
  const sun = new DirectionalLight("#fff6ea", 2.3);
  sun.position.set(-4, 7, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 });
  scene.add(sun);

  const matte = (color: string) => new MeshStandardMaterial({ color: new Color(color), roughness: 0.85 });
  const white = matte("#fbfcfe"), roof = matte(BLUE), glass = matte("#a8c5ee"), door = matte("#2c56ad"), stone = matte("#e6edf6"), leaf = matte("#8fbba6"), trunk = matte("#b8a793"), lawn = matte("#d3e5db");
  const house = new Group();
  const put = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number, parent: Object3D = house) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  put(new CylinderGeometry(1.95, 1.95, 0.12, 96), lawn, 0, -0.06, 0);
  put(new BoxGeometry(2.36, 0.08, 1.7), stone, 0.02, 0.04, 0);
  const front = new Shape();
  front.moveTo(-0.72, 0);
  front.lineTo(0.72, 0);
  front.lineTo(0.72, 0.98);
  front.lineTo(0, 1.6);
  front.lineTo(-0.72, 0.98);
  put(new ExtrudeGeometry(front, { depth: 1.36, bevelEnabled: false }), white, -0.38, 0.08, -0.68);
  const slope = Math.atan2(0.62, 0.72);
  for (const way of [-1, 1]) {
    const slab = put(new BoxGeometry(1.12, 0.09, 1.62), roof, -0.38 + way * 0.41, 1.375, 0);
    slab.rotation.z = -way * slope;
  }
  put(new BoxGeometry(0.17, 0.5, 0.17), white, 0.02, 1.7, -0.36);
  // The lower wing, with a flat roof.
  put(new BoxGeometry(0.86, 0.72, 1.12), white, 0.74, 0.44, -0.04);
  put(new BoxGeometry(0.98, 0.08, 1.26), roof, 0.76, 0.84, -0.04);
  const window = (x: number, y: number, z: number, w: number, h: number) => {
    put(new BoxGeometry(w + 0.07, h + 0.07, 0.05), white, x, y, z);
    put(new BoxGeometry(w, h, 0.05), glass, x, y, z + 0.015);
    put(new BoxGeometry(0.025, h, 0.05), white, x, y, z + 0.025);
  };
  window(-0.72, 0.58, 0.69, 0.32, 0.36);
  window(-0.38, 1.2, 0.69, 0.26, 0.26);
  window(0.76, 0.48, 0.53, 0.5, 0.32);
  put(new BoxGeometry(0.3, 0.58, 0.05), door, -0.1, 0.37, 0.69);
  put(new BoxGeometry(0.46, 0.05, 0.26), stone, -0.1, 0.1, 0.84);
  put(new BoxGeometry(0.34, 0.02, 0.86), stone, -0.1, 0.012, 1.38);
  const tree = (x: number, z: number, size: number) => {
    put(new CylinderGeometry(0.035 * size, 0.045 * size, 0.4 * size, 12), trunk, x, 0.2 * size, z);
    put(new CapsuleGeometry(0.21 * size, 0.24 * size, 8, 24), leaf, x, 0.68 * size, z);
  };
  tree(-1.48, 0.34, 1);
  tree(-1.3, -0.62, 1.35);
  tree(1.5, 0.52, 0.85);
  for (const [x, z] of [[-0.72, 0.92], [0.5, 0.78], [0.78, 0.8], [1.05, 0.76]]) put(new SphereGeometry(0.12, 24, 16), leaf, x, 0.08, z);
  house.rotation.y = -0.42;
  scene.add(house);

  const ground = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ color: "#1d3f77", opacity: 0.1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.125;
  ground.receiveShadow = true;
  scene.add(ground);

  const line = new MeshBasicMaterial({ color: "#b4c9e8" });
  const dot = new MeshBasicMaterial({ color: BLUE });
  const tick = picture("", true);
  const start = new Vector3(-0.1, 1.75, 0);
  const sites = CARDS.map(([x, y, z, turn], i) => {
    const card = new Group();
    card.position.set(x, y, z);
    card.rotation.y = turn;
    const face = new Mesh(new PlaneGeometry(CARD.width, CARD.height), new MeshBasicMaterial({ map: picture(SKIES[i], false), transparent: true, side: DoubleSide }));
    const mark = new Mesh(new PlaneGeometry(CARD.width, CARD.height), new MeshBasicMaterial({ map: tick, transparent: true, depthWrite: false }));
    mark.position.z = 0.01;
    mark.renderOrder = 2;
    card.add(face, mark);
    scene.add(card);
    const end = new Vector3(x - Math.sign(x) * (y > 2.8 ? 0.1 : CARD.width * 0.5), y - (y > 2 ? CARD.height * 0.5 : 0), z - 0.02);
    const middle = start.clone().lerp(end, 0.5).add(new Vector3(0, y > 2 ? 0 : 0.35, 0));
    const path = new CatmullRomCurve3([start, middle, end]);
    scene.add(new Mesh(new TubeGeometry(path, 40, 0.009, 6), line));
    const bead = new Mesh(new SphereGeometry(0.05, 20, 14), dot);
    scene.add(bead);
    return { card, mark, bead, path, y };
  });

  const look = { x: 0, y: 0, toX: 0, toY: 0 };
  const point = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    look.toX = e.clientX / innerWidth - 0.5;
    look.toY = e.clientY / innerHeight - 0.5;
  };
  let frame = 0, last = 0, time = 0, seen = true;
  function draw() {
    const now = time % (ROUND + HOLD);
    sites.forEach(({ card, mark, bead, path, y }, i) => {
      const from = (i * ROUND) / sites.length;
      const way = still ? 1 : smooth((now - from) / 1.5);
      const gone = still ? 0 : smooth((now - ROUND - HOLD + 0.8) / 0.8);
      const done = still ? 1 : smooth((now - from - 1.4) / 0.4) * (1 - gone);
      path.getPoint(way, bead.position);
      bead.visible = way > 0.01 && way < 0.99;
      mark.material.opacity = done;
      card.position.y = y + (still ? 0 : Math.sin(time * 0.7 + i * 1.3) * 0.025);
    });
    scene.rotation.y = look.x * 0.22;
    scene.rotation.x = look.y * 0.05;
    renderer.render(scene, camera);
  }
  function loop(at: number) {
    frame = requestAnimationFrame(loop);
    const passed = Math.min(0.05, (at - last) / 1000);
    last = at;
    if (!seen) return;
    time += passed;
    look.x += (look.toX - look.x) * Math.min(1, passed * 3);
    look.y += (look.toY - look.y) * Math.min(1, passed * 3);
    draw();
  }
  const sizes = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Everything stays in view, whichever way the space is narrow.
    camera.fov = 2 * Math.atan(Math.max(2.28, 3.22 / camera.aspect) / 12.4) * (180 / Math.PI);
    camera.updateProjectionMatrix();
    draw();
  });
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
  sight.observe(canvas);
  if (!still) {
    addEventListener("pointermove", point);
    frame = requestAnimationFrame(loop);
  }

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    sight.disconnect();
    removeEventListener("pointermove", point);
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.map?.dispose();
      object.material.dispose();
    });
    renderer.dispose();
  };
}
