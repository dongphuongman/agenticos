import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

import type { AgentState } from "@/lib/office/office-state";

/**
 * The office as a three.js scene: a building cut open at the front and the
 * left, seen from the street. The ground floor is the lobby, the first floor
 * the open-plan desks, and a mezzanine at the back holds the kitchen, the
 * lounge and the sandbox. Agents sit at desks while they have work and go up
 * to the mezzanine while they do not.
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

/** A screen's colour per state, in linear light: above 1 it blooms. */
const STATE_LIGHT: Record<AgentState, V3> = {
  working: [0.55, 0.9, 1.9],
  done: [0.45, 1.6, 0.8],
  waiting: [1.9, 1.3, 0.35],
  stuck: [2.1, 0.6, 0.2],
  failed: [2, 0.3, 0.35],
  idle: [0.09, 0.1, 0.12],
};
const STATE_COLOR: Record<AgentState, string> = {
  working: "var(--office-blue)",
  done: "var(--office-green)",
  waiting: "var(--office-amber)",
  stuck: "var(--office-orange)",
  failed: "var(--office-red)",
  idle: "var(--office-idle)",
};
const SHIRTS = [0x2f4a7a, 0x9fb8d6, 0xe8e6e1, 0x5b6470, 0x3d5a80, 0x7a3b3b, 0x26262b, 0xc8b49a];
const SKIN = [0xe6be9a, 0xd29c74, 0xb5835a, 0x8d5a3b, 0xf0cfb0];
const HAIR = [0x2b1d14, 0x16120f, 0x3a2618, 0x5a3b22, 0x111111, 0x7a5a3a];
/** The rate the idle animations are drawn at while nothing else moves. */
const AMBIENT_FPS = 30;

/** The first floor's surface, where the desks are. */
const F1 = 3.75;
/** The mezzanine's surface: kitchen, lounge and sandbox. */
const F2 = 7.7;

interface Spot {
  x: number;
  y: number;
  z: number;
  ry: number;
  seated: boolean;
}

/** Where a desk stands; its chair is in front of it, facing the back wall. */
const DESK_AT: [number, number][] = [-0.9, 3].flatMap((z) =>
  [2.4, 0.4, -4, -6, -10.4, -12.4].map((x) => [x, z] as [number, number]),
);
/** Desk seats, most urgent first: the lead's corner desk, then the open plan. */
const SEATS: Spot[] = [
  { x: 11.5, y: F1, z: -1.35, ry: Math.PI, seated: true },
  ...DESK_AT.map(([x, z]) => ({ x, y: F1, z: z + 0.78, ry: Math.PI, seated: true })),
];
/** Where an agent with nothing to do goes: the mezzanine's sofas, table and island. */
const LOUNGE: Spot[] = [
  { x: -4.2, y: F2, z: -7.95, ry: 0, seated: true },
  { x: -3, y: F2, z: -7.95, ry: 0, seated: true },
  { x: -1.8, y: F2, z: -7.95, ry: 0, seated: true },
  { x: -5.45, y: F2, z: -6.6, ry: Math.PI / 2, seated: true },
  { x: -5.45, y: F2, z: -5.4, ry: Math.PI / 2, seated: true },
  { x: -10.3, y: F2, z: -6.05, ry: 0, seated: true },
  { x: -8.7, y: F2, z: -6.05, ry: 0, seated: true },
  { x: -10.3, y: F2, z: -4.35, ry: Math.PI, seated: true },
  { x: -8.7, y: F2, z: -4.35, ry: Math.PI, seated: true },
  { x: -0.6, y: F2, z: -5.2, ry: -Math.PI / 2, seated: true },
  { x: -12.9, y: F2, z: -4.75, ry: Math.PI, seated: false },
  { x: 0.2, y: F2, z: -3.95, ry: 0.4, seated: false },
  { x: -13.9, y: F2, z: -4.75, ry: Math.PI, seated: false },
  { x: -7, y: F2, z: -3.95, ry: -0.3, seated: false },
];

const FOCUS: Record<Exclude<Focus, "home">, { target: V3; zoom: number }> = {
  desks: { target: [-4.5, F1 + 0.8, 1.4], zoom: 2 },
  lead: { target: [11.5, F1 + 1, -1.8], zoom: 2.8 },
  sandbox: { target: [3.25, F2 + 1.2, -7.2], zoom: 3 },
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
  /** What this person alone uses: the shared body geometries outlive them. */
  own: { dispose(): void }[];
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
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envMap = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = envMap;

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  const HOME = {
    pos: new THREE.Vector3(-27, 42, 44),
    target: new THREE.Vector3(1, 5.2, -1),
  };
  cam.position.copy(HOME.pos);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.target.copy(HOME.target);
  ctl.enableDamping = true;
  ctl.minPolarAngle = 0.55;
  ctl.maxPolarAngle = 1.2;
  ctl.minAzimuthAngle = -1.15;
  ctl.maxAzimuthAngle = 0.25;
  ctl.minZoom = 0.55;
  ctl.maxZoom = 4;
  ctl.screenSpacePanning = true;
  cam.lookAt(HOME.target);

  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x5a4a3c, 0.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a8, 1.6);
  sun.position.set(30, 48, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 1,
    far: 140,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const warms: THREE.PointLight[] = [];
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffb36b, i, d, 1.6);
    l.position.set(x, y, z);
    l.userData.i = i;
    scene.add(l);
    warms.push(l);
  };
  warm(-10.5, F2 + 2.8, -6, 14, 12);
  warm(-2.5, F2 + 2.8, -6.2, 12, 11);
  warm(-7, F1 + 2.9, 1.2, 14, 14);
  warm(3, F1 + 2.9, 1.2, 12, 13);
  warm(11.5, F1 + 2.9, -1.5, 9, 10);
  warm(10.7, F1 + 2.8, -6.9, 8, 9);
  warm(-6, 2.9, 1.5, 12, 14);
  warm(6, 2.9, 2, 12, 14);

  const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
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
  const part = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = scene,
  ) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const canvasTex = (
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    repeat?: [number, number],
  ) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
    }
    return t;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** A horizontal plane, its texture laid at `perUnit` repeats per metre. */
  const floor = (
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    make: (rx: number, rz: number) => THREE.Texture,
    perUnit: number,
    o: THREE.MeshStandardMaterialParameters = {},
  ) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: make(w * perUnit, d * perUnit), roughness: 0.7, ...o }),
    );
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    p.receiveShadow = true;
    scene.add(p);
    return p;
  };

  // Textures, drawn once.
  const oak = (rx: number, rz: number) =>
    canvasTex(
      256,
      256,
      (g, w, h) => {
        const tones = ["#c09468", "#c69b6f", "#b98d62", "#c3976b", "#bc9064"];
        const plank = h / 16;
        for (let r = 0; r < 16; r++) {
          let x = -rnd() * w;
          while (x < w) {
            const len = w * (0.35 + rnd() * 0.4);
            g.fillStyle = tones[Math.floor(rnd() * tones.length)] ?? "#b98a5e";
            g.fillRect(x, r * plank, len, plank);
            g.fillStyle = "rgba(70,42,20,.12)";
            for (let k = 0; k < 6; k++)
              g.fillRect(x, r * plank + rnd() * plank, len, 0.6 + rnd() * 0.8);
            g.fillStyle = "rgba(40,25,12,.55)";
            g.fillRect(x, r * plank, 1.2, plank);
            x += len;
          }
          g.fillStyle = "rgba(40,25,12,.45)";
          g.fillRect(0, r * plank, w, 1);
        }
      },
      [rx, rz],
    );
  const pavers = (rx: number, rz: number) =>
    canvasTex(
      256,
      256,
      (g, w, h) => {
        g.fillStyle = "#6e4a3a";
        g.fillRect(0, 0, w, h);
        const bw = 32;
        const bh = 16;
        for (let y = 0; y < h; y += bh)
          for (let x = (y / bh) % 2 ? -bw / 2 : 0; x < w; x += bw) {
            const t = 0.85 + rnd() * 0.3;
            g.fillStyle = `rgb(${Math.round(150 * t)},${Math.round(92 * t)},${Math.round(72 * t)})`;
            g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
          }
      },
      [rx, rz],
    );
  const stone = (rx: number, rz: number) =>
    canvasTex(
      128,
      128,
      (g, w, h) => {
        g.fillStyle = "#cfc8bc";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(90,80,70,.35)";
        for (let i = 0; i <= w; i += 64) {
          g.beginPath();
          g.moveTo(i, 0);
          g.lineTo(i, h);
          g.moveTo(0, i);
          g.lineTo(w, i);
          g.stroke();
        }
        for (let k = 0; k < 400; k++) {
          g.fillStyle = `rgba(255,255,255,${rnd() * 0.12})`;
          g.fillRect(rnd() * w, rnd() * h, 2, 2);
        }
      },
      [rx, rz],
    );
  const code = canvasTex(160, 96, (g, w, h) => {
    g.fillStyle = "#0b0f18";
    g.fillRect(0, 0, w, h);
    const ink = ["#7fb4ff", "#e6e6e6", "#c792ea", "#9be08b", "#ffcb6b"];
    for (let y = 6; y < h - 4; y += 6) {
      let x = 6 + Math.floor(rnd() * 3) * 8;
      const n = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < n && x < w - 10; k++) {
        const len = 10 + rnd() * 34;
        g.fillStyle = ink[Math.floor(rnd() * ink.length)] ?? "#e6e6e6";
        g.fillRect(x, y, Math.min(len, w - 6 - x), 2.4);
        x += len + 5;
      }
    }
  });
  const walnut = canvasTex(
    128,
    128,
    (g, w, h) => {
      for (let x = 0; x < w; x += 8) {
        const t = 0.85 + rnd() * 0.3;
        g.fillStyle = `rgb(${Math.round(96 * t)},${Math.round(64 * t)},${Math.round(44 * t)})`;
        g.fillRect(x, 0, 7, h);
        g.fillStyle = "rgba(20,12,6,.6)";
        g.fillRect(x + 7, 0, 1, h);
      }
    },
    [6, 2],
  );
  const towerTex = (lit: boolean) =>
    canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = lit ? "#1d2230" : "#8e99a6";
      g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 6; y += 14)
        for (let x = 6; x < w - 6; x += 12) {
          if (lit) {
            const on = rnd() < 0.45;
            g.fillStyle = on ? (rnd() < 0.75 ? "#ffd28f" : "#cfe6ff") : "#2a3142";
          } else g.fillStyle = rnd() < 0.3 ? "#c9dcef" : "#6f8aa6";
          g.fillRect(x, y, 8, 9);
        }
    });
  const nightWin = towerTex(true);
  const dayWin = towerTex(false);
  const skyTex = (stops: [number, string][]) =>
    canvasTex(4, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      for (const [at, c] of stops) gr.addColorStop(at, c);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  const nightSky = skyTex([
    [0, "#0d1426"],
    [0.55, "#2a2f4a"],
    [1, "#a8765a"],
  ]);
  const daySky = skyTex([
    [0, "#7fb1e3"],
    [0.6, "#bcd6ee"],
    [1, "#f1e6d6"],
  ]);
  scene.background = nightSky;

  // Shared materials.
  const dark = mat(0x1e1f24, { roughness: 0.5, metalness: 0.3 });
  const steel = mat(0xb8bcc2, { roughness: 0.3, metalness: 0.85 });
  const plaster = mat(0xd9d1c4);
  const concrete = mat(0xd7d1c7);
  const deskTop = mat(0xc29a6c, { roughness: 0.55 });
  const wood = mat(0x8a5c3a, { roughness: 0.6 });
  const leather = mat(0x8a5a3c, { roughness: 0.55 });
  const fabric = mat(0x6d6a66, { roughness: 0.95 });
  const chairM = mat(0x2a2b30, { roughness: 0.7 });
  const leaves = mat(0x3f7a45, { roughness: 0.9 });
  const leavesDark = mat(0x2f5f37, { roughness: 0.9 });
  const pot = mat(0xf1eee8, { roughness: 0.6 });
  const frame = mat(0x2a2b30, { roughness: 0.45, metalness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xcfe3f2,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    envMapIntensity: 1.5,
  });

  const plant = (x: number, y: number, z: number, s = 1) => {
    cyl(0.24 * s, 0.18 * s, 0.5 * s, pot, x, y, z);
    for (let i = 0; i < 4; i++) {
      const p = part(
        new THREE.IcosahedronGeometry((0.26 + rnd() * 0.12) * s, 1),
        i % 2 ? leaves : leavesDark,
        x + (rnd() - 0.5) * 0.35 * s,
        y + (0.75 + rnd() * 0.45) * s,
        z + (rnd() - 0.5) * 0.35 * s,
      );
      p.scale.y = 1.2;
    }
  };
  const glassPane = (
    x: number,
    y: number,
    z: number,
    len: number,
    h: number,
    alongX: boolean,
    step = 1.6,
  ) => {
    const g = box(alongX ? len : 0.05, h, alongX ? 0.05 : len, glass, x, y, z);
    g.castShadow = false;
    box(alongX ? len : 0.08, 0.08, alongX ? 0.08 : len, frame, x, y + h - 0.04, z, scene, false);
    box(alongX ? len : 0.08, 0.06, alongX ? 0.08 : len, frame, x, y, z, scene, false);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const o = -len / 2 + (i * len) / n;
      box(0.07, h, 0.07, frame, alongX ? x + o : x, y, alongX ? z : z + o, scene, false);
    }
  };
  const chair = (x: number, y: number, z: number, ry: number, m: THREE.Material = chairM) => {
    const c = new THREE.Group();
    c.position.set(x, y, z);
    c.rotation.y = ry;
    box(0.56, 0.09, 0.52, m, 0, 0.5, 0, c);
    const back = box(0.52, 0.62, 0.07, m, 0, 0.62, -0.27, c);
    back.rotation.x = -0.12;
    cyl(0.035, 0.035, 0.42, steel, 0, 0.08, 0, c);
    for (let k = 0; k < 5; k++) {
      const leg = box(0.05, 0.04, 0.3, dark, 0, 0.06, 0, c, false);
      leg.rotation.y = (k * Math.PI * 2) / 5;
      leg.position.set(Math.sin(leg.rotation.y) * 0.15, 0.08, Math.cos(leg.rotation.y) * 0.15);
    }
    scene.add(c);
    return c;
  };
  const screens: THREE.MeshBasicMaterial[] = [];
  const monitor = (x: number, y: number, z: number, wide = 0.95) => {
    box(0.06, 0.32, 0.06, dark, x, y, z - 0.05);
    box(0.32, 0.02, 0.2, dark, x, y, z - 0.05, scene, false);
    box(wide, 0.56, 0.05, dark, x, y + 0.3, z - 0.08);
    const sc = new THREE.MeshBasicMaterial({
      map: code,
      color: new THREE.Color(...STATE_LIGHT.idle),
    });
    box(wide - 0.07, 0.49, 0.01, sc, x, y + 0.335, z - 0.05, scene, false);
    return sc;
  };
  const desk = (x: number, y: number, z: number, w = 1.9) => {
    box(w, 0.06, 0.95, deskTop, x, y + 0.72, z);
    for (const dx of [-w / 2 + 0.06, w / 2 - 0.06]) box(0.05, 0.72, 0.85, dark, x + dx, y, z);
    box(0.4, 0.55, 0.6, dark, x + w / 2 - 0.3, y, z + 0.05);
    box(0.5, 0.02, 0.16, mat(0x2c2d33), x - 0.1, y + 0.78, z + 0.18, scene, false);
    return monitor(x - 0.1, y + 0.78, z - 0.12);
  };

  // The city behind and around.
  const towerGlow = new THREE.MeshBasicMaterial({ map: nightWin });
  const roofM = mat(0x5b5f69);
  for (const [x, z, w, d, h] of [
    [-42, -24, 10, 9, 30],
    [-30, -27, 9, 8, 42],
    [-19, -24, 8, 8, 26],
    [-8, -28, 10, 9, 46],
    [4, -25, 9, 8, 34],
    [15, -27, 9, 9, 40],
    [26, -23, 9, 8, 28],
    [38, -26, 10, 9, 36],
    [-34, -10, 7, 8, 18],
    [33, -8, 7, 8, 16],
    [-36, 6, 7, 8, 14],
  ] as const) {
    const b = new THREE.Mesh(G, [towerGlow, towerGlow, roofM, roofM, towerGlow, towerGlow]);
    b.scale.set(w, h, d);
    b.position.set(x, h / 2 - 0.2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    box(w * 0.4, 1.2, d * 0.4, roofM, x, h - 0.2, z);
  }

  // The street: brick pavement, a kerb, the road and its lamps.
  const lawn = mat(0x55704a, { roughness: 1 });
  box(110, 0.4, 80, lawn, 0, -0.6, -10, scene, false);
  floor(60, 6.4, 0, 0.01, 10.2, pavers, 0.5, { roughness: 0.9 });
  box(60, 0.25, 0.35, concrete, 0, -0.2, 13.55, scene, false);
  const asph = mat(0x3b3c42, { roughness: 0.95 });
  box(110, 0.1, 8, asph, 0, -0.25, 17.7, scene, false);
  const stripe = new THREE.MeshBasicMaterial({ color: 0xdad6cc });
  for (let x = -50; x < 50; x += 3.2) box(1.6, 0.02, 0.14, stripe, x, -0.14, 17.7, scene, false);
  for (let i = -4; i <= 4; i++)
    box(0.5, 0.02, 3.6, stripe, -6 + i * 0.95, -0.13, 15.6, scene, false);
  floor(60, 9, 0, -0.18, 26, pavers, 0.5, { roughness: 0.9 });
  const lampHead = glow(2.4, 2, 1.4);
  const poolMat = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, "rgba(255,196,128,.6)");
      r.addColorStop(1, "rgba(255,196,128,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = (x: number, y: number, z: number, s: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), poolMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    scene.add(p);
  };
  for (const x of [-20, -8, 4, 16, 26]) {
    cyl(0.07, 0.11, 4.2, dark, x, 0, 12.9);
    cyl(0.24, 0.16, 0.3, dark, x, 4.2, 12.9);
    const head = cyl(0.17, 0.17, 0.22, lampHead, x, 4.02, 12.9);
    head.castShadow = false;
    pool(x, 0.03, 12.4, 7);
  }
  const trunk = mat(0x4a3526);
  const tree = (x: number, z: number, s: number) => {
    cyl(0.14 * s, 0.2 * s, 1.6 * s, trunk, x, 0, z);
    for (let i = 0; i < 5; i++)
      part(
        new THREE.IcosahedronGeometry((0.9 + rnd() * 0.5) * s, 1),
        i % 2 ? leaves : leavesDark,
        x + (rnd() - 0.5) * 1.4 * s,
        (2.3 + rnd() * 1.1) * s,
        z + (rnd() - 0.5) * 1.4 * s,
      );
  };
  for (const [x, z, s] of [
    [-20, 4, 1.2],
    [-21, -5, 1.1],
    [20, 3, 1.1],
    [21, -6, 1.3],
    [-26, 12.4, 0.9],
    [30, 12.4, 0.9],
    [-24, -14, 1.2],
    [23, -15, 1],
  ] as const)
    tree(x, z, s);
  const car = new THREE.Group();
  const carPaint = mat(0x7a1f22, { roughness: 0.3, metalness: 0.6 });
  box(4, 0.62, 1.7, carPaint, 0, 0.32, 0, car);
  box(2.2, 0.58, 1.5, mat(0x1b2129, { roughness: 0.1, metalness: 0.5 }), -0.25, 0.94, 0, car);
  for (const [x, z] of [
    [1.3, 0.82],
    [-1.3, 0.82],
    [1.3, -0.82],
    [-1.3, -0.82],
  ] as const) {
    const w = cyl(0.34, 0.34, 0.26, mat(0x111111), x, 0, z, car);
    w.rotation.x = Math.PI / 2;
    w.position.y = 0.34;
  }
  box(0.06, 0.16, 0.36, glow(3, 2.6, 1.8), 2.02, 0.6, 0.55, car, false);
  box(0.06, 0.16, 0.36, glow(3, 2.6, 1.8), 2.02, 0.6, -0.55, car, false);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), poolMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(5, 0.05, 0);
  car.add(beam);
  scene.add(car);

  // The building: X0..X1 wide, Z0..Z1 deep, cut open at the front and the left.
  const X0 = -15;
  const X1 = 15;
  const Z0 = -9;
  const Z1 = 7;
  const TOP = F2 + 3.7;
  const W = X1 - X0;
  const D = Z1 - Z0;
  box(W + 0.4, 0.3, D + 0.4, concrete, 0, -0.3, (Z0 + Z1) / 2, scene, false);
  floor(W, D, 0, 0.02, (Z0 + Z1) / 2, stone, 0.25, { roughness: 0.35 });
  // The first floor's slab, its cut edge facing the street.
  box(W + 0.3, 0.42, D + 0.15, concrete, 0, F1 - 0.44, (Z0 + Z1) / 2 + 0.07);
  floor(W, D, 0, F1, (Z0 + Z1) / 2, oak, 0.16, { roughness: 0.45 });
  // The mezzanine at the back left.
  const MX1 = 5;
  const MZ1 = -3.5;
  box(MX1 - X0 + 0.15, 0.42, MZ1 - Z0, concrete, (X0 + MX1) / 2, F2 - 0.44, (Z0 + MZ1) / 2);
  floor(MX1 - X0, MZ1 - Z0, (X0 + MX1) / 2, F2, (Z0 + MZ1) / 2, oak, 0.16, { roughness: 0.45 });
  glassPane((X0 + MX1) / 2 + 1, F2, MZ1, MX1 - X0 - 2, 1.05, true, 1.8);
  glassPane(MX1, F2, (MZ1 - 5.5) / 2 + 0.05, 2.1, 1.05, false, 1.8);

  // The back wall: plaster to the first floor, then walnut panelling.
  box(W + 0.3, TOP, 0.3, plaster, 0, 0, Z0 - 0.15);
  const panel = new THREE.MeshStandardMaterial({ map: walnut, roughness: 0.55 });
  box(MX1 - X0 - 9.5, TOP - F2, 0.04, panel, (X0 + 9.5 + MX1) / 2, F2, Z0 + 0.02, scene, false);
  box(W, F2 - F1 - 0.45, 0.04, panel, 0, F1, Z0 + 0.02, scene, false);
  // The right wall: glass from the first floor up, with blinds half drawn.
  box(0.3, F1, D, plaster, X1 + 0.15, 0, (Z0 + Z1) / 2);
  const blinds = mat(0x2b2a2e, { roughness: 0.8 });
  for (let z = Z0 + 0.8; z < Z1; z += 2) {
    glassPane(X1, F1, z + 0.2, 2, TOP - F1, false, 2);
    for (let k = 0; k < 12; k++)
      box(0.04, 0.05, 1.9, blinds, X1 - 0.08, TOP - 0.25 - k * 0.16, z + 0.2, scene, false);
  }
  // The left wall stands only behind the mezzanine; the rest is cut away.
  box(0.3, TOP - F1, MZ1 - Z0, plaster, X0 - 0.15, F1, (Z0 + MZ1) / 2);
  box(W + 0.6, 0.35, 0.5, concrete, 0, TOP, Z0 - 0.15);
  box(0.5, 0.35, D + 0.3, concrete, X1 + 0.15, TOP, (Z0 + Z1) / 2);
  box(0.5, 0.35, MZ1 - Z0, concrete, X0 - 0.15, TOP, (Z0 + MZ1) / 2);
  // Ground floor: a glass front between columns, a door in the middle.
  for (const x of [X0, -7.5, 0, 7.5, X1]) box(0.45, F1 - 0.4, 0.45, concrete, x, 0, Z1);
  box(0.45, F1 - 0.4, 0.45, concrete, X0, 0, Z0 + 0.2);
  for (const [a, b] of [
    [X0, -7.5],
    [-7.5, -1.6],
    [1.6, 7.5],
    [7.5, X1],
  ] as const)
    glassPane((a + b) / 2, 0, Z1, b - a - 0.4, F1 - 0.45, true, 1.5);
  glassPane(X0, 0, (Z0 + Z1) / 2, D - 0.4, F1 - 0.45, false, 1.8);
  for (const x of [-1.6, 1.6]) box(0.1, F1 - 0.45, 0.1, frame, x, 0, Z1);
  box(3.3, 0.12, 0.12, frame, 0, 2.6, Z1);
  // The lobby: reception, gates, a seating corner.
  box(4, 1.05, 0.9, wood, 4, 0, 1.2);
  box(4.2, 0.06, 1.05, mat(0xf2efe9, { roughness: 0.3 }), 4, 1.05, 1.2);
  for (const x of [8.6, 9.8, 11]) {
    box(0.22, 1, 1.2, steel, x, 0, 3.6);
    box(0.5, 0.05, 0.05, glass, x + 0.36, 0.85, 3.6, scene, false);
  }
  box(3.2, 0.4, 1, leather, -10.5, 0, -1.6);
  box(3.2, 0.55, 0.25, leather, -10.5, 0.4, -2.1);
  box(1.6, 0.35, 0.8, wood, -10.5, 0, 0);
  box(4.6, 0.01, 3, mat(0x6d5d4e, { roughness: 1 }), -10.5, 0.03, -0.6, scene, false);
  for (const [x, z] of [
    [-13, 1.3],
    [-8, 1.3],
  ] as const) {
    box(0.9, 0.42, 0.85, fabric, x, 0, z);
    box(0.9, 0.5, 0.2, fabric, x, 0.42, z + 0.35);
  }
  box(3.4, 2.2, 0.35, wood, -3, 0, Z0 + 0.3);
  plant(-14, 0, 5.8, 1.2);
  plant(13.8, 0, 5.8, 1.2);
  plant(6.5, 0, -7.8, 1.1);
  for (const x of [-9, -3, 3, 9]) {
    const l = cyl(0.35, 0.35, 0.05, glow(1.8, 1.5, 1.1), x, F1 - 0.5, 1);
    l.castShadow = false;
  }

  // Planters along the glass front.
  const flowerM = [0xf2a7c3, 0xffffff, 0xf7d36a].map((c) => mat(c));
  for (const [a, b] of [
    [-14, -3],
    [3, 14],
  ] as const) {
    box(b - a, 0.6, 1, concrete, (a + b) / 2, 0, 8.2);
    for (let x = a + 0.4; x < b - 0.2; x += 0.55) {
      part(
        new THREE.IcosahedronGeometry(0.3 + rnd() * 0.12, 1),
        rnd() < 0.5 ? leaves : leavesDark,
        x,
        0.75,
        8.2,
      ).scale.y = 0.8;
      if (rnd() < 0.6)
        part(
          new THREE.SphereGeometry(0.07, 6, 4),
          flowerM[Math.floor(rnd() * 3)] ?? pot,
          x + 0.1,
          0.98,
          8.2 + (rnd() - 0.5) * 0.4,
        );
    }
  }

  // Stairs up to the mezzanine, along the left edge.
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const y = F1 + ((F2 - F1) * i) / steps;
    box(1.3, 0.08, 0.42, deskTop, X0 + 0.9, y + (F2 - F1) / steps - 0.08, 1.4 - i * 0.36);
  }

  // The first floor: the lead's corner desk, the open plan, the meeting room.
  box(2.6, 0.06, 1.1, wood, 11.5, F1 + 0.74, -2.2);
  box(1, 0.06, 1.6, wood, 12.3, F1 + 0.74, -3.5);
  box(2.4, 0.72, 0.08, wood, 11.5, F1, -2.7);
  box(0.08, 0.72, 1, wood, 10.25, F1, -2.2);
  const leadScreens = [monitor(11.05, F1 + 0.8, -2.25), monitor(12.05, F1 + 0.8, -2.25)];
  chair(11.5, F1, -1.35, Math.PI, mat(0x3a2b22, { roughness: 0.5 }));
  plant(13.9, F1, -0.4, 1.2);
  plant(9.6, F1, -3.6, 0.9);
  for (const [x, z] of DESK_AT) {
    screens.push(desk(x, F1, z, 1.98));
    chair(x, F1, z + 0.78, Math.PI);
  }
  // A low screen behind each pair of desks.
  for (const z of [-0.9, 3])
    for (const cx of [1.4, -5, -11.4]) box(4, 0.42, 0.05, fabric, cx, F1 + 0.78, z - 0.5);
  plant(5.2, F1, 5.6, 1);
  plant(-13.6, F1, 5.6, 1);
  box(1.2, 1.1, 0.7, mat(0xd9d6d0), 6.5, F1, -1.6);
  // Meeting room, back right, under the double height.
  glassPane(10.75, F1, -4.8, 8.5, 2.7, true, 1.4);
  glassPane(6.5, F1, -6.9, 4.2, 2.7, false, 1.4);
  box(4.4, 0.07, 1.5, wood, 10.75, F1 + 0.74, -6.9);
  box(3.6, 0.72, 0.5, dark, 10.75, F1, -6.9);
  for (const x of [9.4, 10.75, 12.1]) {
    chair(x, F1, -7.95, 0);
    chair(x, F1, -5.85, Math.PI);
  }
  const wallGlow = glow(0.35, 0.55, 1.1);
  const wallScreen = box(3, 1.5, 0.06, wallGlow, 10.75, F1 + 1.2, Z0 + 0.06, scene, false);
  wallScreen.castShadow = false;
  // Storage under the mezzanine.
  for (let x = -13; x <= 1; x += 3.6) box(3.2, 1.9, 0.5, wood, x, F1, Z0 + 0.4);
  plant(-14.2, F1, -4.2, 1);
  plant(3.8, F1, -4.4, 1);

  // Mezzanine, left: the kitchen.
  box(5, 0.9, 0.65, steel, -12.4, F2, Z0 + 0.45);
  box(5.1, 0.05, 0.7, mat(0xefedea, { roughness: 0.25 }), -12.4, F2 + 0.9, Z0 + 0.45);
  box(4.8, 0.75, 0.38, steel, -12.4, F2 + 1.75, Z0 + 0.3);
  box(1.1, 0.5, 0.6, steel, -11.2, F2 + 1.5, Z0 + 0.4);
  box(1.2, 2.1, 0.75, steel, -14.3, F2, Z0 + 0.5);
  box(0.03, 0.8, 0.03, dark, -13.8, F2 + 0.9, Z0 + 0.9);
  box(0.03, 0.8, 0.03, dark, -14.8, F2 + 0.9, Z0 + 0.9);
  box(0.7, 0.12, 0.5, dark, -11.2, F2 + 0.95, Z0 + 0.45);
  box(3.4, 0.9, 1, steel, -12.9, F2, -6);
  box(3.6, 0.06, 1.15, mat(0xf4f2ee, { roughness: 0.2 }), -12.9, F2 + 0.9, -6);
  for (const x of [-13.8, -12.9, -12]) {
    cyl(0.18, 0.18, 0.06, leather, x, F2 + 0.68, -5.15);
    cyl(0.03, 0.03, 0.68, steel, x, F2, -5.15);
  }
  box(2.4, 0.06, 1.1, wood, -9.5, F2 + 0.74, -5.2);
  for (const dx of [-1.05, 1.05]) box(0.06, 0.74, 0.9, dark, -9.5 + dx, F2, -5.2);
  for (const x of [-10.3, -8.7]) {
    chair(x, F2, -6.05, 0, wood);
    chair(x, F2, -4.35, Math.PI, wood);
  }
  plant(-7.4, F2, -8.3, 1.1);
  // Mezzanine, middle: the lounge.
  box(4, 0.45, 0.95, leather, -3, F2, -8.1);
  box(4, 0.55, 0.25, leather, -3, F2 + 0.4, -8.55);
  box(0.25, 0.6, 0.95, leather, -5.1, F2, -8.1);
  box(0.25, 0.6, 0.95, leather, -0.9, F2, -8.1);
  box(0.95, 0.45, 2.6, leather, -5.6, F2, -6);
  box(0.25, 0.55, 2.6, leather, -6.05, F2 + 0.4, -6);
  box(1.8, 0.35, 0.9, wood, -3, F2, -6.2);
  box(4.2, 0.01, 3.2, mat(0x8c7a68, { roughness: 1 }), -3, F2 + 0.01, -6.2, scene, false);
  box(0.9, 0.45, 0.9, fabric, 0.2, F2, -5.2);
  box(0.25, 0.55, 0.9, fabric, 0.55, F2 + 0.4, -5.2);
  const tv = box(
    2.4,
    1.3,
    0.05,
    new THREE.MeshBasicMaterial({ map: code }),
    -3,
    F2 + 1.4,
    Z0 + 0.06,
    scene,
    false,
  );
  tv.castShadow = false;
  for (const x of [-6.2, 0.4]) {
    cyl(0.02, 0.02, 1.4, dark, x, TOP - 1.6, -6.2);
    const shade = cyl(0.12, 0.3, 0.3, glow(2.2, 1.7, 1.1), x, TOP - 1.9, -6.2);
    shade.castShadow = false;
  }
  plant(-0.6, F2, -8.4, 1.1);
  // Mezzanine, right: the sandbox, racks behind glass.
  glassPane(3.25, F2, -5.5, 3.5, 2.6, true, 1.2);
  glassPane(1.5, F2, -7.25, 3.5, 2.6, false, 1.2);
  const ledM = [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: 0x222222 }));
  [2.3, 3.3, 4.3].forEach((x, i) => {
    box(0.85, 2.3, 0.9, mat(0x17181c, { roughness: 0.4, metalness: 0.4 }), x, F2, Z0 + 0.6);
    for (let r = 0; r < 9; r++)
      box(
        0.62,
        0.035,
        0.02,
        ledM[(r + i) % 4] ?? dark,
        x,
        F2 + 0.3 + r * 0.22,
        Z0 + 1.06,
        scene,
        false,
      );
  });

  // Labels drawn over the canvas: rooms, the sandbox and one pill per agent.
  const pill = (className: string) => {
    const d = document.createElement("div");
    d.className = className;
    labels.append(d);
    return d;
  };
  const rooms = (
    [
      [options.copy.rooms.kitchen, -12.4, F2 + 3.2, Z0 + 0.5],
      [options.copy.rooms.lounge, -3, F2 + 2.6, -6.5],
      [options.copy.rooms.meeting, 10.75, F1 + 3.1, -6.9],
      [options.copy.rooms.desks, -5, F1 - 0.4, Z1 + 0.2],
    ] as const
  ).map(([name, x, y, z]) => {
    const d = pill("office-pill office-room");
    d.textContent = name;
    return { d, v: new THREE.Vector3(x, y, z) };
  });
  const sandbox = pill("office-pill office-static");

  const pants = [0x2d2f3a, 0x3b4252, 0x23252b, 0x5a5046].map((c) => mat(c));
  const shoe = mat(0x1a1a1c);
  const people = new Map<string, Person>();
  const limb = new THREE.CapsuleGeometry(0.085, 0.5, 4, 8);
  const arm = new THREE.CapsuleGeometry(0.065, 0.44, 4, 8);
  const torsoGeo = new THREE.CapsuleGeometry(0.2, 0.36, 4, 12);
  const headGeo = new THREE.SphereGeometry(0.16, 16, 12);
  const makePerson = (id: string, name: string): Person => {
    const g = new THREE.Group();
    const hip = new THREE.Group();
    g.add(hip);
    hip.position.y = 0.92;
    const k = hash(id);
    const shirt = mat(SHIRTS[k % SHIRTS.length] ?? 0x2f4a7a, { roughness: 0.85 });
    const skin = mat(SKIN[hash(name) % SKIN.length] ?? 0xe6be9a, { roughness: 0.6 });
    const hair = mat(HAIR[hash(name + id) % HAIR.length] ?? 0x111111, { roughness: 0.7 });
    const leg = pants[k % pants.length] ?? dark;
    const own: { dispose(): void }[] = [shirt, skin, hair];
    const mine = <T extends { dispose(): void }>(thing: T): T => {
      own.push(thing);
      return thing;
    };
    const legs = [-0.11, 0.11].map((x) => {
      const p = new THREE.Group();
      p.position.set(x, 0, 0);
      part(limb, leg, 0, -0.42, 0, p);
      box(0.13, 0.08, 0.26, shoe, 0, -0.84, 0.05, p);
      hip.add(p);
      return p;
    });
    const torso = part(torsoGeo, shirt, 0, 0.36, 0, hip);
    torso.scale.set(1.05, 1, 0.7);
    const arms = [-0.27, 0.27].map((x) => {
      const p = new THREE.Group();
      p.position.set(x, 0.6, 0);
      part(arm, shirt, 0, -0.26, 0, p);
      part(mine(new THREE.SphereGeometry(0.06, 8, 6)), skin, 0, -0.55, 0, p);
      hip.add(p);
      return p;
    });
    const head = new THREE.Group();
    head.position.y = 0.84;
    hip.add(head);
    part(mine(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8)), skin, 0, -0.12, 0, head);
    part(headGeo, skin, 0, 0.04, 0, head);
    const cap = part(
      mine(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
      hair,
      0,
      0.06,
      -0.015,
      head,
    );
    cap.scale.set(1, 0.85, 1.05);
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
      at: new THREE.Vector3(0, 0, 9),
      ry: 0,
      html: "",
      own,
    };
  };

  interface Placed {
    desk: WorldDesk;
    to: Spot;
    screen: THREE.MeshBasicMaterial[];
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
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let halfWidth = 1;
  const size = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const need = w < 600 ? 32 : w < 900 ? 38 : 44;
    const hh = Math.max(need / aspect, 24);
    halfWidth = (hh * aspect) / 2;
    cam.left = -halfWidth;
    cam.right = halfWidth;
    cam.top = hh / 2;
    cam.bottom = -hh / 2;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  };
  // Set by whatever changes the picture without moving anything, so the next
  // frame is drawn even when the scene is otherwise still.
  let dirty = true;
  const ro = new ResizeObserver(() => {
    size();
    dirty = true;
  });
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
   * side by side keep readable names. Pills nearer the bottom of the screen
   * keep their place; the ones behind them stack upwards.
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
  // Night and day: every colour that differs, as [target, night, day].
  const TINT: [THREE.Color, THREE.Color, THREE.Color][] = [
    [hemi.color, C(0x6f7fb8), C(0xcfe0ff)],
    [hemi.groundColor, C(0x3a2e2a), C(0x7a6a58)],
    [sun.color, C(0x8fa2e0), C(0xffe2b8)],
    [lawn.color, C(0x2c3a2a), C(0x6f8f5e)],
    [asph.color, C(0x26272c), C(0x55565c)],
    [roofM.color, C(0x2c2f38), C(0x8a8f99)],
    [lampHead.color, G3(2.4, 2, 1.4), G3(0.9, 0.9, 0.86)],
    [wallGlow.color, G3(0.35, 0.55, 1.1), G3(0.5, 0.65, 0.9)],
  ];
  const NIGHT_SUN = new THREE.Vector3(-30, 40, 20);
  const DAY_SUN = new THREE.Vector3(30, 48, 26);
  let dn = 0;
  let dnAim = 0;
  const paint = () => {
    for (const [target, night, day] of TINT) target.copy(night).lerp(day, dn);
    hemi.intensity = 0.45 + 0.2 * dn;
    sun.intensity = 0.35 + 1.25 * dn;
    sun.position.lerpVectors(NIGHT_SUN, DAY_SUN, dn);
    scene.environmentIntensity = 0.25 + 0.1 * dn;
    for (const l of warms) l.intensity = Number(l.userData.i) * (1 - 0.75 * dn);
    poolMat.opacity = 1 - dn;
    const lit = dn < 0.5;
    towerGlow.map = lit ? nightWin : dayWin;
    towerGlow.color.setScalar(lit ? 1 : 0.95);
    scene.background = lit ? nightSky : daySky;
    renderer.toneMappingExposure = 1.05 - 0.15 * dn;
    bloom.strength = 0.6 - 0.45 * dn;
    bloom.threshold = 0.9 + 0.08 * dn;
  };
  paint();

  let raf = 0;
  let last = performance.now();
  let clk = 0;
  let lastZoom = -1;
  let lastDraw = 0;
  let walkers = false;
  const reduce = options.reducedMotion;
  const target = new THREE.Vector3();
  const onControls = () => {
    dirty = true;
  };
  ctl.addEventListener("change", onControls);
  /**
   * Draws on demand. Bloom over the whole canvas is the page's main cost, so a
   * frame is drawn at the display's rate only while something moves - a walk,
   * the camera, the day turning - at AMBIENT_FPS while only the idle animations
   * (the car, typing, a blinking rack) run, and with reduced motion not at all
   * until something changes.
   */
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // The camera first, so the labels below are placed for the frame drawn.
    if (aim) {
      ctl.target.lerp(aim.target, 0.12);
      cam.zoom += (aim.zoom - cam.zoom) * 0.12;
      if (aim.pos) cam.position.lerp(aim.pos, 0.12);
      cam.updateProjectionMatrix();
      if (Math.abs(aim.zoom - cam.zoom) < 0.01 && ctl.target.distanceTo(aim.target) < 0.02)
        aim = null;
      dirty = true;
    }
    if (ctl.update()) dirty = true;
    const moving = dirty || walkers || dn !== dnAim;
    if (!moving && (reduce || now - lastDraw < 1000 / AMBIENT_FPS)) return;
    dirty = false;
    lastDraw = now;
    walkers = false;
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
      target.set(to.x, to.y, to.z);
      // Changing floors is a cut, not a walk through the slab.
      if (Math.abs(p.at.y - to.y) > 0.01) p.at.copy(target);
      const gap = p.at.distanceTo(target);
      const walking = gap > 0.05 && !reduce;
      walkers ||= walking;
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
      p.hip.position.y = seated ? 0.6 : 0.92 + (walking ? Math.abs(Math.sin(clk * 11)) * 0.03 : 0);
      p.legs.forEach((l, i) => {
        l.rotation.x = seated ? -Math.PI / 2 : i ? sw : -sw;
      });
      p.arms.forEach((l, i) => {
        l.rotation.x = seated
          ? working
            ? -1.05 + Math.sin(clk * 14 + i * 2) * 0.1
            : -0.45
          : i
            ? -sw
            : sw;
      });
      p.head.rotation.x = working ? Math.sin(clk * 2) * 0.05 : 0;
      const asking = desk.state === "waiting" || desk.state === "stuck";
      p.head.rotation.y = asking && !reduce ? Math.sin(clk * 1.5) * 0.35 : 0;
      for (const sc of screen) sc.color.setRGB(...STATE_LIGHT[desk.state]);
      const html = `<i style="background:${STATE_COLOR[desk.state]}"></i>${escapeHtml(desk.name)}${
        desk.label ? `<small>${escapeHtml(desk.label)}</small>` : ""
      }`;
      if (p.html !== html) {
        p.pill.innerHTML = html;
        p.html = html;
      }
      p.pill.classList.toggle("office-selected", desk.id === selected);
      pills.push(put(p.pill, p.at.x, p.at.y + (seated ? 1.75 : 2.05), p.at.z));
    }
    declutter(pills);
    ledM.forEach((m, i) =>
      m.color.setRGB(
        ...((busy && Math.sin(clk * (5 + i * 2.3)) > 0
          ? [0.3, 1.7, 0.6]
          : [0.1, 0.22, 0.13]) as V3),
      ),
    );
    const sandboxHtml = `<i style="background:${busy ? STATE_COLOR.done : STATE_COLOR.idle}"></i>${escapeHtml(
      options.copy.sandbox,
    )}<small>${escapeHtml(busy ? options.copy.sandboxBusy : options.copy.sandboxIdle)}</small>`;
    if (sandbox.innerHTML !== sandboxHtml) sandbox.innerHTML = sandboxHtml;
    put(sandbox, 3.25, F2 + 3.1, -7.2);
    for (const r of rooms) put(r.d, r.v.x, r.v.y, r.v.z);
    if (!reduce) {
      const lap = (clk * 0.03) % 1;
      car.position.set(-48 + lap * 96, -0.15, 16.2);
    }
    labels.classList.toggle("office-far", cam.zoom < 1.6);
    const percent = Math.round(cam.zoom * 100);
    if (percent !== lastZoom) {
      lastZoom = percent;
      options.onZoom(percent);
    }
    composer.render();
  };
  raf = requestAnimationFrame(tick);

  const deskScreens: THREE.MeshBasicMaterial[][] = [leadScreens, ...screens.map((s) => [s])];

  return {
    setDesks(desks) {
      const atDesk = desks.filter((d) => d.state !== "idle").slice(0, SEATS.length);
      const lounging = desks.filter((d) => d.state === "idle").slice(0, LOUNGE.length);
      const next: Placed[] = [
        ...atDesk.map((desk, i) => ({
          desk,
          to: SEATS[i] ?? SEATS[0]!,
          screen: deskScreens[i] ?? [],
        })),
        ...lounging.map((desk, i) => ({ desk, to: LOUNGE[i] ?? LOUNGE[0]!, screen: [] })),
      ];
      const keep = new Set(next.map((p) => p.desk.id));
      for (const [id, p] of people) {
        if (keep.has(id)) continue;
        scene.remove(p.g);
        for (const thing of p.own) thing.dispose();
        p.pill.remove();
        people.delete(id);
      }
      for (const { desk, to } of next) {
        if (people.has(desk.id)) continue;
        const p = makePerson(desk.id, desk.name);
        // A newcomer appears in place rather than walking in from the street.
        p.at.set(to.x, to.y, to.z);
        people.set(desk.id, p);
      }
      for (const set of deskScreens) for (const sc of set) sc.color.setRGB(...STATE_LIGHT.idle);
      placed = next;
      dirty = true;
    },
    setMode(day, now = false) {
      dnAim = day ? 1 : 0;
      if (now || reduce) {
        dn = dnAim;
        paint();
        dirty = true;
      }
    },
    focus(where) {
      if (where === "home") {
        aim = { target: HOME.target.clone(), zoom: 1, pos: HOME.pos.clone() };
        return;
      }
      const f = FOCUS[where];
      const to = new THREE.Vector3(...f.target);
      aim = { target: to, zoom: f.zoom, pos: cam.position.clone().add(to.clone().sub(ctl.target)) };
    },
    zoomBy(factor) {
      aim = { target: ctl.target.clone(), zoom: Math.min(4, Math.max(0.55, cam.zoom * factor)) };
    },
    setLabelsVisible(visible) {
      labels.style.display = visible ? "" : "none";
      dirty = true;
    },
    select(id) {
      selected = id;
      dirty = true;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      ctl.removeEventListener("change", onControls);
      ctl.dispose();
      // The composer frees only its own buffers; each pass holds targets too.
      for (const pass of composer.passes) pass.dispose();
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
      for (const t of [nightWin, dayWin, nightSky, daySky]) t.dispose();
      envMap.dispose();
      pmrem.dispose();
      renderer.dispose();
      // dispose() keeps the GL context; browsers allow only a few at a time, and
      // every visit to the office would otherwise hold one more until collected.
      renderer.forceContextLoss();
      renderer.domElement.remove();
      labels.replaceChildren();
    },
  };
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}
