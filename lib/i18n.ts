import type { Lang } from "./types";

export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "vi", label: "VI", name: "Tiếng Việt" },
  { id: "en", label: "EN", name: "English" },
  { id: "fr", label: "FR", name: "Français" },
];

type L3 = Record<Lang, string>;

export interface Topic {
  id: string; // trùng khóa trong backend/src/topics.ts
  icon: string;
  label: L3;
}

export interface Category {
  id: string;
  label: L3;
  topics: Topic[];
}

export const CATEGORIES: Category[] = [
  {
    id: "organic",
    label: { vi: "Hóa hữu cơ", en: "Organic chemistry", fr: "Chimie organique" },
    topics: [
      { id: "sn2", icon: "↔", label: { vi: "Thế nucleophile SN2", en: "SN2 nucleophilic substitution", fr: "Substitution nucléophile SN2" } },
      { id: "carbonyl", icon: "C=O", label: { vi: "Cộng nucleophile vào carbonyl", en: "Nucleophilic addition to carbonyl", fr: "Addition nucléophile sur le carbonyle" } },
      { id: "methane", icon: "⬡", label: { vi: "Hình học phân tử methane", en: "Methane molecular geometry", fr: "Géométrie moléculaire du méthane" } },
    ],
  },
  {
    id: "biochem",
    label: { vi: "Hóa sinh", en: "Biochemistry", fr: "Biochimie" },
    topics: [{ id: "enzyme", icon: "◒", label: { vi: "Xúc tác enzyme", en: "Enzyme catalysis", fr: "Catalyse enzymatique" } }],
  },
  {
    id: "neuro",
    label: { vi: "Neuroscience", en: "Neuroscience", fr: "Neurosciences" },
    topics: [{ id: "synapse", icon: "⚡", label: { vi: "Dẫn truyền qua synapse", en: "Synaptic transmission", fr: "Transmission synaptique" } }],
  },
  {
    id: "pharma",
    label: { vi: "Dược lý", en: "Pharmacology", fr: "Pharmacologie" },
    topics: [{ id: "agonist", icon: "⊕", label: { vi: "Chủ vận và đối kháng", en: "Agonists and antagonists", fr: "Agonistes et antagonistes" } }],
  },
  {
    id: "biotech",
    label: { vi: "Công nghệ sinh học", en: "Biotechnology", fr: "Biotechnologie" },
    topics: [{ id: "pcr", icon: "≈", label: { vi: "Chu trình PCR", en: "PCR cycle", fr: "Cycle de PCR" } }],
  },
];

export interface Strings {
  tagline: string;
  topics: string;
  emptyHint: string;
  placeholder: string;
  send: string;
  thinking: string;
  suggestions: string[];
  viewMolecule: string;
  viewMechanism: string;
  mechCard: (n: number) => string;
  atomsCount: (n: number) => string;
  placeholderStage: string;
  molarMass: string;
  atomsBonds: string;
  iupac: string;
  smiles: string;
  structure: string;
  flat2d: string;
  styles: { ballstick: string; stick: string; spacefill: string };
  labels: string;
  groups: string;
  tapAtomHint: string;
  spin: string;
  resetView: string;
  info: string;
  dlGlb: string;
  dlSdf: string;
  prev: string;
  next: string;
  play: string;
  pause: string;
  replay: string;
  step: (i: number, n: number) => string;
  noBackend: (url: string) => string;
  genericError: string;
  noWebgl: string;
  menu: string;
}

export const T: Record<Lang, Strings> = {
  vi: {
    tagline: "Hóa học sự sống: hỏi, xem mô hình 3D và cơ chế từng bước.",
    topics: "Chủ đề",
    emptyHint: "Chọn một chủ đề bên trái, hoặc hỏi bằng tiếng Việt, English, Français:",
    placeholder: "Hỏi về ATP, insulin, vitamin C, SN2…",
    send: "Gửi",
    thinking: "Đang dựng…",
    suggestions: ["ATP lưu năng lượng như thế nào?", "Glucose và fructose khác nhau ở đâu?", "Dopamine", "Why is cholesterol important in membranes?", "Comment fonctionne l'aspirine ?", "Adenine và guanine"],
    viewMolecule: "Phân tử",
    viewMechanism: "Cơ chế",
    mechCard: (n) => `Cơ chế ${n} bước`,
    atomsCount: (n) => `${n} nguyên tử`,
    placeholderStage: "Mô hình phân tử sẽ hiện ở đây",
    molarMass: "Khối lượng mol",
    atomsBonds: "Số nguyên tử / liên kết",
    iupac: "Tên IUPAC",
    smiles: "SMILES",
    structure: "Cấu trúc",
    flat2d: "PubChem chưa có cấu dạng 3D, mô hình nằm phẳng.",
    styles: { ballstick: "Bi & que", stick: "Que", spacefill: "Đặc" },
    labels: "Nhãn",
    groups: "Nhóm chức",
    tapAtomHint: "Bấm vào một nguyên tử để xem tên",
    spin: "Tự xoay",
    resetView: "Đặt lại góc nhìn",
    info: "Thông tin",
    dlGlb: "Tải .glb",
    dlSdf: "Tải .sdf",
    prev: "Bước trước",
    next: "Bước sau",
    play: "Phát",
    pause: "Tạm dừng",
    replay: "Xem lại",
    step: (i, n) => `Bước ${i} / ${n}`,
    noBackend: (url) => `Không kết nối được backend (${url}). Bạn đã chạy backend chưa?`,
    genericError: "Có lỗi xảy ra.",
    noWebgl: "Trình duyệt không hỗ trợ WebGL nên không thể dựng 3D.",
    menu: "Chủ đề",
  },
  en: {
    tagline: "The chemistry of life: ask, see 3D models and step-by-step mechanisms.",
    topics: "Topics",
    emptyHint: "Pick a topic on the left, or ask in English, Français, Tiếng Việt:",
    placeholder: "Ask about ATP, insulin, vitamin C, SN2…",
    send: "Send",
    thinking: "Building…",
    suggestions: ["How does ATP store energy?", "How do glucose and fructose differ?", "Dopamine", "Why is cholesterol important in membranes?", "How does aspirin work?", "Adenine and guanine"],
    viewMolecule: "Molecule",
    viewMechanism: "Mechanism",
    mechCard: (n) => `${n}-step mechanism`,
    atomsCount: (n) => `${n} atoms`,
    placeholderStage: "The molecular model will appear here",
    molarMass: "Molar mass",
    atomsBonds: "Atoms / bonds",
    iupac: "IUPAC name",
    smiles: "SMILES",
    structure: "Structure",
    flat2d: "PubChem has no 3D conformer, so the model is flat.",
    styles: { ballstick: "Ball & stick", stick: "Stick", spacefill: "Space-fill" },
    labels: "Labels",
    groups: "Functional groups",
    tapAtomHint: "Click an atom to see its name",
    spin: "Auto-rotate",
    resetView: "Reset view",
    info: "Info",
    dlGlb: "Get .glb",
    dlSdf: "Get .sdf",
    prev: "Previous step",
    next: "Next step",
    play: "Play",
    pause: "Pause",
    replay: "Replay",
    step: (i, n) => `Step ${i} / ${n}`,
    noBackend: (url) => `Cannot reach the backend (${url}). Is it running?`,
    genericError: "Something went wrong.",
    noWebgl: "This browser does not support WebGL, so 3D cannot be shown.",
    menu: "Topics",
  },
  fr: {
    tagline: "La chimie du vivant : posez une question, voyez le modèle 3D et le mécanisme pas à pas.",
    topics: "Thèmes",
    emptyHint: "Choisissez un thème à gauche, ou posez votre question en français, English, Tiếng Việt :",
    placeholder: "Posez une question sur l'ATP, l'insuline, la vitamine C, le SN2…",
    send: "Envoyer",
    thinking: "Construction…",
    suggestions: ["Comment l'ATP stocke-t-il l'énergie ?", "Quelle différence entre glucose et fructose ?", "Dopamine", "Pourquoi le cholestérol est-il important dans les membranes ?", "Comment fonctionne l'aspirine ?", "Adénine et guanine"],
    viewMolecule: "Molécule",
    viewMechanism: "Mécanisme",
    mechCard: (n) => `Mécanisme en ${n} étapes`,
    atomsCount: (n) => `${n} atomes`,
    placeholderStage: "Le modèle moléculaire apparaîtra ici",
    molarMass: "Masse molaire",
    atomsBonds: "Atomes / liaisons",
    iupac: "Nom IUPAC",
    smiles: "SMILES",
    structure: "Structure",
    flat2d: "PubChem n'a pas de conformère 3D, le modèle est donc plat.",
    styles: { ballstick: "Boules et bâtons", stick: "Bâtons", spacefill: "Compact" },
    labels: "Étiquettes",
    groups: "Groupes fonctionnels",
    tapAtomHint: "Cliquez sur un atome pour voir son nom",
    spin: "Rotation auto",
    resetView: "Réinitialiser la vue",
    info: "Infos",
    dlGlb: "Télécharger .glb",
    dlSdf: "Télécharger .sdf",
    prev: "Étape précédente",
    next: "Étape suivante",
    play: "Lecture",
    pause: "Pause",
    replay: "Revoir",
    step: (i, n) => `Étape ${i} / ${n}`,
    noBackend: (url) => `Impossible de joindre le backend (${url}). Est-il lancé ?`,
    genericError: "Une erreur est survenue.",
    noWebgl: "Ce navigateur ne gère pas WebGL : impossible d'afficher la 3D.",
    menu: "Thèmes",
  },
};

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem("bondly-lang");
    if (saved === "vi" || saved === "en" || saved === "fr") return saved;
  } catch {
    /* localStorage bị chặn */
  }
  const nav = (navigator.language || "vi").toLowerCase();
  return nav.startsWith("fr") ? "fr" : nav.startsWith("en") ? "en" : "vi";
}
