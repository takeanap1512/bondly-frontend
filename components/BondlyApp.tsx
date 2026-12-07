"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { API_URL } from "@/lib/config";
import { MoleculeScene, colorOf, type MolStyle } from "@/lib/molecule";
import type { ChatResponse, ChatTurn, MoleculeData } from "@/lib/types";

interface Msg {
  role: "user" | "bot";
  text: string;
  molecules?: MoleculeData[];
  warnings?: string[];
  error?: boolean;
}

const SUGGESTIONS = [
  "ATP lưu năng lượng như thế nào?",
  "Glucose và fructose khác nhau ở đâu?",
  "Dopamine",
  "Vì sao cholesterol quan trọng với màng tế bào?",
  "Cấu tạo của axit amin glycine",
  "Adenine và guanine",
];

const STYLES: { id: MolStyle; label: string }[] = [
  { id: "ballstick", label: "Bi & que" },
  { id: "stick", label: "Que" },
  { id: "spacefill", label: "Đặc" },
];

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
  const sceneRef = useRef<MoleculeScene | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<MoleculeData | null>(null);
  const [tabs, setTabs] = useState<MoleculeData[]>([]);
  const [style, setStyle] = useState<MolStyle>("ballstick");
  const [labels, setLabels] = useState(false);
  const [spin, setSpin] = useState(true);
  const [webgl, setWebgl] = useState(true);
  const [info, setInfo] = useState(true);

  // màn hình hẹp: ẩn bảng thông tin mặc định để không che phân tử
  useEffect(() => {
    if (window.innerWidth < 1100) setInfo(false);
  }, []);

  // khởi tạo cảnh 3D một lần
  useEffect(() => {
    if (!stageRef.current) return;
    try {
      sceneRef.current = new MoleculeScene(stageRef.current);
    } catch {
      setWebgl(false);
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
      abortRef.current?.abort();
    };
  }, []);

  // đổi phân tử đang xem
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
    sceneRef.current?.setAutoRotate(spin);
  }, [spin]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, loading]);

  async function ask(raw: string) {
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
    setLoading(true);
    setMsgs((m) => [...m, { role: "user", text: query }]);

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history, shown: tabs.map((t) => t.title) }),
        signal: ctrl.signal,
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ChatResponse> & { error?: string };
      if (!res.ok) throw new Error(data.error || `Lỗi máy chủ (${res.status})`);

      const molecules = data.molecules ?? [];
      setMsgs((m) => [...m, { role: "bot", text: data.reply ?? "", molecules, warnings: data.warnings ?? [] }]);
      if (molecules.length) {
        setTabs(molecules);
        setActive(molecules[0]);
      }
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const msg =
        e instanceof TypeError
          ? `Không kết nối được backend (${API_URL}). Bạn đã chạy backend chưa?`
          : e instanceof Error
            ? e.message
            : "Có lỗi xảy ra.";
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

  return (
    <div className="chem">
      {/* ------------------------------------------------------------ chat */}
      <section className="chem-chat">
        <header className="chem-head">
          <div>
            <h1>Bondly</h1>
            <p>Trợ lý hóa sinh: hỏi về phân tử sống, xem ngay mô hình 3D.</p>
          </div>
        </header>

        <div className="chem-log">
          {msgs.length === 0 && (
            <div className="chem-empty">
              <p>Hỏi một câu về hóa sinh, hoặc thử gợi ý:</p>
              <div className="chips">
                {SUGGESTIONS.map((s) => (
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
              {m.molecules?.map((mol) => (
                <button
                  key={mol.cid}
                  className={`mol-card${active?.cid === mol.cid ? " on" : ""}`}
                  onClick={() => {
                    setTabs(m.molecules ?? []);
                    setActive(mol);
                  }}
                >
                  <b>
                    <Formula text={mol.formula} />
                  </b>
                  <span>{mol.nameVi || mol.title}</span>
                  <em>{mol.atoms.length} nguyên tử</em>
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
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form className="ask" onSubmit={onSubmit}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi về ATP, insulin, vitamin C, axit béo…"
            maxLength={300}
            autoFocus
          />
          <button className="send" type="submit" disabled={loading || !input.trim()} aria-label="Gửi">
            ↑
          </button>
        </form>
      </section>

      {/* ---------------------------------------------------------- viewer */}
      <section className="chem-view">
        <div className="chem-stage" ref={stageRef} />
        {!webgl && <div className="error chem-float">Trình duyệt không hỗ trợ WebGL nên không thể dựng 3D.</div>}

        {!active && webgl && (
          <div className="chem-placeholder">
            <div className="atoms" aria-hidden>
              <i />
              <i />
              <i />
            </div>
            <p>Mô hình phân tử sẽ hiện ở đây</p>
          </div>
        )}

        {active && (
          <>
            {tabs.length > 1 && (
              <div className="chem-tabs">
                {tabs.map((t) => (
                  <button key={t.cid} className={`pill small${active.cid === t.cid ? " dark" : ""}`} onClick={() => setActive(t)}>
                    <Formula text={t.formula} />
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
                <dt>Khối lượng mol</dt>
                <dd>{active.weight} g/mol</dd>
                <dt>Số nguyên tử / liên kết</dt>
                <dd>
                  {active.atoms.length} / {active.bonds.length}
                </dd>
                {active.iupac && (
                  <>
                    <dt>Tên IUPAC</dt>
                    <dd>{active.iupac}</dd>
                  </>
                )}
                {active.smiles && (
                  <>
                    <dt>SMILES</dt>
                    <dd className="mono">{active.smiles}</dd>
                  </>
                )}
              </dl>
              <div className="legend">
                {elements.map((el) => (
                  <span key={el}>
                    <i style={{ background: colorOf(el) }} />
                    {el}
                  </span>
                ))}
              </div>
              {active.dimension === "2d" && <p className="warn">PubChem chưa có cấu dạng 3D, mô hình nằm phẳng.</p>}
              <p className="src">
                Cấu trúc:{" "}
                <a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${active.cid}`} target="_blank" rel="noreferrer">
                  PubChem CID {active.cid}
                </a>
              </p>
            </aside>
            )}

            <div className="chem-tools">
              <div className="seg">
                {STYLES.map((s) => (
                  <button key={s.id} className={style === s.id ? "on" : ""} onClick={() => setStyle(s.id)}>
                    {s.label}
                  </button>
                ))}
              </div>
              <button className={`pill small${labels ? " dark" : ""}`} onClick={() => setLabels((v) => !v)}>
                Nhãn
              </button>
              <button className={`pill small${spin ? " dark" : ""}`} onClick={() => setSpin((v) => !v)}>
                Tự xoay
              </button>
              <button className="pill small" onClick={() => sceneRef.current?.resetView()}>
                Đặt lại góc nhìn
              </button>
              <button className={`pill small${info ? " dark" : ""}`} onClick={() => setInfo((v) => !v)}>
                Thông tin
              </button>
              <span className="grow" />
              <button className="pill small" onClick={() => void exportGlb()}>
                Tải .glb
              </button>
              <button className="pill small" onClick={exportSdf}>
                Tải .sdf
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
