// Kiến thức hóa học dùng cho khung 3D: tên nguyên tố (VI/EN/FR) và nhận diện nhóm chức từ đồ thị nguyên tử.
import type { AtomData, BondData, Lang } from "./types";

type Names = { z: number; vi: string; en: string; fr: string };

const E = (z: number, vi: string, en: string, fr: string): Names => ({ z, vi, en, fr });

export const ELEMENTS: Record<string, Names> = {
  H: E(1, "Hydro", "Hydrogen", "Hydrogène"),
  He: E(2, "Heli", "Helium", "Hélium"),
  Li: E(3, "Liti", "Lithium", "Lithium"),
  B: E(5, "Bo", "Boron", "Bore"),
  C: E(6, "Cacbon", "Carbon", "Carbone"),
  N: E(7, "Nitơ", "Nitrogen", "Azote"),
  O: E(8, "Oxy", "Oxygen", "Oxygène"),
  F: E(9, "Flo", "Fluorine", "Fluor"),
  Na: E(11, "Natri", "Sodium", "Sodium"),
  Mg: E(12, "Magie", "Magnesium", "Magnésium"),
  Al: E(13, "Nhôm", "Aluminium", "Aluminium"),
  Si: E(14, "Silic", "Silicon", "Silicium"),
  P: E(15, "Photpho", "Phosphorus", "Phosphore"),
  S: E(16, "Lưu huỳnh", "Sulfur", "Soufre"),
  Cl: E(17, "Clo", "Chlorine", "Chlore"),
  K: E(19, "Kali", "Potassium", "Potassium"),
  Ca: E(20, "Canxi", "Calcium", "Calcium"),
  Mn: E(25, "Mangan", "Manganese", "Manganèse"),
  Fe: E(26, "Sắt", "Iron", "Fer"),
  Co: E(27, "Coban", "Cobalt", "Cobalt"),
  Ni: E(28, "Niken", "Nickel", "Nickel"),
  Cu: E(29, "Đồng", "Copper", "Cuivre"),
  Zn: E(30, "Kẽm", "Zinc", "Zinc"),
  Se: E(34, "Selen", "Selenium", "Sélénium"),
  Br: E(35, "Brom", "Bromine", "Brome"),
  Mo: E(42, "Molypden", "Molybdenum", "Molybdène"),
  I: E(53, "Iot", "Iodine", "Iode"),
};

export function elementName(el: string, lang: Lang): { name: string; z?: number } {
  const e = ELEMENTS[el];
  return e ? { name: e[lang], z: e.z } : { name: el };
}

// ------------------------------------------------------------------ nhóm chức

export interface FGroup {
  key: string; // khóa tên nhóm, dùng tra GROUP_NAMES
  label: string; // chữ hiển thị trên mô hình, ví dụ "NH₂"
  anchor: number; // nguyên tử đặt nhãn
  atoms: number[]; // mọi nguyên tử thuộc nhóm (kể cả H gắn vào)
}

const GROUP_NAMES: Record<string, Record<Lang, string>> = {
  carboxyl: { vi: "Nhóm carboxyl", en: "Carboxyl group", fr: "Groupe carboxyle" },
  carboxylate: { vi: "Nhóm carboxylat (đã mất H⁺)", en: "Carboxylate (deprotonated)", fr: "Carboxylate (déprotoné)" },
  amide: { vi: "Liên kết amid (liên kết peptide)", en: "Amide (peptide bond)", fr: "Amide (liaison peptidique)" },
  ester: { vi: "Nhóm este", en: "Ester group", fr: "Groupe ester" },
  amine1: { vi: "Nhóm amin bậc 1", en: "Primary amine", fr: "Amine primaire" },
  amine2: { vi: "Nhóm amin bậc 2", en: "Secondary amine", fr: "Amine secondaire" },
  ammonium: { vi: "Nhóm amoni (mang điện +)", en: "Ammonium (positively charged)", fr: "Ammonium (chargé +)" },
  hydroxyl: { vi: "Nhóm hydroxyl", en: "Hydroxyl group", fr: "Groupe hydroxyle" },
  thiol: { vi: "Nhóm thiol (sulfhydryl)", en: "Thiol (sulfhydryl) group", fr: "Groupe thiol (sulfhydryle)" },
  disulfide: { vi: "Cầu disulfide", en: "Disulfide bridge", fr: "Pont disulfure" },
  aldehyde: { vi: "Nhóm aldehyde", en: "Aldehyde group", fr: "Groupe aldéhyde" },
  ketone: { vi: "Nhóm ketone", en: "Ketone group", fr: "Groupe cétone" },
  carbonyl: { vi: "Nhóm carbonyl", en: "Carbonyl group", fr: "Groupe carbonyle" },
  ether: { vi: "Liên kết ether", en: "Ether linkage", fr: "Liaison éther" },
  phosphate: { vi: "Nhóm phosphate", en: "Phosphate group", fr: "Groupe phosphate" },
  anhydride: { vi: "Liên kết phosphoanhydride", en: "Phosphoanhydride bond", fr: "Liaison phosphoanhydride" },
  sulfonate: { vi: "Nhóm sulfat/sulfonat", en: "Sulfate/sulfonate group", fr: "Groupe sulfate/sulfonate" },
  nitro: { vi: "Nhóm nitro", en: "Nitro group", fr: "Groupe nitro" },
  nitrile: { vi: "Nhóm nitrile", en: "Nitrile group", fr: "Groupe nitrile" },
  halide: { vi: "Nguyên tử halogen", en: "Halogen atom", fr: "Atome d'halogène" },
};

export const groupName = (key: string, lang: Lang) => GROUP_NAMES[key]?.[lang] ?? key;

const VALENCE: Record<string, number> = { C: 4, N: 3, O: 2, S: 2, B: 3 };
const HALOGENS = new Set(["F", "Cl", "Br", "I"]);

/**
 * Nhận diện nhóm chức từ nguyên tử và liên kết. PubChem 3D có sẵn H; bản 2D thường thiếu H nên số H được suy ra từ hóa trị.
 * Mỗi nguyên tử chỉ làm "mỏ neo" cho một nhóm; kết quả xếp theo mức quan trọng và giới hạn `max`.
 */
export function detectGroups(atoms: AtomData[], bonds: BondData[], max = 12): FGroup[] {
  const n = atoms.length;
  const el = (i: number) => atoms[i].el;
  const nbr: { j: number; order: number }[][] = atoms.map(() => []);
  for (const b of bonds) {
    nbr[b.a].push({ j: b.b, order: b.order });
    nbr[b.b].push({ j: b.a, order: b.order });
  }
  const heavy = atoms.filter((a) => a.el !== "H").length;
  if (heavy < 2) return [];

  const explicitH = atoms.some((a) => a.el === "H");
  const heavyN = (i: number) => nbr[i].filter((x) => el(x.j) !== "H");
  const hAtoms = (i: number) => nbr[i].filter((x) => el(x.j) === "H").map((x) => x.j);
  const hCount = (i: number) => {
    if (explicitH) return hAtoms(i).length;
    const valence = VALENCE[el(i)];
    if (!valence) return 0;
    return Math.max(0, valence - nbr[i].reduce((s, x) => s + x.order, 0));
  };
  const orderSum = (i: number) => nbr[i].reduce((s, x) => s + x.order, 0);
  const dbO = (c: number) => nbr[c].find((x) => el(x.j) === "O" && x.order === 2)?.j;

  const out: FGroup[] = [];
  const used = new Set<number>(); // nguyên tử đã làm mỏ neo
  const claimed = new Set<number>(); // nguyên tử đã thuộc nhóm ưu tiên cao hơn (tránh gán lặp O/N của COOH, amid...)

  const push = (key: string, label: string, anchor: number, members: number[]) => {
    if (used.has(anchor)) return;
    used.add(anchor);
    const all = new Set<number>();
    for (const m of [anchor, ...members]) {
      all.add(m);
      for (const h of hAtoms(m)) all.add(h);
    }
    all.forEach((m) => claimed.add(m));
    out.push({ key, label, anchor, atoms: [...all] });
  };

  // 1. Phosphoanhydride P–O–P, rồi nhóm phosphate
  for (let o = 0; o < n; o++) {
    if (el(o) !== "O") continue;
    const ps = nbr[o].filter((x) => el(x.j) === "P");
    if (ps.length === 2) push("anhydride", "P–O–P", o, ps.map((p) => p.j));
  }
  for (let p = 0; p < n; p++) {
    if (el(p) !== "P") continue;
    const os = nbr[p].filter((x) => el(x.j) === "O");
    if (os.length >= 3) push("phosphate", os.length >= 4 ? "PO₄" : "PO₃", p, os.map((x) => x.j));
  }
  // 2. Sulfat/sulfonat
  for (let s = 0; s < n; s++) {
    if (el(s) !== "S") continue;
    const os = nbr[s].filter((x) => el(x.j) === "O");
    if (os.length >= 3) push("sulfonate", os.length >= 4 ? "SO₄" : "SO₃", s, os.map((x) => x.j));
  }
  // 3. Nitro
  for (let i = 0; i < n; i++) {
    if (el(i) !== "N") continue;
    const os = nbr[i].filter((x) => el(x.j) === "O");
    if (os.length === 2 && heavyN(i).length === 3) push("nitro", "NO₂", i, os.map((x) => x.j));
  }

  // 4. Nhóm có C=O: carboxyl, este, amid, aldehyde, ketone
  for (let c = 0; c < n; c++) {
    if (el(c) !== "C") continue;
    const o2 = dbO(c);
    if (o2 === undefined) continue;
    const others = nbr[c].filter((x) => x.j !== o2 && el(x.j) !== "H");
    const oSingle = others.find((x) => el(x.j) === "O" && x.order === 1);
    const nSingle = others.find((x) => el(x.j) === "N" && x.order === 1);
    if (oSingle) {
      const o1 = oSingle.j;
      const oHeavy = heavyN(o1).filter((x) => x.j !== c);
      if (oHeavy.length === 0) {
        // O đầu mạch: có H -> COOH, không có H -> COO⁻
        const acid = hCount(o1) > 0;
        push(acid ? "carboxyl" : "carboxylate", acid ? "COOH" : "COO⁻", c, [o2, o1]);
      } else if (oHeavy.every((x) => el(x.j) === "C")) {
        push("ester", "COOR", c, [o2, o1]);
      }
    } else if (nSingle) {
      const k = hCount(nSingle.j);
      push("amide", k >= 2 ? "CONH₂" : k === 1 ? "CONH" : "CON", c, [o2, nSingle.j]);
    } else {
      const cs = others.filter((x) => el(x.j) === "C");
      if (hCount(c) > 0 && cs.length <= 1) push("aldehyde", "CHO", c, [o2]);
      else if (cs.length === 2) push("ketone", "C=O", c, [o2]);
      else push("carbonyl", "C=O", c, [o2]);
    }
  }

  // 5. Nitrile
  for (const b of bonds) {
    const [a, c] = [b.a, b.b];
    if (b.order === 3 && ((el(a) === "C" && el(c) === "N") || (el(a) === "N" && el(c) === "C"))) {
      push("nitrile", "C≡N", el(a) === "C" ? a : c, [a, c]);
    }
  }

  // 6. Amin / amoni (N chưa thuộc amid hay nitro)
  for (let i = 0; i < n; i++) {
    if (el(i) !== "N" || claimed.has(i)) continue;
    const deg = nbr[i].length + (explicitH ? 0 : hCount(i));
    const allSingle = nbr[i].every((x) => x.order === 1);
    if (!allSingle) continue;
    const k = hCount(i);
    if (deg >= 4) {
      push("ammonium", k >= 3 ? "NH₃⁺" : k === 2 ? "NH₂⁺" : k === 1 ? "NH⁺" : "N⁺", i, []);
    } else if (k === 2) push("amine1", "NH₂", i, []);
    else if (k === 1 && heavyN(i).length === 2) push("amine2", "NH", i, []);
  }

  // 7. Hydroxyl, thiol, disulfide, ether
  for (let i = 0; i < n; i++) {
    if (claimed.has(i)) continue;
    if (el(i) === "O" && orderSum(i) + (explicitH ? 0 : hCount(i)) <= 2) {
      const hv = heavyN(i);
      if (hCount(i) > 0 && hv.length === 1 && el(hv[0].j) === "C") push("hydroxyl", "OH", i, []);
      else if (hCount(i) === 0 && hv.length === 2 && hv.every((x) => el(x.j) === "C" && x.order === 1)) push("ether", "C–O–C", i, []);
    } else if (el(i) === "S") {
      const hv = heavyN(i);
      if (hCount(i) > 0 && hv.length === 1) push("thiol", "SH", i, []);
      else if (hv.length === 2 && hv.some((x) => el(x.j) === "S")) {
        const other = hv.find((x) => el(x.j) === "S")!.j;
        if (i < other) push("disulfide", "S–S", i, [other]);
      }
    }
  }

  // 8. Halogen
  for (let i = 0; i < n; i++) {
    if (HALOGENS.has(el(i)) && heavyN(i).length === 1) push("halide", el(i), i, []);
  }

  // thứ tự hiển thị: nhóm đặc trưng sinh học trước; cắt bớt nếu quá nhiều để mô hình không bị che
  const rank: Record<string, number> = {
    anhydride: 0, phosphate: 1, sulfonate: 1, nitro: 2, carboxyl: 3, carboxylate: 3, amide: 4, ester: 4,
    amine1: 5, ammonium: 5, amine2: 6, thiol: 6, disulfide: 6, hydroxyl: 7, aldehyde: 7, ketone: 7, carbonyl: 8,
    nitrile: 8, ether: 9, halide: 9,
  };
  return out.sort((a, b) => (rank[a.key] ?? 10) - (rank[b.key] ?? 10)).slice(0, max);
}
