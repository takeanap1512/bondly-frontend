import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type { AtomData, BondData, MechStep, Mechanism, Motion, SceneItem, V3 } from "./types";

export type MolStyle = "ballstick" | "spacefill" | "stick";
export type StageMode = "molecule" | "mechanism";

// ------------------------------------------------------------------ màu và bán kính nguyên tố

// Màu theo quy ước CPK (chỉnh nhẹ để nhìn rõ trên nền sáng).
const COLORS: Record<string, string> = {
  H: "#f4f4f4", He: "#d9ffff", Li: "#cc80ff", Be: "#c2ff00", B: "#ffb5b5", C: "#3d4046", N: "#3050f8",
  O: "#e8261d", F: "#7fd13b", Ne: "#b3e3f5", Na: "#ab5cf2", Mg: "#8aff00", Al: "#bfa6a6", Si: "#f0c8a0",
  P: "#ff8000", S: "#e6c52a", Cl: "#2fc22f", Ar: "#80d1e3", K: "#8f40d4", Ca: "#5fd035", Ti: "#bfc2c7",
  Cr: "#8a99c7", Mn: "#9c7ac7", Fe: "#e06633", Co: "#f090a0", Ni: "#50d050", Cu: "#c88033", Zn: "#7d80b0",
  Br: "#a62929", Ag: "#c0c0c0", I: "#940094", Au: "#ffd123", Hg: "#b8b8d0", Pb: "#575961",
};

// Bán kính van der Waals (Å).
const VDW: Record<string, number> = {
  H: 1.1, He: 1.4, Li: 1.82, Be: 1.53, B: 1.92, C: 1.7, N: 1.55, O: 1.52, F: 1.47, Ne: 1.54, Na: 2.27,
  Mg: 1.73, Al: 1.84, Si: 2.1, P: 1.8, S: 1.8, Cl: 1.75, Ar: 1.88, K: 2.75, Ca: 2.31, Fe: 2.0, Cu: 1.4,
  Zn: 1.39, Br: 1.85, I: 1.98, Ag: 1.72, Au: 1.66, Hg: 1.55, Pb: 2.02,
};

export const colorOf = (el: string) => COLORS[el] ?? "#d95db0";
const vdwOf = (el: string) => VDW[el] ?? 1.8;

const NAMED: Record<string, string> = {
  red: "#d8453d", blue: "#3f6fb5", green: "#4f9a62", yellow: "#e0b93a", orange: "#d9822b", purple: "#7e5fb0",
  pink: "#d985a6", brown: "#8a5a3c", black: "#2a2b2f", white: "#ecebe7", grey: "#9a9da3", gray: "#9a9da3",
  teal: "#2f9c95", cyan: "#3fb5d0", gold: "#d4a93c", silver: "#c9ccd1",
};

function toColor(c?: string): THREE.Color {
  const v = (c ?? "").trim().toLowerCase();
  const hex = NAMED[v] ?? v;
  const col = new THREE.Color();
  if (/^#?[0-9a-f]{3}$|^#?[0-9a-f]{6}$/.test(hex)) col.set(hex.startsWith("#") ? hex : `#${hex}`);
  else col.set(NAMED.grey);
  return col;
}

// ------------------------------------------------------------------ dựng phân tử (dùng chung)

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const STICK_R = 0.13;
const sphereGeo = new THREE.SphereGeometry(1, 36, 24);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
const elementMats = new Map<string, THREE.MeshPhysicalMaterial>();

function elementMaterial(el: string) {
  let m = elementMats.get(el);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: colorOf(el), roughness: 0.32, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    elementMats.set(el, m);
  }
  return m;
}

const atomRadius = (el: string, style: MolStyle) =>
  style === "spacefill" ? vdwOf(el) : style === "stick" ? STICK_R : Math.max(0.25, vdwOf(el) * 0.24);

/** Dựng nhóm mesh của một phân tử, đã dời trọng tâm về gốc. `radius` = bán kính bao quanh. */
function buildMoleculeGroup(atoms: AtomData[], bonds: BondData[], style: MolStyle) {
  const group = new THREE.Group();
  const n = Math.max(1, atoms.length);
  const c = atoms.reduce((s, a) => s.add(new THREE.Vector3(a.x, a.y, a.z)), new THREE.Vector3()).divideScalar(n);
  const pos = atoms.map((a) => new THREE.Vector3(a.x, a.y, a.z).sub(c));
  const els = atoms.map((a) => a.el);

  let radius = 0.3;
  for (let i = 0; i < atoms.length; i++) {
    const r = atomRadius(els[i], style);
    const m = new THREE.Mesh(sphereGeo, elementMaterial(els[i]));
    m.position.copy(pos[i]);
    m.scale.setScalar(r);
    group.add(m);
    radius = Math.max(radius, pos[i].length() + r);
  }

  if (style !== "spacefill") {
    const neighbors = atoms.map(() => [] as number[]);
    bonds.forEach((b) => {
      neighbors[b.a].push(b.b);
      neighbors[b.b].push(b.a);
    });
    for (const b of bonds) addBond(group, b, pos, els, neighbors, style);
  }
  return { group, radius, pos, els };
}

function addBond(group: THREE.Group, b: BondData, pos: THREE.Vector3[], els: string[], neighbors: number[][], style: MolStyle) {
  const A = pos[b.a];
  const B = pos[b.b];
  const dir = B.clone().sub(A);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.divideScalar(len);

  // vector vuông góc: ưu tiên mặt phẳng chứa một nguyên tử lân cận để liên kết đôi nằm đúng mặt phẳng phân tử
  const perp = new THREE.Vector3();
  const other = neighbors[b.a].find((n) => n !== b.b) ?? neighbors[b.b].find((n) => n !== b.a);
  if (other !== undefined) perp.crossVectors(dir, pos[other].clone().sub(A));
  if (perp.lengthSq() < 1e-6) perp.crossVectors(dir, Math.abs(dir.y) < 0.9 ? Y_AXIS : new THREE.Vector3(1, 0, 0));
  perp.normalize();

  const baseR = style === "stick" ? STICK_R : 0.1;
  const order = Math.min(3, Math.max(1, b.order));
  const r = order === 1 ? baseR : order === 2 ? baseR * 0.62 : baseR * 0.52;
  const gap = baseR * (order === 2 ? 1.0 : 1.55);
  const offsets = order === 1 ? [0] : order === 2 ? [-gap, gap] : [-gap, 0, gap];

  const mid = A.clone().add(B).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
  for (const off of offsets) {
    const shift = perp.clone().multiplyScalar(off);
    // mỗi nửa liên kết mang màu của nguyên tử ở đầu đó
    for (const [from, to, el] of [
      [A, mid, els[b.a]],
      [mid, B, els[b.b]],
    ] as const) {
      const seg = new THREE.Mesh(cylGeo, elementMaterial(el));
      seg.scale.set(r, from.distanceTo(to), r);
      seg.position.copy(from.clone().add(to).multiplyScalar(0.5)).add(shift);
      seg.quaternion.copy(q);
      group.add(seg);
    }
  }
}

// ------------------------------------------------------------------ hình khối minh họa

function shapeObject(shape: string, look: string, color: THREE.Color): { obj: THREE.Object3D; mat: THREE.MeshPhysicalMaterial } {
  const mat = new THREE.MeshPhysicalMaterial({ color: color.clone(), roughness: 0.5, metalness: 0 });
  if (look === "glass") {
    mat.roughness = 0.08;
    mat.transparent = true;
    mat.opacity = 0.34;
    mat.clearcoat = 1;
    mat.depthWrite = false;
    mat.side = THREE.DoubleSide;
  } else if (look === "glow") {
    mat.emissive = color.clone();
    mat.emissiveIntensity = 1.3;
    mat.roughness = 0.3;
  }

  if (shape === "arrow") {
    // dài 1 đơn vị dọc +x, tâm ở gốc; nhóm được co giãn [dài, dày, dày]
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.74, 16), mat);
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.x = -0.13;
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.26, 20), mat);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 0.37;
    shaft.userData.owned = true;
    head.userData.owned = true;
    g.add(shaft, head);
    return { obj: g, mat };
  }

  let geo: THREE.BufferGeometry;
  switch (shape) {
    case "box":
      geo = new THREE.BoxGeometry(1, 1, 1);
      break;
    case "cylinder":
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
      break;
    case "cone":
      geo = new THREE.ConeGeometry(0.5, 1, 32);
      break;
    case "capsule":
      geo = new THREE.CapsuleGeometry(0.25, 0.5, 8, 20); // cao 1, rộng 0.5
      break;
    case "torus":
      geo = new THREE.TorusGeometry(0.4, 0.1, 16, 48);
      break;
    default:
      geo = new THREE.SphereGeometry(0.5, 32, 22);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.owned = true;
  return { obj: mesh, mat };
}

function sizeVec(item: SceneItem): THREE.Vector3 {
  const s = item.size;
  if (typeof s === "number") return new THREE.Vector3(s, s, s);
  if (Array.isArray(s) && s.length >= 3) return new THREE.Vector3(s[0], s[1], s[2]);
  return new THREE.Vector3(1, 1, 1);
}

// ------------------------------------------------------------------ cảnh cơ chế

interface Live {
  id: string;
  sig: string;
  holder: THREE.Group;
  inner: THREE.Object3D;
  mat?: THREE.MeshPhysicalMaterial;
  glow: boolean;
  tPos: THREE.Vector3;
  tQuat: THREE.Quaternion;
  tSize: THREE.Vector3;
  tColor: THREE.Color;
  appear: number;
  goal: 0 | 1;
  motion?: Motion;
  home: THREE.Vector3; // vị trí gốc (cho "travel")
  phase: number;
  label?: HTMLDivElement;
  molRadius: number; // bán kính bao của phân tử gốc (0 với hình khối)
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  private controls: OrbitControls;
  private ro: ResizeObserver;
  private labelsEl: HTMLDivElement;
  private disposed = false;
  private mode: StageMode = "molecule";

  // --- chế độ một phân tử
  private molRoot = new THREE.Group(); // nhóm xuất ra .glb
  private molLabels = new THREE.Group();
  private textures: THREE.Texture[] = [];
  private atoms: AtomData[] = [];
  private bonds: BondData[] = [];
  private style: MolStyle = "ballstick";
  private showLabels = false;
  private spin = true;
  private molRadius = 3;
  private appear = 1;

  // --- chế độ cơ chế
  private mechRoot = new THREE.Group();
  private mech: Mechanism | null = null;
  private live = new Map<string, Live>();
  private dying: Live[] = [];
  private fitGoal: { center: THREE.Vector3; dist: number } | null = null;
  private clock = 0;
  private jumpNext = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.labelsEl = document.createElement("div");
    this.labelsEl.className = "stage-labels";
    container.appendChild(this.labelsEl);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 7, 6);
    this.scene.add(key);

    this.scene.add(this.molRoot, this.molLabels, this.mechRoot);
    this.mechRoot.visible = false;
    this.labelsEl.style.display = "none";
    this.camera.position.set(0, 0, 10);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.enablePan = false;
    this.controls.addEventListener("start", () => (this.fitGoal = null)); // người dùng tự xoay: ngừng tự căn khung

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    let last = performance.now();
    this.renderer.setAnimationLoop((t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      this.tick(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      if (this.mode === "mechanism") this.updateLabels();
    });
  }

  // ================================================================ API chung

  setMode(mode: StageMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    const mech = mode === "mechanism";
    this.molRoot.visible = !mech;
    this.molLabels.visible = !mech && this.showLabels;
    this.mechRoot.visible = mech;
    this.labelsEl.style.display = mech ? "block" : "none";
    this.controls.autoRotate = !mech && this.spin;
    this.fitGoal = null;
    this.fitCamera(mech ? this.mechRadius() : this.molRadius, true);
  }

  setAutoRotate(on: boolean) {
    this.spin = on;
    this.controls.autoRotate = this.mode === "molecule" && on;
  }

  resetView() {
    this.fitCamera(this.mode === "molecule" ? this.molRadius : this.mechRadius(), true);
  }

  // ================================================================ chế độ một phân tử

  setMolecule(atoms: AtomData[], bonds: BondData[]) {
    this.atoms = atoms;
    this.bonds = bonds;
    this.rebuildMolecule();
    this.fitCamera(this.molRadius, true);
    this.appear = 0;
    this.molRoot.scale.setScalar(0.001);
    this.molLabels.scale.setScalar(0.001);
  }

  setStyle(style: MolStyle) {
    if (style === this.style) return;
    this.style = style;
    if (this.atoms.length) this.rebuildMolecule();
  }

  setLabels(on: boolean) {
    this.showLabels = on;
    this.molLabels.visible = on && this.mode === "molecule";
  }

  /** Xuất mô hình đang xem (chế độ một phân tử) thành file .glb. */
  async exportGLB(): Promise<Blob> {
    const wasVisible = this.molLabels.visible;
    this.molLabels.visible = false; // GLTF không hỗ trợ sprite
    const prev = this.molRoot.scale.clone();
    this.molRoot.scale.setScalar(1);
    try {
      const buf = (await new GLTFExporter().parseAsync(this.molRoot, { binary: true, onlyVisible: true })) as ArrayBuffer;
      return new Blob([buf], { type: "model/gltf-binary" });
    } finally {
      this.molRoot.scale.copy(prev);
      this.molLabels.visible = wasVisible;
    }
  }

  private rebuildMolecule() {
    this.molRoot.clear();
    this.molLabels.children.forEach((s) => (s as THREE.Sprite).material.dispose());
    this.molLabels.clear();
    this.textures.forEach((t) => t.dispose());
    this.textures = [];

    const { group, radius, pos, els } = buildMoleculeGroup(this.atoms, this.bonds, this.style);
    this.molRadius = Math.max(1.5, radius);
    this.molRoot.add(group);
    for (let i = 0; i < els.length; i++) {
      const s = this.labelSprite(els[i]);
      s.position.copy(pos[i]);
      const size = Math.max(0.45, atomRadius(els[i], this.style) * 1.25);
      s.scale.set(size, size, 1);
      this.molLabels.add(s);
    }
    this.molLabels.visible = this.showLabels && this.mode === "molecule";
  }

  private labelSprite(text: string): THREE.Sprite {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.font = "700 72px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 14;
    g.strokeStyle = "rgba(20,20,25,0.85)";
    g.strokeText(text, 64, 68);
    g.fillStyle = "#fff";
    g.fillText(text, 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  }

  // ================================================================ chế độ cơ chế

  /** Nạp một cơ chế mới (xóa cảnh cũ). Gọi goToStep để hiển thị bước. */
  loadMechanism(mech: Mechanism) {
    this.clearMechanism();
    this.mech = mech;
    this.jumpNext = true;
    this.setMode("mechanism");
  }

  goToStep(index: number, instant = false) {
    const mech = this.mech;
    if (!mech) return;
    const step: MechStep | undefined = mech.steps[index];
    if (!step) return;

    const seen = new Set<string>();
    for (const item of step.items) {
      seen.add(item.id);
      const sig = this.signature(item);
      let live = this.live.get(item.id);
      if (live && live.sig !== sig) {
        live.goal = 0; // loại vật cũ, dựng vật mới thay thế
        this.dying.push(live);
        this.live.delete(item.id);
        live = undefined;
      }
      if (!live) {
        const made = this.createLive(item, sig);
        if (!made) continue;
        live = made;
        this.live.set(item.id, live);
        live.appear = instant ? 1 : 0;
        if (instant) live.holder.scale.setScalar(1);
      }
      this.updateTargets(live, item);
      live.goal = 1;
      if (instant) this.snap(live);
    }
    for (const [id, live] of this.live) {
      if (!seen.has(id)) {
        live.goal = 0;
        this.dying.push(live);
        this.live.delete(id);
      }
    }
    if (instant) {
      this.dying.forEach((l) => this.disposeLive(l));
      this.dying = [];
    }

    const jump = instant || this.jumpNext;
    this.jumpNext = false;
    this.fitCamera(this.mechRadius(), jump);
  }

  private signature(item: SceneItem) {
    return item.kind === "molecule" ? `m:${item.ref}` : `s:${item.shape}:${item.look ?? "solid"}`;
  }

  private createLive(item: SceneItem, sig: string): Live | null {
    let inner: THREE.Object3D;
    let mat: THREE.MeshPhysicalMaterial | undefined;
    let radius = 0;
    if (item.kind === "molecule") {
      const mol = item.ref ? this.mech?.species[item.ref] : undefined;
      if (!mol) return null;
      const built = buildMoleculeGroup(mol.atoms, mol.bonds, "ballstick");
      inner = built.group;
      radius = built.radius;
    } else {
      const made = shapeObject(item.shape ?? "sphere", item.look ?? "solid", toColor(item.color));
      inner = made.obj;
      mat = made.mat;
    }
    const holder = new THREE.Group();
    holder.add(inner);
    holder.scale.setScalar(0.0001);
    this.mechRoot.add(holder);

    const live: Live = {
      id: item.id,
      sig,
      holder,
      inner,
      mat,
      glow: item.look === "glow",
      tPos: new THREE.Vector3(),
      tQuat: new THREE.Quaternion(),
      tSize: new THREE.Vector3(1, 1, 1),
      tColor: toColor(item.color),
      appear: 0,
      goal: 1,
      home: new THREE.Vector3(),
      phase: Math.random() * 6.28,
      molRadius: radius,
    };
    return live;
  }

  private updateTargets(live: Live, item: SceneItem) {
    const p = item.pos;
    live.home.set(p[0], p[1], p[2]);
    live.tPos.copy(live.home);
    const r = item.rot ?? [0, 0, 0];
    live.tQuat.setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2])));
    if (item.kind === "molecule") {
      const size = typeof item.size === "number" ? item.size : 1.2;
      // Sàn bán kính tham chiếu: ion/phân tử rất nhỏ (Br-, OH-) giữ kích thước tự nhiên, không bị phóng ngang cỡ phân tử lớn.
      live.tSize.setScalar(size / Math.max(live.molRadius, 1.6));
    } else {
      live.tSize.copy(sizeVec(item));
    }
    live.tColor = toColor(item.color);
    live.motion = item.motion;
    this.setLabel(live, item);
  }

  /** Đặt vật vào đúng trạng thái đích ngay lập tức. */
  private snap(live: Live) {
    live.holder.position.copy(live.tPos);
    live.holder.quaternion.copy(live.tQuat);
    live.inner.scale.copy(live.tSize);
    live.mat?.color.copy(live.tColor);
    live.appear = 1;
  }

  private setLabel(live: Live, item: SceneItem) {
    const text = item.label ?? "";
    if (!text) {
      live.label?.remove();
      live.label = undefined;
      return;
    }
    if (!live.label) {
      const d = document.createElement("div");
      d.className = "stage-label";
      d.appendChild(document.createElement("span"));
      this.labelsEl.appendChild(d);
      live.label = d;
    }
    const span = live.label.firstElementChild as HTMLElement;
    if (span.textContent !== text) span.textContent = text;
  }

  private disposeLive(live: Live) {
    this.mechRoot.remove(live.holder);
    live.mat?.dispose();
    live.holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.userData.owned) m.geometry.dispose();
    });
    live.label?.remove();
  }

  private clearMechanism() {
    for (const l of this.live.values()) this.disposeLive(l);
    this.dying.forEach((l) => this.disposeLive(l));
    this.live.clear();
    this.dying = [];
    this.mech = null;
  }

  /** Bán kính khung hình cần để chứa mọi vật ở bước hiện tại. */
  private mechRadius(): number {
    const box = this.mechBox();
    return box ? Math.max(box.size.length() / 2, 2.2) : 4;
  }

  /** Nửa kích thước (trong đơn vị cảnh) của một vật ở trạng thái đích. */
  private extent(l: Live): number {
    return l.molRadius ? l.tSize.x * l.molRadius : Math.max(l.tSize.x, l.tSize.y, l.tSize.z) / 2;
  }

  private mechBox(): { center: THREE.Vector3; size: THREE.Vector3 } | null {
    const box = new THREE.Box3();
    let any = false;
    for (const l of this.live.values()) {
      const rr = Math.max(0.3, this.extent(l));
      box.expandByPoint(l.tPos.clone().addScalar(rr));
      box.expandByPoint(l.tPos.clone().addScalar(-rr));
      any = true;
    }
    if (!any) return null;
    return { center: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
  }

  // ================================================================ vòng lặp

  private tick(dt: number) {
    this.clock += dt;
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt / 0.45);
      const e = 1 - Math.pow(1 - this.appear, 3);
      this.molRoot.scale.setScalar(e);
      this.molLabels.scale.setScalar(e);
    }
    if (this.mode !== "mechanism") return;

    const k = 1 - Math.exp(-dt * 5);
    const kFast = 1 - Math.exp(-dt * 12);
    const all = [...this.live.values(), ...this.dying];
    for (const l of all) {
      const m = l.motion;
      let target = l.tPos;
      if (m?.type === "travel" && m.to) {
        const f = ease(((this.clock * (m.speed ?? 1) * 0.25 + l.phase / 6.28) % 1 + 1) % 1);
        target = l.home.clone().lerp(new THREE.Vector3(m.to[0], m.to[1], m.to[2]), f);
        l.holder.position.lerp(target, kFast);
      } else {
        l.holder.position.lerp(target, k);
      }
      l.holder.quaternion.slerp(l.tQuat, k);
      l.inner.scale.lerp(l.tSize, k);
      if (l.mat) {
        l.mat.color.lerp(l.tColor, k);
        if (l.glow) l.mat.emissive.copy(l.mat.color);
      }
      l.appear += (l.goal - l.appear) * (1 - Math.exp(-dt * 6));
      let s = Math.max(0.0001, l.appear);
      l.inner.position.y = 0;
      if (m?.type === "pulse") s *= 1 + (m.amp ?? 0.08) * Math.sin(this.clock * (m.speed ?? 1) * 3 + l.phase);
      else if (m?.type === "bob") l.inner.position.y = (m.amp ?? 0.15) * Math.sin(this.clock * (m.speed ?? 1) * 2 + l.phase);
      else if (m?.type === "spin") l.inner.rotation.y += dt * (m.speed ?? 1) * 1.2;
      l.holder.scale.setScalar(s);
    }
    this.dying = this.dying.filter((l) => {
      if (l.appear < 0.03) {
        this.disposeLive(l);
        return false;
      }
      return true;
    });

    // tự căn khung hình tới bước mới (dừng khi người dùng tự xoay)
    if (this.fitGoal) {
      const g = this.fitGoal;
      this.controls.target.lerp(g.center, k);
      const off = this.camera.position.clone().sub(this.controls.target);
      const d = off.length();
      off.setLength(d + (g.dist - d) * k);
      this.camera.position.copy(this.controls.target).add(off);
      if (Math.abs(d - g.dist) < g.dist * 0.01 && this.controls.target.distanceTo(g.center) < 0.02) this.fitGoal = null;
    }
  }

  private updateLabels() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();
    for (const l of this.live.values()) {
      if (!l.label) continue;
      v.copy(l.holder.position);
      v.y += Math.max(0.25, this.extent(l)) + 0.15;
      v.project(this.camera);
      const visible = v.z < 1 && l.appear > 0.3;
      l.label.style.opacity = visible ? String(Math.min(1, (l.appear - 0.3) / 0.5)) : "0";
      l.label.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
    }
  }

  // ================================================================ camera, kích thước

  /** Đặt camera nhìn vừa một hình cầu bán kính `radius`. jump = nhảy ngay, ngược lại trượt mượt tới khung mới. */
  private fitCamera(radius: number, jump: boolean) {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    const usable = Math.min(vfov, hfov);
    let dist = (radius / Math.sin(usable / 2)) * 1.08;
    const center = new THREE.Vector3();
    if (this.mode === "mechanism") {
      // khung hình vừa khít hộp chứa mọi vật (tính riêng chiều ngang/dọc), chừa chỗ cho thanh phát ở dưới
      const b = this.mechBox();
      if (b) {
        center.copy(b.center);
        const need = Math.max((b.size.y / 2 + 0.7) / Math.tan(vfov / 2), (b.size.x / 2 + 0.7) / Math.tan(hfov / 2)) + b.size.z / 2;
        dist = Math.max(need * 1.12, 6);
      } else {
        dist = 12;
      }
      center.y -= dist * 0.09;
    }

    this.camera.near = Math.max(0.05, dist / 100);
    this.camera.far = dist * 12;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = dist * 0.3;
    this.controls.maxDistance = dist * 3;

    if (!jump) {
      this.fitGoal = { center, dist };
      return;
    }
    this.controls.target.copy(center);
    const lift = this.mode === "mechanism" ? 0.18 : 0.12;
    this.camera.position.set(0, dist * lift, dist).setLength(dist).add(center);
    this.controls.update();
    this.fitGoal = null;
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode === "molecule" && this.atoms.length) this.fitCamera(this.molRadius, true);
    else if (this.mode === "mechanism" && this.live.size) this.fitCamera(this.mechRadius(), true);
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.controls.dispose();
    this.clearMechanism();
    this.molLabels.children.forEach((s) => (s as THREE.Sprite).material.dispose());
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelsEl.remove();
  }
}
