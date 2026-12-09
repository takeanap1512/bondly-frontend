"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { API_URL } from "@/lib/config";
import { elementName } from "@/lib/chemistry";
import { CATEGORIES, LANGS, T, detectLang } from "@/lib/i18n";
import { Stage, colorOf, type MolStyle, type StageMode } from "@/lib/stage";
import type { ChatResponse, ChatTurn, Lang, Mechanism, MoleculeData } from "@/lib/types";

interface Msg {
  role: "user" | "bot";
  text: string;
  molecules?: MoleculeData[];
  mechanism?: Mechanism;
  warnings?: string[];
  error?: boolean;
}

const STYLE_IDS: MolStyle[] = ["ballstick", "stick", "spacefill"];

/** "C8H10N4O2" → C₈H₁₀N₄O₂ bằng thẻ <sub>. */
function Formula({ text }: { text: string }) {
  return <span>{text.split(/(\d+)/).map((part, i) => (i % 2 ? <sub key={i}>{part}</sub> : part))}</span>;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (m: MoleculeData) => `${m.formula || "molecule"}-cid${m.cid}`.replace(/[^\w.-]+/g, "_");

export default function BondlyApp() {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Stage | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [lang, setLang] = useState<Lang>("vi");
  const t = T[lang];
  const [sideOpen, setSideOpen] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // chế độ phân tử
  const [active, setActive] = useState<MoleculeData | null>(null);
  const [tabs, setTabs] = useState<MoleculeData[]>([]);
  const [style, setStyle] = useState<MolStyle>("ballstick");
  const [labels, setLabels] = useState(false);
  const [groups, setGroups] = useState(true);
  const [spin, setSpin] = useState(true);
  const [info, setInfo] = useState(true);
  const [webgl, setWebgl] = useState(true);

  // chế độ cơ chế
  const [mech, setMech] = useState<Mechanism | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<StageMode>("molecule");

  useEffect(() => {
    setLang(detectLang());
    if (window.innerWidth < 1250) setInfo(false);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("bondly-lang", lang);
    } catch {
      /* bỏ qua */
    }
    document.documentElement.lang = lang;
  }, [lang]);

  // khởi tạo cảnh 3D một lần
  useEffect(() => {
    if (!stageRef.current) return;
    try {
      sceneRef.current = new Stage(stageRef.current);
    } catch {
      setWebgl(false);
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (active) sceneRef.current?.setMolecule(active.atoms, active.bonds);
  }, [active]);
  useEffect(() => {
    sceneRef.current?.setStyle(style);
  }, [style]);
  useEffect(() => {
    sceneRef.current?.setLabels(labels);
  }, [labels]);
  useEffect(() => {
    sceneRef.current?.setGroups(groups);
  }, [groups]);
  useEffect(() => {
    sceneRef.current?.setLang(lang);
  }, [lang]);
  useEffect(() => {
    sceneRef.current?.setAutoRotate(spin);
  }, [spin]);
  useEffect(() => {
    sceneRef.current?.setMode(view);
  }, [view]);
  useEffect(() => {
    if (mech && view === "mechanism") sceneRef.current?.goToStep(step);
  }, [mech, step, view]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, loading]);

  // tự chuyển bước khi đang phát: thời gian đọc phụ thuộc độ dài lời giải thích
  useEffect(() => {
    if (!playing || !mech) return;
    const text = mech.steps[step]?.narration ?? "";
    const wait = Math.min(12000, Math.max(4200, 3000 + text.length * 45));
    const id = setTimeout(() => {
      if (step + 1 < mech.steps.length) setStep(step + 1);
      else setPlaying(false);
    }, wait);
    return () => clearTimeout(id);
  }, [playing, step, mech]);

  function openMechanism(m: Mechanism) {
    sceneRef.current?.loadMechanism(m);
    setMech(m);
    setStep(0);
    setView("mechanism");
    setPlaying(true);
  }

  function openMolecules(list: MoleculeData[], pick: MoleculeData, alsoView = true) {
    setTabs(list);
    setActive(pick);
    if (alsoView) setView("molecule");
  }

  async function ask(raw: string, topicId?: string) {
    const query = raw.trim();
    if (!query || loading) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    // lịch sử hội thoại gửi kèm để chatbot hiểu câu hỏi tiếp nối (bỏ qua các thông báo lỗi)
    const history: ChatTurn[] = msgs
      .filter((m) => !m.error && m.text)
      .slice(-10)
      .map((m) => ({ role: m.role === "bot" ? "model" : "user", text: m.text }));

    setInput("");
    setSideOpen(false);
    setTopic(topicId ?? null);
    setLoading(true);
    setPlaying(false);
    setMsgs((m) => [...m, { role: "user", text: query }]);

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history, lang, topic: topicId, shown: tabs.map((x) => x.title) }),
        signal: ctrl.signal,
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ChatResponse> & { error?: string };
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const molecules = data.molecules ?? [];
      const mechanism = data.mechanism;
      setMsgs((m) => [...m, { role: "bot", text: data.reply ?? "", molecules, mechanism, warnings: data.warnings ?? [] }]);
      if (molecules.length) openMolecules(molecules, molecules[0], !mechanism);
      if (mechanism) openMechanism(mechanism);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const msg = e instanceof TypeError ? t.noBackend(API_URL) : e instanceof Error ? e.message : t.genericError;
      setMsgs((m) => [...m, { role: "bot", text: msg, error: true }]);
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const exportGlb = async () => {
    if (!active || !sceneRef.current) return;
    download(await sceneRef.current.exportGLB(), `${fileName(active)}.glb`);
  };
  const exportSdf = () => {
    if (active) download(new Blob([active.sdf], { type: "chemical/x-mdl-sdfile" }), `${fileName(active)}.sdf`);
  };

  const elements = active ? [...new Set(active.atoms.map((a) => a.el))] : [];
  const curStep = mech?.steps[step];
  const atEnd = !!mech && step === mech.steps.length - 1 && !playing;
  const canToggle = !!mech && !!active;

  return (
    <div className="bondly">
      {/* ------------------------------------------------------------ thanh chủ đề */}
      <aside className={`side${sideOpen ? " open" : ""}`}>
        <div className="side-brand">
          <b>Bondly</b>
        </div>
        <nav className="side-nav" aria-label={t.topics}>
          {CATEGORIES.map((c) => (
            <div key={c.id} className="side-cat">
              <h3>{c.label[lang]}</h3>
              {c.topics.map((tp) => (
                <button
                  key={tp.id}
                  className={`side-item${topic === tp.id ? " on" : ""}`}
                  disabled={loading}
                  onClick={() => void ask(tp.label[lang], tp.id)}
                >
                  <i aria-hidden>{tp.icon}</i>
                  <span>{tp.label[lang]}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className="lang" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} className={lang === l.id ? "on" : ""} title={l.name} onClick={() => setLang(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
          <small>Gemini · PubChem</small>
        </div>
      </aside>
      {sideOpen && <div className="side-backdrop" onClick={() => setSideOpen(false)} />}

      {/* ------------------------------------------------------------ chat */}
      <section className="chem-chat">
        <header className="chem-head">
          <div>
            <h1>Bondly</h1>
            <p>{t.tagline}</p>
          </div>
          <button className="pill small menu-btn" onClick={() => setSideOpen(true)}>
            {t.menu}
          </button>
        </header>

        <div className="chem-log">
          {msgs.length === 0 && (
            <div className="chem-empty">
              <p>{t.emptyHint}</p>
              <div className="chips">
                {t.suggestions.map((s) => (
                  <button key={s} className="chip" onClick={() => void ask(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {msgs.map((m, i) => (
            <div key={i} className={`bubble ${m.role}${m.error ? " err" : ""}`}>
              {m.text && <p>{m.text}</p>}
              {m.mechanism && (
                <button
                  className={`mol-card mech${mech === m.mechanism ? " on" : ""}`}
                  onClick={() => {
                    if (mech === m.mechanism) setView("mechanism");
                    else openMechanism(m.mechanism!);
                  }}
                >
                  <b aria-hidden>▶</b>
                  <span>{m.mechanism.title || t.viewMechanism}</span>
                  <em>{t.mechCard(m.mechanism.steps.length)}</em>
                </button>
              )}
              {m.molecules?.map((mol) => (
                <button
                  key={mol.cid}
                  className={`mol-card${view === "molecule" && active?.cid === mol.cid ? " on" : ""}`}
                  onClick={() => openMolecules(m.molecules ?? [], mol)}
                >
                  <b>
                    <Formula text={mol.formula} />
                  </b>
                  <span>{mol.nameVi || mol.title}</span>
                  <em>{t.atomsCount(mol.atoms.length)}</em>
                </button>
              ))}
              {m.warnings?.map((w, j) => (
                <p key={j} className="warn">
                  {w}
                </p>
              ))}
            </div>
          ))}

          {loading && (
            <div className="bubble bot">
              <span className="dots" title={t.thinking}>
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form className="ask" onSubmit={onSubmit}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.placeholder} maxLength={500} autoFocus />
          <button className="send" type="submit" disabled={loading || !input.trim()} aria-label={t.send}>
            ↑
          </button>
        </form>
      </section>

      {/* ---------------------------------------------------------- khung 3D */}
      <section className="chem-view">
        <div className="chem-stage" ref={stageRef} />
        {!webgl && <div className="error chem-float">{t.noWebgl}</div>}

        {!active && !mech && webgl && (
          <div className="chem-placeholder">
            <div className="atoms" aria-hidden>
              <i />
              <i />
              <i />
            </div>
            <p>{t.placeholderStage}</p>
          </div>
        )}

        {/* chuyển giữa cơ chế và phân tử */}
        {canToggle && (
          <div className="chem-tabs view-toggle">
            <button className={`pill small${view === "mechanism" ? " dark" : ""}`} onClick={() => setView("mechanism")}>
              {t.viewMechanism}
            </button>
            <button className={`pill small${view === "molecule" ? " dark" : ""}`} onClick={() => setView("molecule")}>
              {t.viewMolecule}
            </button>
          </div>
        )}

        {/* ---------- chế độ cơ chế ---------- */}
        {view === "mechanism" && mech && curStep && (
          <div className="player">
            <div className="caption">
              <div className="caption-head">
                <span className="caption-step">{t.step(step + 1, mech.steps.length)}</span>
                <b>{curStep.title}</b>
              </div>
              <p>{curStep.narration}</p>
            </div>
            <div className="timeline">
              <button
                className="icon-btn"
                aria-label={t.prev}
                title={t.prev}
                disabled={step === 0}
                onClick={() => {
                  setPlaying(false);
                  setStep(step - 1);
                }}
              >
                ◀
              </button>
              <button
                className="icon-btn play"
                aria-label={playing ? t.pause : atEnd ? t.replay : t.play}
                title={playing ? t.pause : atEnd ? t.replay : t.play}
                onClick={() => {
                  if (atEnd) setStep(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? "❚❚" : atEnd ? "↺" : "▶"}
              </button>
              <button
                className="icon-btn"
                aria-label={t.next}
                title={t.next}
                disabled={step >= mech.steps.length - 1}
                onClick={() => {
                  setPlaying(false);
                  setStep(step + 1);
                }}
              >
                ▶
              </button>
              <div className="steps">
                {mech.steps.map((s, i) => (
                  <button
                    key={i}
                    className={`step${i === step ? " on" : ""}${i < step ? " done" : ""}`}
                    title={s.title}
                    onClick={() => {
                      setPlaying(false);
                      setStep(i);
                    }}
                  >
                    <b>{i + 1}</b>
                    <span>{s.title}</span>
                  </button>
                ))}
              </div>
              <button className={`pill small${groups ? " dark" : ""}`} onClick={() => setGroups((v) => !v)}>
                {t.groups}
              </button>
              <button className="pill small" onClick={() => sceneRef.current?.resetView()}>
                {t.resetView}
              </button>
            </div>
            <p className="stage-hint">{t.tapAtomHint}</p>
          </div>
        )}

        {/* ---------- chế độ phân tử ---------- */}
        {view === "molecule" && active && (
          <>
            {tabs.length > 1 && (
              <div className="chem-tabs mol-tabs">
                {tabs.map((tb) => (
                  <button key={tb.cid} className={`pill small${active.cid === tb.cid ? " dark" : ""}`} onClick={() => setActive(tb)}>
                    <Formula text={tb.formula} />
                  </button>
                ))}
              </div>
            )}

            {info && (
              <aside className="chem-info">
                <h2>{active.nameVi || active.title}</h2>
                <div className="formula">
                  <Formula text={active.formula} />
                  <small>{active.title}</small>
                </div>
                {active.note && <p className="note">{active.note}</p>}
                <dl>
                  <dt>{t.molarMass}</dt>
                  <dd>{active.weight} g/mol</dd>
                  <dt>{t.atomsBonds}</dt>
                  <dd>
                    {active.atoms.length} / {active.bonds.length}
                  </dd>
                  {active.iupac && (
                    <>
                      <dt>{t.iupac}</dt>
                      <dd>{active.iupac}</dd>
                    </>
                  )}
                  {active.smiles && (
                    <>
                      <dt>{t.smiles}</dt>
                      <dd className="mono">{active.smiles}</dd>
                    </>
                  )}
                </dl>
                <div className="legend">
                  {elements.map((el) => (
                    <span key={el}>
                      <i style={{ background: colorOf(el) }} />
                      {el} <small>{elementName(el, lang).name}</small>
                    </span>
                  ))}
                </div>
                {active.dimension === "2d" && <p className="warn">{t.flat2d}</p>}
                <p className="src">
                  {t.structure}:{" "}
                  {active.cid > 0 ? (
                    <a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${active.cid}`} target="_blank" rel="noreferrer">
                      PubChem CID {active.cid}
                    </a>
                  ) : (
                    <a href="https://cactus.nci.nih.gov/chemical/structure" target="_blank" rel="noreferrer">
                      NCI CADD
                    </a>
                  )}
                </p>
              </aside>
            )}

            <div className="chem-tools">
              <div className="seg">
                {STYLE_IDS.map((id) => (
                  <button key={id} className={style === id ? "on" : ""} onClick={() => setStyle(id)}>
                    {t.styles[id]}
                  </button>
                ))}
              </div>
              <button className={`pill small${groups ? " dark" : ""}`} onClick={() => setGroups((v) => !v)}>
                {t.groups}
              </button>
              <button className={`pill small${labels ? " dark" : ""}`} onClick={() => setLabels((v) => !v)}>
                {t.labels}
              </button>
              <button className={`pill small${spin ? " dark" : ""}`} onClick={() => setSpin((v) => !v)}>
                {t.spin}
              </button>
              <button className="pill small" onClick={() => sceneRef.current?.resetView()}>
                {t.resetView}
              </button>
              <button className={`pill small${info ? " dark" : ""}`} onClick={() => setInfo((v) => !v)}>
                {t.info}
              </button>
              <span className="grow" />
              <button className="pill small" onClick={() => void exportGlb()}>
                {t.dlGlb}
              </button>
              <button className="pill small" onClick={exportSdf}>
                {t.dlSdf}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
