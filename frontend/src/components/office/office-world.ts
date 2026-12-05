import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

import type { AgentState } from "@/lib/office/office-state";

/**
 * The office as a three.js scene: a long, shallow floor seen from the front,
 * agents at desks while they have work and in the lounge while they do not.
 *
 * Imperative and framework-free, so the React page loads it (and three.js with
 * it) only when the office is opened. The page hands it the desks it read and
 * the copy it translated; this module draws and animates, and reports clicks.
 */

export interface WorldDesk {
  id: string;
  name: string;
  state: AgentState;
  /** The state in words, already translated. Empty hides it. */
  label: string;
}

export interface WorldCopy {
  rooms: { kitchen: string; meeting: string; lounge: string; desks: string };
  sandbox: string;
  sandboxBusy: string;
  sandboxIdle: string;
}

export type Focus = "home" | "desks" | "lead" | "sandbox";

export interface OfficeWorld {
  setDesks(desks: WorldDesk[]): void;
  setMode(day: boolean, now?: boolean): void;
  focus(where: Focus): void;
  zoomBy(factor: number): void;
  setLabelsVisible(visible: boolean): void;
  select(id: string | null): void;
  dispose(): void;
}

type V3 = [number, number, number];

const STATE_LIGHT: Record<AgentState, V3> = {
  working: [0.4, 0.75, 1.7],
  done: [0.35, 1.5, 0.7],
  waiting: [1.8, 1.2, 0.3],
  stuck: [2, 0.55, 0.15],
  failed: [1.9, 0.25, 0.3],
  idle: [0.05, 0.06, 0.08],
};
const STATE_COLOR: Record<AgentState, string> = {
  working: "var(--office-blue)",
  done: "var(--office-green)",
  waiting: "var(--office-amber)",
  stuck: "var(--office-orange)",
  failed: "var(--office-red)",
  idle: "var(--office-idle)",
};
const SHIRTS = [0xe9a23b, 0x7a6cf0, 0x3f8cff, 0xff7a59, 0x3fbf8f, 0xe2577f, 0x9aa3b5, 0x5ec8d8];
const HAIR = [0x2b1d14, 0x16120f, 0x3a2618, 0x1c1410, 0x5a3b22, 0x241a14, 0x111111];

/** Desk seats, most urgent first: the glass room, then two rows facing the back wall. */
const SEATS: { x: number; z: number; ry: number }[] = [
  { x: -4, z: -5.4, ry: 0 },
  ...[-0.6, 2.6].flatMap((z) =>
    [8, 11.4, 14.8, 18.2].map((x) => ({ x, z: z + 0.75, ry: Math.PI })),
  ),
];
const DESKS: [number, number][] = [-0.6, 2.6].flatMap((z) =>
  [8, 11.4, 14.8, 18.2].map((x) => [x, z] as [number, number]),
);
const LOUNGE: { x: number; z: number; ry: number; seated: boolean }[] = [
  { x: -5.6, z: 2.9, ry: 0, seated: true },
  { x: -4, z: 2.9, ry: 0, seated: true },
  { x: -2.4, z: 2.9, ry: 0, seated: true },
  { x: -7.3, z: 4.3, ry: Math.PI / 2, seated: true },
  { x: -0.7, z: 4.3, ry: -Math.PI / 2, seated: true },
  { x: -4, z: 5.4, ry: Math.PI, seated: false },
];

const FOCUS: Record<Exclude<Focus, "home">, { target: V3; zoom: number }> = {
  desks: { target: [12.6, 1, 1], zoom: 2.4 },
  lead: { target: [-4, 1, -4.2], zoom: 2.8 },
  sandbox: { target: [1.8, 1, -4.8], zoom: 3.2 },
};

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

interface Person {
  g: THREE.Group;
  hip: THREE.Group;
  legs: THREE.Group[];
  arms: THREE.Group[];
  head: THREE.Group;
  pill: HTMLButtonElement;
  at: THREE.Vector3;
  ry: number;
  html: string;
}

export function createOfficeWorld(
  host: HTMLElement,
  labels: HTMLElement,
  options: {
    copy: WorldCopy;
    onSelect: (id: string) => void;
    onZoom: (percent: number) => void;
    reducedMotion: boolean;
  },
): OfficeWorld {
  // The scene was tuned with unmanaged colours; keeping them avoids re-tuning every material.
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x121118, 70, 120);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  const HOME = { pos: new THREE.Vector3(0, 26, 33), target: new THREE.Vector3(0, 1.5, 0) };
  cam.position.copy(HOME.pos);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.target.copy(HOME.target);
  ctl.enableDamping = true;
  ctl.minPolarAngle = 0.45;
  ctl.maxPolarAngle = 1.0;
  ctl.minAzimuthAngle = -0.75;
  ctl.maxAzimuthAngle = 0.75;
  ctl.minZoom = 0.55;
  ctl.maxZoom = 4;
  ctl.screenSpacePanning = true;
  cam.lookAt(HOME.target);

  // Light intensities are the legacy model's, scaled by pi for the physical one.
  const PI = Math.PI;
  const hemi = new THREE.HemisphereLight(0x8a90d0, 0x3a2a36, 0.8 * PI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0x9db0ff, 0.35 * PI);
  sun.position.set(-20, 40, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -30,
    right: 30,
    top: 30,
    bottom: -30,
    near: 1,
    far: 100,
  });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const warms: THREE.PointLight[] = [];
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffb46a, i * PI, d, 2);
    l.position.set(x, y, z);
    l.userData.i = i * PI;
    scene.add(l);
    warms.push(l);
  };
  warm(-15, 3.6, -2.5, 1.6, 12);
  warm(-14.5, 3.2, 3, 1.2, 10);
  warm(-4, 3.4, -4.5, 1.2, 8);
  warm(-4, 3.2, 3.5, 1.5, 10);
  warm(7.75, 3.4, -4.5, 1.1, 8);
  warm(11.4, 4, 1.2, 1.3, 14);
  warm(18, 3.4, 1, 1, 8);
  warm(1.8, 3, -4.8, 0.5, 5);

  const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const glow = (r: number, g: number, b: number) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const G = new THREE.BoxGeometry(1, 1, 1);
  const box = (
    w: number,
    h: number,
    d: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = scene,
    cast = true,
  ) => {
    const o = new THREE.Mesh(G, m);
    o.scale.set(w, h, d);
    o.position.set(x, y + h / 2, z);
    o.castShadow = cast;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const cyl = (
    rt: number,
    rb: number,
    h: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = scene,
    seg = 16,
  ) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    o.position.set(x, y + h / 2, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const canvasTex = (
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  ) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Ground, street and the city behind.
  const groundM = mat(0x22212b);
  const plinthSide = mat(0x15141b);
  box(50, 1.6, 26, plinthSide, 0, -1.7, 0.5, scene, false);
  box(50, 0.1, 26, groundM, 0, -0.2, 0.5, scene, false);
  const walk = mat(0x34323d);
  const asph = mat(0x23222b);
  const stripe = new THREE.MeshBasicMaterial({ color: 0xcfcbd8 });
  box(50, 0.2, 2.2, walk, 0, -0.12, 7.9, scene, false);
  box(50, 0.06, 3.6, asph, 0, -0.1, 10.8, scene, false);
  for (let x = -24; x < 24; x += 2.4) box(1.2, 0.02, 0.12, stripe, x, -0.03, 10.8, scene, false);
  for (let i = -3; i <= 3; i++) box(0.5, 0.02, 3.2, stripe, i * 0.9, -0.02, 10.8, scene, false);
  const nightWin = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = "#24222e";
    g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 22)
      for (let x = 8; x < w - 8; x += 20) {
        const on = rnd() < 0.42;
        g.fillStyle = on ? (rnd() < 0.7 ? "#ffcf86" : "#9fd8ff") : "#33303f";
        g.fillRect(x, y, 12, 14);
      }
  });
  const dayWin = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = "#d7d4cf";
    g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 22)
      for (let x = 8; x < w - 8; x += 20) {
        g.fillStyle = rnd() < 0.25 ? "#a9c6de" : "#7f9fbd";
        g.fillRect(x, y, 12, 14);
        g.fillStyle = "rgba(255,255,255,.35)";
        g.fillRect(x, y, 4, 14);
      }
  });
  const bmat = new THREE.MeshBasicMaterial({ map: nightWin });
  const roof = mat(0x2c2a36);
  for (const [x, z, w, d, h] of [
    [-20, -10, 6, 4, 10],
    [-12.5, -10.5, 6, 3.5, 7],
    [-5, -10, 5, 4, 12],
    [2.5, -10.5, 6, 3.5, 8],
    [10, -10, 6, 4, 11],
    [17.5, -10.5, 6, 3.5, 7.5],
    [23, -9.5, 3, 4, 9],
  ] as const) {
    const b = new THREE.Mesh(G, [bmat, bmat, roof, roof, bmat, bmat]);
    b.scale.set(w, h, d);
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    scene.add(b);
    box(w * 0.5, 0.5, d * 0.5, mat(0x3a3846), x, h, z);
  }
  const lampHead = glow(2.2, 1.9, 1.4);
  const poolMat = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, "rgba(255,200,130,.55)");
      r.addColorStop(1, "rgba(255,200,130,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = (x: number, z: number, s: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), poolMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.1, z);
    scene.add(p);
  };
  const pole = mat(0x3a3846);
  for (const x of [-20, -10, 10, 20]) {
    cyl(0.08, 0.1, 3.6, pole, x, 0, 12.6);
    box(0.3, 0.18, 0.5, lampHead, x, 3.6, 12.4);
    pool(x, 11.4, 7);
  }
  const lights: THREE.MeshBasicMaterial[][] = [];
  for (const x of [-3.2, 3.2]) {
    cyl(0.07, 0.07, 2.6, pole, x, 0, 12.7);
    box(0.35, 1, 0.35, mat(0x1d1c24), x, 2.6, 12.7);
    lights.push(
      [0, 1, 2].map((i) => {
        const m = new THREE.MeshBasicMaterial({ color: 0x222222 });
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m);
        s.position.set(x, 3.4 - i * 0.3, 12.5);
        scene.add(s);
        return m;
      }),
    );
  }
  const leaves = mat(0x2f5a3c);
  const trunk = mat(0x4a3526);
  const tree = (x: number, z: number, s: number) => {
    cyl(0.15 * s, 0.2 * s, 1 * s, trunk, x, 0, z);
    const t = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 * s, 1), leaves);
    t.position.set(x, 2 * s, z);
    t.castShadow = true;
    scene.add(t);
  };
  for (const [x, z, s] of [
    [-23, -3, 1.1],
    [-23, 4, 0.9],
    [23, -2, 1],
    [23, 5, 1.1],
    [-15, 12.4, 0.7],
    [15, 12.4, 0.7],
    [-24, -8, 1],
    [24, -7.5, 0.9],
  ] as const)
    tree(x, z, s);
  const car = new THREE.Group();
  box(3.2, 0.7, 1.5, mat(0x8a2c2c, { roughness: 0.5 }), 0, 0.35, 0, car);
  box(1.8, 0.6, 1.3, mat(0x5a1f22), -0.2, 1.05, 0, car);
  for (const [x, z] of [
    [1, 0.75],
    [-1, 0.75],
    [1, -0.75],
    [-1, -0.75],
  ] as const) {
    const w = cyl(0.32, 0.32, 0.25, mat(0x111111), x, 0, z, car);
    w.rotation.x = Math.PI / 2;
    w.position.y = 0.32;
  }
  box(0.08, 0.2, 0.3, glow(3, 2.6, 1.8), 1.62, 0.6, 0.45, car, false);
  box(0.08, 0.2, 0.3, glow(3, 2.6, 1.8), 1.62, 0.6, -0.45, car, false);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), poolMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(4.6, -0.25, 0);
  car.add(beam);
  scene.add(car);

  // The shell: one long back wall of windows, glass at both ends, a planter along the open front.
  const X0 = -20.5;
  const X1 = 20.5;
  const Z0 = -6.5;
  const Z1 = 6.5;
  box(X1 - X0, 0.38, Z1 - Z0, mat(0x8a6649), 0, -0.08, 0, scene, false);
  box(X1 - X0 + 0.3, 0.12, 0.3, mat(0x5c4331), 0, -0.1, Z1 + 0.1, scene, false);
  const frame = mat(0x23222b);
  box(X1 - X0, 3.5, 0.3, mat(0xcfc8d6), 0, 0.3, Z0 - 0.15);
  box(X1 - X0, 0.12, 0.36, mat(0x8d86a0), 0, 3.8, Z0 - 0.15);
  const winM = glow(0.12, 0.16, 0.4);
  for (let x = -18.6; x < 19; x += 3.1) {
    box(2.6, 1.5, 0.04, winM, x, 1.75, Z0 + 0.02, scene, false);
    box(2.7, 0.08, 0.08, frame, x, 1.7, Z0 + 0.04, scene, false);
    box(2.7, 0.08, 0.08, frame, x, 3.25, Z0 + 0.04, scene, false);
    box(0.06, 1.5, 0.06, frame, x, 1.75, Z0 + 0.04, scene, false);
  }
  const strM = glow(2.4, 2.1, 1.5);
  const bulbs: V3[] = [];
  for (let x = X0; x <= X1; x += 0.55)
    bulbs.push([x, 3.62 - 0.14 * Math.abs(Math.sin(((x - X0) / 2.2) * Math.PI)), Z0 + 0.15]);
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), strM, bulbs.length);
  const mtx = new THREE.Matrix4();
  bulbs.forEach(([x, y, z], i) => {
    mtx.makeTranslation(x, y, z);
    inst.setMatrixAt(i, mtx);
  });
  scene.add(inst);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fc3ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.1,
    depthWrite: false,
  });
  const glassWall = (x: number, z: number, len: number, alongX: boolean, h = 2.4) => {
    const g = box(alongX ? len : 0.06, h, alongX ? 0.06 : len, glass, x, 0.3, z);
    g.castShadow = false;
    box(alongX ? len : 0.08, 0.08, alongX ? 0.08 : len, frame, x, 0.3 + h, z);
    const step = len / Math.round(len / 1.4);
    for (let i = 0; i <= len + 0.01; i += step)
      box(0.07, h, 0.07, frame, alongX ? x - len / 2 + i : x, 0.3, alongX ? z : z - len / 2 + i);
  };
  glassWall(X0, 0, Z1 - Z0, false, 3.5);
  glassWall(X1, 0, Z1 - Z0, false, 3.5);
  const deskTop = mat(0xe4dfe8);
  const dark = mat(0x2b2a33);
  const wood = mat(0x6b4630);
  const chairM = mat(0x23222b);
  const plant = (x: number, z: number, s = 1) => {
    cyl(0.25 * s, 0.2 * s, 0.45 * s, mat(0xb7aea2), x, 0.3, z);
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 * s, 1), leaves);
    p.position.set(x, 0.3 + 0.85 * s, z);
    p.castShadow = true;
    scene.add(p);
  };
  const shelfC = [0xc23b3b, 0x3b7bc2, 0xe0b13a, 0x3fa66b, 0x8b4fc2];
  const shelfM = shelfC.map((c) => mat(c));
  const books = (x: number, z: number, len: number, alongX: boolean, rows: number, h: number) => {
    box(alongX ? len : 0.45, h, alongX ? 0.45 : len, wood, x, 0.3, z);
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < Math.floor(len / 0.24); i++) {
        const o = -len / 2 + 0.15 + i * 0.24;
        box(
          alongX ? 0.18 : 0.3,
          0.34,
          alongX ? 0.3 : 0.18,
          shelfM[(i * 3 + r) % 5] ?? wood,
          alongX ? x + o : x + 0.08,
          0.45 + (r * (h - 0.3)) / rows,
          alongX ? z + 0.08 : z + o,
          scene,
          false,
        );
      }
  };
  for (const [a, b] of [
    [-20.2, -1.2],
    [1.2, 20.2],
  ] as const) {
    box(b - a, 0.55, 0.7, wood, (a + b) / 2, 0.3, 6.05);
    for (let x = a + 0.7; x < b; x += 1.6) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), leaves);
      p.position.set(x, 1.15, 6.05);
      p.castShadow = true;
      scene.add(p);
    }
  }

  // Kitchen and dining, left.
  const tileTex = canvasTex(64, 64, (g) => {
    g.fillStyle = "#d9d2c4";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#a99f8f";
    g.fillRect(0, 0, 32, 32);
    g.fillRect(32, 32, 32, 32);
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(8, 4);
  const tile = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 5.4),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.7 }),
  );
  tile.rotation.x = -Math.PI / 2;
  tile.position.set(-14.6, 0.32, -3.8);
  tile.receiveShadow = true;
  scene.add(tile);
  box(1.3, 2.4, 0.9, mat(0x9aa0aa), -19.4, 0.3, -5.9);
  box(0.06, 0.7, 0.06, dark, -18.85, 1.4, -5.42);
  box(7.4, 0.9, 0.9, mat(0x3e4766), -14.6, 0.3, -6);
  box(7.6, 0.08, 1, deskTop, -14.6, 1.2, -6);
  for (let i = 0; i < 3; i++) {
    box(2.2, 0.06, 0.4, wood, -16.4 + i * 2.4, 2.4, -6.3);
    box(2.2, 0.06, 0.4, wood, -16.4 + i * 2.4, 3, -6.3);
  }
  for (let i = 0; i < 9; i++)
    box(0.3, 0.3, 0.25, shelfM[i % 5] ?? wood, -17.2 + i * 0.8, 2.46, -6.3, scene, false);
  box(0.5, 0.5, 0.4, dark, -12.4, 1.28, -6.1);
  box(0.3, 0.08, 0.3, glow(1.8, 0.4, 0.2), -12.4, 1.78, -6, scene, false);
  box(0.7, 0.4, 0.5, dark, -11.4, 1.28, -6.1);
  box(6, 0.95, 1, mat(0x3e4766), -14.6, 0.3, -2.6);
  box(6.2, 0.08, 1.2, deskTop, -14.6, 1.25, -2.6);
  const stools = [0xff9fb2, 0x8fd3ff, 0xffd45c].map((c) => mat(c));
  for (let i = 0; i < 5; i++) {
    cyl(0.22, 0.22, 0.08, stools[i % 3] ?? wood, -17 + i * 1.2, 0.85, -1.5);
    cyl(0.04, 0.04, 0.55, dark, -17 + i * 1.2, 0.3, -1.5);
  }
  for (const [x, z] of [
    [-17, 2],
    [-12.6, 3.4],
  ] as const) {
    box(2.8, 0.08, 1.4, wood, x, 1, z);
    box(2.4, 0.7, 0.1, dark, x, 0.3, z);
    for (const dx of [-0.8, 0.8])
      for (const dz of [-1, 1]) {
        const seat = mat(dz < 0 ? 0x8fd3ff : 0xff9fb2);
        box(0.5, 0.08, 0.5, seat, x + dx, 0.72, z + dz);
        box(0.5, 0.55, 0.08, seat, x + dx, 0.8, z + dz * 1.25);
      }
    for (let i = 0; i < 3; i++) cyl(0.18, 0.18, 0.04, deskTop, x - 0.8 + i * 0.8, 1.08, z);
  }
  plant(-19.6, -1.8, 1.1);
  plant(-19.6, 4.6, 1.2);
  plant(-9.8, -5.8, 1);
  const floorLamp = cyl(0.32, 0.4, 0.4, glow(2, 1.6, 1), -19.4, 2.2, 1.5);
  floorLamp.castShadow = false;
  cyl(0.06, 0.08, 1.9, pole, -19.4, 0.3, 1.5);

  // Bookshelf divider between the kitchen and the middle.
  books(-9, -4.6, 3.4, false, 3, 1.8);
  books(-9, 2.6, 3.2, false, 3, 1.8);
  box(0.4, 2.2, 0.4, wood, -9, 0.3, -0.4);
  box(0.3, 0.4, 0.3, glow(2, 1.5, 0.9), -9, 2.5, -0.4, scene, false);

  // The glass room, back middle: the most urgent agent's seat.
  box(6, 0.02, 4, mat(0x3a3d52), -4, 0.3, -4.5, scene, false);
  glassWall(-4, -2.5, 6, true);
  glassWall(-7, -4.5, 4, false);
  glassWall(-1, -4.5, 4, false);
  box(2.4, 0.08, 1.1, wood, -4, 1.05, -4.6);
  box(2.2, 0.75, 0.9, wood, -4, 0.3, -4.6);
  const leadScreen = glow(0.05, 0.06, 0.08);
  box(0.9, 0.55, 0.06, dark, -4.4, 1.13, -4.35);
  box(0.82, 0.47, 0.02, leadScreen, -4.4, 1.17, -4.39, scene, false);
  cyl(0.04, 0.06, 0.4, dark, -3.1, 1.13, -4.4);
  cyl(0.12, 0.18, 0.18, leadScreen, -3.1, 1.5, -4.4);
  books(-5.2, -6.05, 2.6, true, 4, 2.2);
  cyl(0.06, 0.08, 1.6, pole, -1.6, 0.3, -6);
  const shade = cyl(0.3, 0.4, 0.4, glow(2, 1.6, 1), -1.6, 1.9, -6);
  shade.castShadow = false;
  plant(-6.4, -3.1, 0.8);
  box(0.6, 0.08, 0.6, chairM, -4, 0.72, -5.4);
  box(0.6, 0.75, 0.08, chairM, -4, 0.8, -5.7);

  // Sandbox room beside it: racks behind glass.
  box(3.6, 0.02, 3.3, mat(0x2a2c38), 1.8, 0.3, -4.85, scene, false);
  glassWall(1.8, -3.2, 3.6, true);
  glassWall(0, -4.85, 3.3, false);
  glassWall(3.6, -4.85, 3.3, false);
  const ledM = [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: 0x222222 }));
  [0.75, 1.8, 2.85].forEach((x, i) => {
    box(0.95, 2.4, 0.9, mat(0x1b1a22), x, 0.3, -5.9);
    for (let r = 0; r < 9; r++)
      box(0.7, 0.04, 0.02, ledM[(r + i) % 4] ?? dark, x, 0.55 + r * 0.24, -5.44, scene, false);
  });

  // Lounge, front middle.
  cyl(3, 3, 0.02, mat(0x6e3530), -4, 0.3, 3.9, scene, 48);
  const sofaM = mat(0x3e4766);
  const arm2 = mat(0x2f6b5e);
  box(5, 0.5, 1, sofaM, -4, 0.3, 2.5);
  box(5, 0.7, 0.3, sofaM, -4, 0.8, 2.05);
  box(0.3, 0.75, 1, sofaM, -6.65, 0.3, 2.5);
  box(0.3, 0.75, 1, sofaM, -1.35, 0.3, 2.5);
  cyl(0.7, 0.7, 0.35, wood, -4, 0.3, 4.1);
  box(0.3, 0.08, 0.2, mat(0xe9a23b), -4.2, 0.65, 4);
  box(1, 0.45, 1, arm2, -7.4, 0.3, 4.3);
  box(0.3, 0.65, 1, arm2, -7.8, 0.75, 4.3);
  box(1, 0.45, 1, arm2, -0.6, 0.3, 4.3);
  box(0.3, 0.65, 1, arm2, -0.2, 0.75, 4.3);
  for (const [x, z, c] of [
    [-4.9, 5.6, 0xe0b13a],
    [-3, 5.6, 0x8b4fc2],
  ] as const) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), mat(c));
    b.scale.set(1, 0.55, 1);
    b.position.set(x, 0.55, z);
    b.castShadow = true;
    scene.add(b);
  }
  plant(-7.6, 1.4, 0.9);
  plant(0.6, 1.6, 0.9);

  // Meeting room, back right, and the board beside it.
  box(6.5, 0.02, 4, mat(0x4a3a3a), 7.75, 0.3, -4.5, scene, false);
  glassWall(7.75, -2.5, 6.5, true);
  glassWall(4.5, -4.5, 4, false);
  glassWall(11, -4.5, 4, false);
  box(4, 0.08, 1.4, deskTop, 7.75, 1.0, -4.5);
  box(3.4, 0.7, 0.9, dark, 7.75, 0.3, -4.5);
  for (const x of [6.4, 7.75, 9.1])
    for (const z of [-5.5, -3.5]) box(0.5, 0.5, 0.5, chairM, x, 0.3, z);
  box(3, 1.5, 0.08, glow(0.6, 0.75, 1.3), 7.75, 1.3, -6.3, scene, false);
  for (let i = 0; i < 4; i++)
    box(
      0.35,
      0.9 * (0.4 + i * 0.18),
      0.02,
      glow(0.25, 0.45, 1.2),
      6.75 + i * 0.65,
      1.55,
      -6.24,
      scene,
      false,
    );
  box(3.4, 1.9, 0.1, deskTop, 14, 0.9, -6.25);
  const notes = [0xffd45c, 0x8fd3ff, 0xff9fb2, 0xa6e3a1].map((c) => mat(c));
  for (let i = 0; i < 8; i++)
    box(
      0.55,
      0.45,
      0.02,
      notes[i % 4] ?? wood,
      12.9 + (i % 4) * 0.75,
      2.15 - Math.floor(i / 4) * 0.7,
      -6.18,
      scene,
      false,
    );
  plant(16.4, -5.8, 1);
  box(0.6, 1.3, 0.6, mat(0x9ab7d8), 18.4, 0.3, -5.9);
  cyl(0.25, 0.25, 0.5, glow(0.5, 0.8, 1.3), 18.4, 1.6, -5.9);
  plant(19.6, -5.6, 1.1);

  // Desks: two rows facing the back wall, so every screen faces the viewer.
  box(13.4, 0.02, 7.2, mat(0x3a3d52), 12.6, 0.3, 1.2, scene, false);
  const screens: THREE.MeshBasicMaterial[] = [leadScreen];
  for (const [x, z] of DESKS) {
    box(1.8, 0.07, 0.9, deskTop, x, 1, z);
    box(0.07, 0.7, 0.8, dark, x - 0.8, 0.3, z);
    box(0.07, 0.7, 0.8, dark, x + 0.8, 0.3, z);
    box(1.7, 0.4, 0.04, dark, x, 0.55, z - 0.4);
    const mon = new THREE.Group();
    mon.position.set(x, 1.07, z - 0.15);
    box(0.06, 0.3, 0.06, dark, 0, 0, 0, mon);
    box(0.9, 0.5, 0.05, dark, 0, 0.3, 0, mon);
    const sc = glow(0.05, 0.06, 0.08);
    box(0.82, 0.42, 0.02, sc, 0, 0.34, 0.03, mon, false);
    box(0.6, 0.03, 0.2, dark, 0, 0, 0.35, mon, false);
    scene.add(mon);
    screens.push(sc);
    box(0.55, 0.08, 0.55, chairM, x, 0.72, z + 0.75);
    box(0.55, 0.6, 0.08, chairM, x, 0.8, z + 1.02);
    cyl(0.05, 0.05, 0.42, dark, x, 0.3, z + 0.75);
    plant(x + 0.7, z - 0.25, 0.35);
  }

  // Labels drawn over the canvas: rooms, the sandbox and one pill per agent.
  const pill = (className: string) => {
    const d = document.createElement("div");
    d.className = className;
    labels.append(d);
    return d;
  };
  const rooms = (
    [
      [options.copy.rooms.kitchen, -14.6, 3.6, -6.3],
      [options.copy.rooms.meeting, 7.75, 3.2, -4.5],
      [options.copy.rooms.lounge, -4, 0.2, 6.6],
      [options.copy.rooms.desks, 12.6, 0.2, 5.4],
    ] as const
  ).map(([name, x, y, z]) => {
    const d = pill("office-pill office-room");
    d.textContent = name;
    return { d, v: new THREE.Vector3(x, y, z) };
  });
  const sandbox = pill("office-pill office-static");

  const skin = mat(0xe0b08e);
  const pants = mat(0x2d2c3a);
  const people = new Map<string, Person>();
  const makePerson = (id: string, name: string): Person => {
    const g = new THREE.Group();
    const hip = new THREE.Group();
    g.add(hip);
    hip.position.y = 0.85;
    const shirt = mat(SHIRTS[hash(id) % SHIRTS.length] ?? 0xe9a23b, { roughness: 0.7 });
    const hair = mat(HAIR[hash(name) % HAIR.length] ?? 0x111111);
    const legs = [-0.12, 0.12].map((x) => {
      const p = new THREE.Group();
      p.position.set(x, 0, 0);
      box(0.2, 0.8, 0.24, pants, 0, -0.8, 0, p);
      hip.add(p);
      return p;
    });
    box(0.56, 0.66, 0.32, shirt, 0, 0, 0, hip);
    const arms = [-0.36, 0.36].map((x) => {
      const p = new THREE.Group();
      p.position.set(x, 0.6, 0);
      box(0.16, 0.6, 0.2, shirt, 0, -0.6, 0, p);
      box(0.14, 0.14, 0.16, skin, 0, -0.72, 0, p);
      hip.add(p);
      return p;
    });
    const head = new THREE.Group();
    head.position.y = 0.68;
    hip.add(head);
    box(0.38, 0.38, 0.36, skin, 0, 0, 0, head);
    box(0.42, 0.14, 0.4, hair, 0, 0.32, -0.01, head);
    box(0.42, 0.22, 0.12, hair, 0, 0.14, -0.17, head);
    box(0.05, 0.06, 0.02, dark, -0.08, 0.2, 0.19, head, false);
    box(0.05, 0.06, 0.02, dark, 0.08, 0.2, 0.19, head, false);
    g.traverse((o) => {
      o.userData.agent = id;
    });
    scene.add(g);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "office-pill";
    button.onclick = () => options.onSelect(id);
    labels.append(button);
    return {
      g,
      hip,
      legs,
      arms,
      head,
      pill: button,
      at: new THREE.Vector3(-4, 0.3, 7),
      ry: 0,
      html: "",
    };
  };

  interface Placed {
    desk: WorldDesk;
    to: { x: number; z: number; ry: number; seated: boolean };
    screen: THREE.MeshBasicMaterial | null;
  }
  let placed: Placed[] = [];
  let selected: string | null = null;

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let down: [number, number] | null = null;
  const onDown = (e: PointerEvent) => {
    down = [e.clientX, e.clientY];
  };
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam);
    const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData.agent);
    if (hit) options.onSelect(String(hit.object.userData.agent));
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);

  let aim: { target: THREE.Vector3; zoom: number; pos?: THREE.Vector3 } | null = null;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.86);
  composer.addPass(bloom);
  let halfWidth = 1;
  const size = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const need = w < 600 ? 26 : w < 900 ? 34 : 46;
    const hh = Math.max(need / aspect, 16);
    halfWidth = (hh * aspect) / 2;
    cam.left = -halfWidth;
    cam.right = halfWidth;
    cam.top = hh / 2;
    cam.bottom = -hh / 2;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  };
  const ro = new ResizeObserver(size);
  ro.observe(host);
  size();

  const v = new THREE.Vector3();
  const put = (el: HTMLElement, x: number, y: number, z: number) => {
    v.set(x, y, z).project(cam);
    const left = ((v.x + 1) / 2) * host.clientWidth;
    const top = ((1 - v.y) / 2) * host.clientHeight;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    return { el, left, top };
  };
  /**
   * Lifts a pill that would cover another one above it, so agents sitting
   * side by side in the lounge keep readable names. Pills nearer the bottom
   * of the screen keep their place; the ones behind them stack upwards.
   */
  const declutter = (pills: { el: HTMLElement; left: number; top: number }[]) => {
    const boxes = pills
      .map((b) => ({ ...b, w: b.el.offsetWidth, h: b.el.offsetHeight }))
      .sort((a, b) => b.top - a.top);
    const done: typeof boxes = [];
    for (const box of boxes) {
      let moved = true;
      while (moved) {
        moved = false;
        for (const o of done) {
          const apart =
            Math.abs(box.left - o.left) >= (box.w + o.w) / 2 + 2 ||
            box.top <= o.top - o.h - 2 ||
            box.top - box.h >= o.top + 2;
          if (!apart) {
            box.top = o.top - o.h - 3;
            moved = true;
          }
        }
      }
      box.el.style.top = `${box.top}px`;
      done.push(box);
    }
  };
  const C = (h: number) => new THREE.Color(h);
  const G3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const sky = new THREE.Color();
  // Night and day: every value that differs, as [target, night, day].
  const TINT: [THREE.Color | null, THREE.Color, THREE.Color][] = [
    [null, C(0x121118), C(0xbcd3e6)],
    [hemi.color, C(0x8a90d0), C(0xffffff)],
    [hemi.groundColor, C(0x3a2a36), C(0x7a6e5c)],
    [sun.color, C(0x9db0ff), C(0xfff0d8)],
    [groundM.color, C(0x22212b), C(0x6f8f5e)],
    [plinthSide.color, C(0x15141b), C(0x6b5a48)],
    [winM.color, G3(0.12, 0.16, 0.4), C(0xbfe0ff)],
    [walk.color, C(0x34323d), C(0xb9b4ab)],
    [asph.color, C(0x23222b), C(0x5c5b64)],
    [roof.color, C(0x2c2a36), C(0xa8a3af)],
    [pole.color, C(0x3a3846), C(0x6c6a78)],
    [leaves.color, C(0x2f5a3c), C(0x4f9a5c)],
    [lampHead.color, G3(2.2, 1.9, 1.4), G3(0.8, 0.8, 0.78)],
    [strM.color, G3(2.4, 2.1, 1.5), G3(0.95, 0.92, 0.85)],
    [(shade.material as THREE.MeshBasicMaterial).color, G3(2, 1.6, 1), G3(1, 0.95, 0.85)],
    [(floorLamp.material as THREE.MeshBasicMaterial).color, G3(2, 1.6, 1), G3(1, 0.95, 0.85)],
  ];
  const NIGHT_SUN = new THREE.Vector3(-20, 40, 10);
  const DAY_SUN = new THREE.Vector3(22, 42, 16);
  let dn = 0;
  let dnAim = 0;
  const paint = () => {
    for (const [target, night, day] of TINT) {
      const c = (target ?? sky).copy(night).lerp(day, dn);
      if (!target) {
        renderer.setClearColor(c);
        scene.fog?.color.copy(c);
      }
    }
    hemi.intensity = (0.8 - 0.25 * dn) * PI;
    sun.intensity = (0.35 + 0.5 * dn) * PI;
    sun.position.lerpVectors(NIGHT_SUN, DAY_SUN, dn);
    for (const l of warms) l.intensity = Number(l.userData.i) * (1 - dn);
    poolMat.opacity = 1 - dn;
    bmat.map = dn > 0.5 ? dayWin : nightWin;
    bloom.strength = 0.85 - 0.8 * dn;
    bloom.threshold = 0.86 + 0.13 * dn;
  };
  paint();

  let raf = 0;
  let last = performance.now();
  let clk = 0;
  let lastZoom = -1;
  const reduce = options.reducedMotion;
  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clk += dt;
    if (dn !== dnAim) {
      dn = dnAim > dn ? Math.min(dnAim, dn + dt * 1.2) : Math.max(dnAim, dn - dt * 1.2);
      paint();
    }
    let busy = false;
    const pills: ReturnType<typeof put>[] = [];
    for (const { desk, to, screen } of placed) {
      const p = people.get(desk.id);
      if (!p) continue;
      const target = new THREE.Vector3(to.x, 0.3, to.z);
      const gap = p.at.distanceTo(target);
      const walking = gap > 0.05 && !reduce;
      if (walking) {
        const step = Math.min(gap, dt * 3.2);
        const dir = target.clone().sub(p.at).normalize();
        p.at.addScaledVector(dir, step);
        p.ry = Math.atan2(dir.x, dir.z);
      } else {
        p.at.copy(target);
        p.ry = to.ry;
      }
      const seated = !walking && to.seated;
      p.g.position.copy(p.at);
      p.g.rotation.y = p.ry;
      const working = desk.state === "working" && seated && !reduce;
      busy ||= desk.state === "working";
      const sw = walking ? Math.sin(clk * 11) * 0.6 : 0;
      p.hip.position.y = seated ? 0.78 : 0.85 + (walking ? Math.abs(Math.sin(clk * 11)) * 0.04 : 0);
      p.legs.forEach((l, i) => {
        l.rotation.x = seated ? -Math.PI / 2 : i ? sw : -sw;
      });
      p.arms.forEach((l, i) => {
        l.rotation.x = seated
          ? working
            ? -1.1 + Math.sin(clk * 14 + i * 2) * 0.12
            : -0.5
          : i
            ? -sw
            : sw;
      });
      p.head.rotation.x = working ? Math.sin(clk * 2) * 0.05 : 0;
      const asking = desk.state === "waiting" || desk.state === "stuck";
      p.head.rotation.y = asking && !reduce ? Math.sin(clk * 1.5) * 0.35 : 0;
      if (screen) screen.color.setRGB(...STATE_LIGHT[desk.state]);
      const html = `<i style="background:${STATE_COLOR[desk.state]}"></i>${escapeHtml(desk.name)}${
        desk.label ? `<small>${escapeHtml(desk.label)}</small>` : ""
      }`;
      if (p.html !== html) {
        p.pill.innerHTML = html;
        p.html = html;
      }
      p.pill.classList.toggle("office-selected", desk.id === selected);
      pills.push(put(p.pill, p.at.x, seated ? 2.15 : 2.45, p.at.z));
    }
    declutter(pills);
    ledM.forEach((m, i) =>
      m.color.setRGB(
        ...((busy && Math.sin(clk * (5 + i * 2.3)) > 0
          ? [0.3, 1.6, 0.6]
          : [0.12, 0.25, 0.15]) as V3),
      ),
    );
    const sandboxHtml = `<i style="background:${busy ? STATE_COLOR.done : STATE_COLOR.idle}"></i>${escapeHtml(
      options.copy.sandbox,
    )}<small>${escapeHtml(busy ? options.copy.sandboxBusy : options.copy.sandboxIdle)}</small>`;
    if (sandbox.innerHTML !== sandboxHtml) sandbox.innerHTML = sandboxHtml;
    put(sandbox, 1.8, 3.3, -4.8);
    for (const r of rooms) put(r.d, r.v.x, r.v.y, r.v.z);
    if (!reduce) {
      const lap = (clk * 0.035) % 1;
      car.position.set(-27 + lap * 54, 0.1, 11.7);
      const phase = Math.floor(clk / 3) % 3;
      lights.forEach((set, j) =>
        set.forEach((m, i) =>
          m.color.setRGB(
            ...((i === (phase + j) % 3
              ? ([
                  [2, 0.3, 0.3],
                  [2, 1.5, 0.3],
                  [0.3, 2, 0.6],
                ][i] ?? [0.13, 0.13, 0.13])
              : [0.13, 0.13, 0.13]) as V3),
          ),
        ),
      );
    }
    if (aim) {
      ctl.target.lerp(aim.target, 0.12);
      cam.zoom += (aim.zoom - cam.zoom) * 0.12;
      if (aim.pos) cam.position.lerp(aim.pos, 0.12);
      cam.updateProjectionMatrix();
      if (Math.abs(aim.zoom - cam.zoom) < 0.01 && ctl.target.distanceTo(aim.target) < 0.02)
        aim = null;
    }
    labels.classList.toggle("office-far", cam.zoom < 1.6);
    const percent = Math.round(cam.zoom * 100);
    if (percent !== lastZoom) {
      lastZoom = percent;
      options.onZoom(percent);
    }
    ctl.update();
    composer.render();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    setDesks(desks) {
      const atDesk = desks.filter((d) => d.state !== "idle").slice(0, SEATS.length);
      const lounging = desks.filter((d) => d.state === "idle").slice(0, LOUNGE.length);
      const next: Placed[] = [
        ...atDesk.map((desk, i) => ({
          desk,
          to: { ...(SEATS[i] ?? SEATS[0]!), seated: true },
          screen: screens[i] ?? null,
        })),
        ...lounging.map((desk, i) => ({ desk, to: LOUNGE[i] ?? LOUNGE[0]!, screen: null })),
      ];
      const keep = new Set(next.map((p) => p.desk.id));
      for (const [id, p] of people) {
        if (keep.has(id)) continue;
        scene.remove(p.g);
        p.pill.remove();
        people.delete(id);
      }
      for (const { desk, to } of next) {
        if (people.has(desk.id)) continue;
        const p = makePerson(desk.id, desk.name);
        // A newcomer appears in place rather than walking in from the street.
        p.at.set(to.x, 0.3, to.z);
        people.set(desk.id, p);
      }
      for (const sc of screens) sc.color.setRGB(...STATE_LIGHT.idle);
      placed = next;
    },
    setMode(day, now = false) {
      dnAim = day ? 1 : 0;
      if (now || reduce) {
        dn = dnAim;
        paint();
      }
    },
    focus(where) {
      if (where === "home") {
        aim = { target: HOME.target.clone(), zoom: 1, pos: HOME.pos.clone() };
        return;
      }
      const f = FOCUS[where];
      const target = new THREE.Vector3(...f.target);
      aim = { target, zoom: f.zoom, pos: cam.position.clone().add(target.clone().sub(ctl.target)) };
    },
    zoomBy(factor) {
      aim = { target: ctl.target.clone(), zoom: Math.min(4, Math.max(0.55, cam.zoom * factor)) };
    },
    setLabelsVisible(visible) {
      labels.style.display = visible ? "" : "none";
    },
    select(id) {
      selected = id;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      ctl.dispose();
      composer.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            (m as THREE.MeshBasicMaterial).map?.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      labels.replaceChildren();
      THREE.ColorManagement.enabled = true;
    },
  };
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}
