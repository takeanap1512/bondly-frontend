import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type { AtomData, BondData } from "./types";

export type MolStyle = "ballstick" | "spacefill" | "stick";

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

const STICK_R = 0.13;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export class MoleculeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  private controls: OrbitControls;
  private root = new THREE.Group(); // nhóm xuất ra .glb
  private labels = new THREE.Group();
  private ro: ResizeObserver;
  private sphereGeo = new THREE.SphereGeometry(1, 36, 24);
  private cylGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
  private materials = new Map<string, THREE.MeshPhysicalMaterial>();
  private textures: THREE.Texture[] = [];

  private atoms: AtomData[] = [];
  private bonds: BondData[] = [];
  private style: MolStyle = "ballstick";
  private showLabels = false;
  private radius = 3;
  private appear = 1;
  private disposed = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 7, 6);
    this.scene.add(key);

    this.scene.add(this.root, this.labels);
    this.camera.position.set(0, 0, 10);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.enablePan = false;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    let last = performance.now();
    this.renderer.setAnimationLoop((t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (this.appear < 1) {
        this.appear = Math.min(1, this.appear + dt / 0.45);
        const e = 1 - Math.pow(1 - this.appear, 3);
        this.root.scale.setScalar(e);
        this.labels.scale.setScalar(e);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  // ---------------------------------------------------------------- API

  setMolecule(atoms: AtomData[], bonds: BondData[]) {
    // dời trọng tâm về gốc tọa độ để xoay quanh giữa phân tử
    const n = Math.max(1, atoms.length);
    const c = atoms.reduce((s, a) => s.add(new THREE.Vector3(a.x, a.y, a.z)), new THREE.Vector3()).divideScalar(n);
    this.atoms = atoms.map((a) => ({ el: a.el, x: a.x - c.x, y: a.y - c.y, z: a.z - c.z }));
    this.bonds = bonds;
    this.radius = Math.max(1.5, ...this.atoms.map((a) => Math.hypot(a.x, a.y, a.z) + vdwOf(a.el) * 0.6));
    this.rebuild();
    this.fitCamera();
    this.appear = 0;
    this.root.scale.setScalar(0.001);
    this.labels.scale.setScalar(0.001);
  }

  setStyle(style: MolStyle) {
    if (style === this.style) return;
    this.style = style;
    this.rebuild();
  }

  setLabels(on: boolean) {
    this.showLabels = on;
    this.labels.visible = on;
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
  }

  resetView() {
    this.fitCamera();
  }

  /** Xuất mô hình hiện tại thành file .glb (nhị phân). */
  async exportGLB(): Promise<Blob> {
    const wasVisible = this.labels.visible;
    this.labels.visible = false; // GLTF không hỗ trợ sprite
    const prev = this.root.scale.clone();
    this.root.scale.setScalar(1);
    try {
      const buf = (await new GLTFExporter().parseAsync(this.root, { binary: true, onlyVisible: true })) as ArrayBuffer;
      return new Blob([buf], { type: "model/gltf-binary" });
    } finally {
      this.root.scale.copy(prev);
      this.labels.visible = wasVisible;
    }
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.controls.dispose();
    this.clearGroups();
    this.sphereGeo.dispose();
    this.cylGeo.dispose();
    this.materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------- dựng hình

  private material(el: string) {
    let m = this.materials.get(el);
    if (!m) {
      m = new THREE.MeshPhysicalMaterial({ color: colorOf(el), roughness: 0.32, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.25 });
      this.materials.set(el, m);
    }
    return m;
  }

  private clearGroups() {
    this.root.clear();
    this.labels.children.forEach((s) => (s as THREE.Sprite).material.dispose());
    this.labels.clear();
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
  }

  private atomRadius(el: string): number {
    if (this.style === "spacefill") return vdwOf(el);
    if (this.style === "stick") return STICK_R;
    return Math.max(0.25, vdwOf(el) * 0.24);
  }

  private rebuild() {
    if (this.disposed) return;
    this.clearGroups();
    const { atoms, bonds, style } = this;
    const pos = atoms.map((a) => new THREE.Vector3(a.x, a.y, a.z));

    for (let i = 0; i < atoms.length; i++) {
      const m = new THREE.Mesh(this.sphereGeo, this.material(atoms[i].el));
      m.position.copy(pos[i]);
      m.scale.setScalar(this.atomRadius(atoms[i].el));
      m.name = `${atoms[i].el}${i + 1}`;
      this.root.add(m);
    }

    if (style !== "spacefill") {
      const neighbors = atoms.map(() => [] as number[]);
      bonds.forEach((b) => {
        neighbors[b.a].push(b.b);
        neighbors[b.b].push(b.a);
      });
      for (const b of bonds) this.addBond(b, pos, neighbors);
    }

    // nhãn nguyên tố
    for (let i = 0; i < atoms.length; i++) {
      const s = this.labelSprite(atoms[i].el);
      s.position.copy(pos[i]);
      const size = Math.max(0.45, this.atomRadius(atoms[i].el) * 1.25);
      s.scale.set(size, size, 1);
      this.labels.add(s);
    }
    this.labels.visible = this.showLabels;
  }

  private addBond(b: BondData, pos: THREE.Vector3[], neighbors: number[][]) {
    const A = pos[b.a];
    const B = pos[b.b];
    const dir = B.clone().sub(A);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);

    // vector vuông góc: ưu tiên mặt phẳng chứa một nguyên tử lân cận để liên kết đôi nằm đúng mặt phẳng phân tử
    let perp = new THREE.Vector3();
    const other = neighbors[b.a].find((n) => n !== b.b) ?? neighbors[b.b].find((n) => n !== b.a);
    if (other !== undefined) perp.crossVectors(dir, pos[other].clone().sub(A));
    if (perp.lengthSq() < 1e-6) perp.crossVectors(dir, Math.abs(dir.y) < 0.9 ? Y_AXIS : new THREE.Vector3(1, 0, 0));
    perp.normalize();

    const stick = this.style === "stick";
    const order = Math.min(3, Math.max(1, b.order));
    const baseR = stick ? STICK_R : 0.1;
    const r = order === 1 ? baseR : order === 2 ? baseR * 0.62 : baseR * 0.52;
    const gap = baseR * (order === 2 ? 1.0 : 1.55);
    const offsets = order === 1 ? [0] : order === 2 ? [-gap, gap] : [-gap, 0, gap];

    const mid = A.clone().add(B).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
    for (const off of offsets) {
      const shift = perp.clone().multiplyScalar(off);
      // mỗi nửa liên kết mang màu của nguyên tử ở đầu đó
      for (const [from, to, atom] of [
        [A, mid, this.atoms[b.a]],
        [mid, B, this.atoms[b.b]],
      ] as const) {
        const seg = new THREE.Mesh(this.cylGeo, this.material(atom.el));
        const l = from.distanceTo(to);
        seg.scale.set(r, l, r);
        seg.position.copy(from.clone().add(to).multiplyScalar(0.5)).add(shift);
        seg.quaternion.copy(q);
        this.root.add(seg);
      }
    }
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

  private fitCamera() {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    const usable = Math.min(vfov, hfov);
    const dist = (this.radius / Math.sin(usable / 2)) * 1.08;
    this.camera.position.set(0, dist * 0.12, dist).setLength(dist);
    this.camera.near = Math.max(0.05, dist / 100);
    this.camera.far = dist * 10;
    this.camera.updateProjectionMatrix();
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = dist * 0.3;
    this.controls.maxDistance = dist * 3;
    this.controls.update();
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.atoms.length) this.fitCamera();
  }
}
