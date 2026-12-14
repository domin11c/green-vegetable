import { SheetHandle } from "./SheetHandle";
import { conversation } from "../ai/conversation";
import { RichText } from "./RichText";
import { politeReply, type Turn } from "../ai/prompt";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Bookmark,
  Map as MapIcon,
  Search,
  Database,
  ChevronDown,
  ChevronRight,
  CalendarDays,
  MapPin,
  FlaskConical,
  Zap,
  Thermometer,
  CloudRain,
  Sparkles,
  X,
  Send,
  Settings,
  Square,
  Check,
  Leaf,
  ArrowUpRight,
  Trash2,
  LocateFixed,
  Info,
} from "lucide-react";
import {
  localAdvice,
  resolveQuestion,
  suggestedQuestions,
  distance,
  place,
  months,
  type Store,
  type Point,
} from "../agriculture/analysis";
import { FieldMap } from "../map/FieldMap";
import "@fontsource/ibm-plex-sans-thai/400.css";
import "@fontsource/ibm-plex-sans-thai/500.css";
import "@fontsource/ibm-plex-sans-thai/600.css";
import "./styles.css";
type Saved = Point & { label: string };
export function App({ store }: { store: Store }) {
  const [point, setPoint] = useState<Point>(
    store.areas.find((a) => a.code === "500501")!,
  );
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [folded, foldArea] = useState(false);
  const [minimized, minimize] = useState(false);
  const savedScroll = useRef<number | null>(null);
  const [modal, open] = useState("");
  const [saved, save] = useState<Saved[]>(() =>
    JSON.parse(localStorage.getItem("green-points") || "[]"),
  );
  const [search, query] = useState("");
  const [focused, focus] = useState(false);
  const [notice, warn] = useState("");
  const [question, ask] = useState("");
  const lastTopic = useRef({ agricultural: false, social: false });
  const [answer, respond] = useState("");
  const [status, progress] = useState("");

  const [history, setHistory] = useState<Turn[]>([]);
  const shortcuts = useRef<HTMLDivElement>(null);
  const latestAnswer = useRef<HTMLDivElement>(null);
  const chatLog = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const [textSize, setTextSize] = useState(() => {
    const size = Number(localStorage.getItem("green-chat-size"));
    return [18, 20, 22].includes(size)
      ? size
      : localStorage.getItem("green-large") === "true"
        ? 22
        : 18;
  });
  const [last, setLast] = useState("");
  const enabled = import.meta.env.VITE_ENABLE_GEMMA !== "false";
  const request = useRef<AbortController | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const engine = useRef<
    Awaited<ReturnType<typeof import("../ai/gemma").prepare>>["engine"] | null
  >(null);
  function preload() {
    if (!loading.current)
      loading.current = import("../ai/gemma")
        .then(async (ai) => {
          const ready = await ai.prepare(
            () => {},
            import.meta.env.VITE_USE_WEBGPU === "true",
          );
          engine.current = ready.engine;
        })
        .catch((error) => {
          console.warn("Gemma 3 initialization failed", error);
          loading.current = null;
        });
    return loading.current;
  }
  useEffect(() => {
    if (enabled) void preload();
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  const result = useMemo(() => store.analyze(point, month), [point, month]);
  const { area, ph, soil, weather, crops } = result;
  const crop = crops.find((c) => c.name === modal);
  const matches = useMemo(() => store.searchAreas(search), [store, search]);
  const selection = useRef(0);
  const isSaved = (p: Point) => p.lat === point.lat && p.lon === point.lon;
  const recommended = crops.filter((c) => (ph == null ? c.season : c.match));
  const metrics = [
    {
      icon: FlaskConical,
      label: "ค่า pH ดิน",
      value: ph?.toFixed(1) ?? "—",
      unit: "",
    },
    {
      icon: Zap,
      label: "ค่า EC ดิน",
      value: soil?.elec_cond?.toFixed(1) ?? "—",
      unit: "dS/m",
    },
    {
      icon: Thermometer,
      label: "อุณหภูมิ",
      value: weather.data.temp_c,
      unit: "°C",
    },
    {
      icon: CloudRain,
      label: "ปริมาณฝน",
      value: weather.data.rain_mm,
      unit: "มม.",
    },
  ];
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    localStorage.setItem("green-points", JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
    const t = setTimeout(() => warn(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (modal !== "ถาม AI เกี่ยวกับพื้นที่นี้") return;
    if (chatLog.current && savedScroll.current !== null) {
      chatLog.current.scrollTop = savedScroll.current;
      savedScroll.current = null;
      return;
    }
    if (shortcuts.current) shortcuts.current.scrollLeft = 0;
    const log = chatLog.current,
      latest = latestAnswer.current;
    if (log && latest && last) {
      log.scrollTop +=
        latest.getBoundingClientRect().top -
        log.getBoundingClientRect().top -
        12;
    }
  }, [modal, last, history]);
  useEffect(() => {
    if (status && chatLog.current) {
      const log = chatLog.current;
      if (log.scrollHeight - log.clientHeight - log.scrollTop < 120)
        log.scrollTop = log.scrollHeight;
    }
  }, [answer, status]);
  function cancel() {
    request.current?.abort();
    if (request.current) respond("หยุดการตอบแล้วครับ");
    request.current = null;
    progress("");
  }
  function reset() {
    minimize(false);
    savedScroll.current = null;
    if (status) cancel();
    respond("");
    setHistory([]);
    setLast("");

    ask("");
  }
  async function select(p: Point) {
    const id = ++selection.current;
    if (
      p.lat < 5.5 ||
      p.lat > 20.6 ||
      p.lon < 97.2 ||
      p.lon > 105.8 ||
      distance(store.locate(p), p) > 50
    ) {
      warn("กรุณาเลือกจุดใกล้พื้นที่ในประเทศไทย");
      return;
    }
    try {
      await store.prepareArea(p);
    } catch {
      if (id === selection.current)
        warn("โหลดผลตรวจดินไม่ได้ กรุณาลองเลือกพื้นที่อีกครั้ง");
      return;
    }
    if (id !== selection.current) return;
    reset();
    setPoint(p);
    query("");
    focus(false);
    open("");
  }
  function toggle() {
    save(
      saved.some(isSaved)
        ? saved.filter((p) => !isSaved(p))
        : [...saved, { ...point, label: place(area) }],
    );
  }
  async function dismissSheet(keepChat = false) {
    const el = dialog.current;
    if (!el || el.hasAttribute("data-closing")) return;
    if (el.classList.contains("chat-dialog") && window.matchMedia("(max-width: 850px) and (prefers-reduced-motion: no-preference)").matches) {
      const from = getComputedStyle(el).transform;
      el.dataset.closing = "";
      const slide = el.animate(
        [{ transform: from }, { transform: "translateY(100%)" }],
        { duration: 260, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" },
      );
      await slide.finished.catch(() => {});
      slide.cancel();
      el.removeAttribute("data-closing");
    }
    if (keepChat) {
      savedScroll.current = chatLog.current?.scrollTop ?? null;
      minimize(true);
    }
    open("");
  }
  function chat(text?: string) {
    if (text !== undefined || !minimized) ask(text ?? "");
    if (text !== undefined) savedScroll.current = null;
    minimize(false);
    open("ถาม AI เกี่ยวกับพื้นที่นี้");
  }
  async function submit(suggestion?: string) {
    const message = (suggestion ?? question).trim();
    if (!message || request.current) return;
    const turns =
      answer && last
        ? [...history, { question: last, answer, ...lastTopic.current }]
        : history;
    setHistory(turns);
    setLast(message);
    respond("");
    if (!suggestion) {
      ask("");
      composer.current?.focus({ preventScroll: true });
    }
    const chat = conversation(message, turns, result.cropNames);
    lastTopic.current = { agricultural: chat.agricultural, social: !!chat.answer };
    if (chat.answer) {
      respond(chat.answer);
      return;
    }
    let context: string | null = null;
    if (chat.agricultural) {
      const resolved = resolveQuestion(
        chat.query,
        turns.map((t) => t.question),
        result,
        month,
      );
      const current =
        resolved.month === month ? result : store.analyze(point, resolved.month);
      const reading = localAdvice(resolved.query, current, resolved.month);
      if (reading) {
        respond(politeReply(reading));
        return;
      }
      context = current.context(resolved.query);
    }
    const unavailable = chat.agricultural
      ? "ผมยังตอบเรื่องนี้จากข้อมูลที่มีไม่ได้ครับ ลองระบุชื่อผักกับเดือนที่สนใจ เช่น ปลูกมะเขือเทศเดือนนี้เหมาะไหมครับ"
      : "ตอนนี้ผมยังตอบคำถามทั่วไปข้อนี้ไม่ได้ครับ ลองอีกครั้งเมื่อระบบพร้อมนะครับ";
    if (!enabled) {
      respond(unavailable);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    try {
      if (!engine.current) {
        progress("กำลังเตรียมคำตอบ");
        await preload();
      }
      if (controller.signal.aborted) return;
      const runtime = engine.current;
      if (!runtime) throw Error("Model unavailable");
      progress("กำลังวิเคราะห์");
      const { answerQuestion } = await import("../ai/gemma");
      const text = await answerQuestion(
        runtime,
        context,
        chat.query,
        turns,
        controller.signal,
        respond,
      );
      if (!controller.signal.aborted) respond(text);
    } catch {
      if (!controller.signal.aborted)
        respond(unavailable);
    } finally {
      if (request.current === controller) {
        request.current = null;
        progress("");
      }
    }
  }
  const list = (all: boolean) =>
    (all ? crops : recommended.slice(0, 3)).map((c) => (
      <button className="crop" key={c.name} onClick={() => open(c.name)}>
        <img
          src={import.meta.env.BASE_URL + "crops/" + c.image + ".png"}
          alt=""
        />
        <span>
          <strong>{c.name}</strong>
          <small>
            pH {c.doc.data.ph_min.toFixed(1)} – {c.doc.data.ph_max.toFixed(1)}
          </small>
        </span>
        <em className={c.match ? "" : "neutral"}>
          {c.match
            ? c.season
              ? "ตรงช่วงปลูกและ pH"
              : "pH เหมาะสม"
            : ph == null
              ? c.season
                ? "ตรงช่วงปลูก"
                : "ยังขาดค่า pH"
              : "นอกช่วง pH"}
        </em>
        <ChevronRight />
      </button>
    ));
  return (
    <>
      <header>
        <div className="brand">
          <img
            src={import.meta.env.BASE_URL + "green-vegetable.svg"}
            alt=""
            width="44"
            height="44"
          />
          Green Vegetable
        </div>
        <nav>
          <button className="active" onClick={() => open("")}>
            <MapIcon />
            แผนที่เพาะปลูก
          </button>
          <button onClick={() => open("พื้นที่ที่บันทึก")}>
            <Bookmark />
            พื้นที่ที่บันทึก {saved.length || ""}
          </button>
        </nav>
        <div className="top-actions">
          <button
            className="source"
            onClick={() => open("แหล่งข้อมูล")}
            aria-label="แหล่งข้อมูล"
          >
            <Database />
            <span>แหล่งข้อมูล</span>
          </button>
          <button
            className="settings-button"
            title="ตั้งค่า"
            aria-label="ตั้งค่า"
            onClick={() => open("ตั้งค่า")}
          >
            <Settings />
            <span>ตั้งค่า</span>
          </button>
        </div>
      </header>
      <main className={folded ? "area-folded" : ""}>
        <section className="map">
          <FieldMap point={point} areas={store.areas} choose={select} />
          <div className="search float">
            <Search />
            <input
              aria-label="ค้นหาพื้นที่"
              placeholder="ค้นหาตำบล อำเภอ หรือจังหวัด"
              value={search}
              onChange={(e) => {
                focus(true);
                query(e.target.value);
              }}
              onFocus={() => focus(true)}
              onBlur={() => focus(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) select(matches[0]);
                if (e.key === "Escape") focus(false);
              }}
            />
            {search && (
              <button aria-label="ล้าง" onClick={() => query("")}>
                <X />
              </button>
            )}
            {focused && search && (
              <div className="matches" onMouseDown={(e) => e.preventDefault()}>
                {matches.map((a) => (
                  <button key={a.code} onClick={() => select(a)}>
                    <MapPin />
                    {place(a)}
                  </button>
                ))}
                {!matches.length && <p>ไม่พบพื้นที่</p>}
              </div>
            )}
          </div>
          {notice && (
            <div role="status" className="note">
              {notice}
            </div>
          )}
        </section>
        <aside>
          <SheetHandle
            expanded={!folded}
            label={folded ? "แสดงข้อมูลพื้นที่" : "ย่อข้อมูลพื้นที่"}
            toggle={() => foldArea(!folded)}
          >
            {folded ? area.subdistrict + " · " + area.province : "พื้นที่ที่เลือก"}
          </SheetHandle>
          <div className="body">
            <div className="row">
              <b>
                <MapPin /> พื้นที่ที่เลือก
              </b>
              <button
                title="บันทึกพื้นที่"
                className="save"
                onClick={toggle}
                aria-pressed={saved.some(isSaved)}
              >
                <Bookmark
                  fill={saved.some(isSaved) ? "currentColor" : "none"}
                />
              </button>
            </div>
            <h1>
              {"code" in point ? "" : "ใกล้"}
              {area.province === "กรุงเทพมหานคร" ? "แขวง" : "ตำบล"}
              {area.subdistrict}
            </h1>
            <p className="muted">
              {area.province === "กรุงเทพมหานคร" ? "เขต" : "อำเภอ"}
              {area.district} · {area.province}
            </p>
            <div className="divider" />
            <div className="row">
              <h2>ดินและภูมิอากาศ</h2>
              <label>
                <CalendarDays />
                <select
                  aria-label="เดือน"
                  value={month}
                  onChange={(e) => {
                    reset();
                    setMonth(+e.target.value);
                  }}
                >
                  {months.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            </div>
            <div className="metrics">
              {metrics.map(({ icon: Icon, label, value, unit }) => (
                <button key={label} onClick={() => open("รายละเอียดพื้นที่")}>
                  <i>
                    <Icon />
                  </i>
                  <span>
                    {label}
                    <strong>
                      {value} <small>{unit}</small>
                    </strong>
                  </span>
                </button>
              ))}
            </div>
            <button className="detail" onClick={() => open("รายละเอียดพื้นที่")}>
              <Info />
              ดินประมาณ 0–20 ซม. · สถานีห่าง {result.km} กม.
              <ChevronRight />
            </button>
            <div className="divider" />
            <div className="row">
              <h2>
                <Leaf />
                พืชแนะนำ
              </h2>
              <button className="more" onClick={() => open("พืชทั้งหมด")}>
                ดูทั้งหมด <ChevronRight />
              </button>
            </div>
            {ph == null && <p>จุดนี้ขาดค่า pH จึงแสดงตามเดือนปลูก</p>}
            {list(false)}
            {!recommended.length && (
              <p>ยังไม่มีพืชที่ตรงเกณฑ์ ลองดูทุกชนิดเพื่อเทียบช่วง pH</p>
            )}
          </div>
          <footer>
            <button className="primary" onClick={() => chat()}>
              <Sparkles />
              {minimized ? (status ? "กำลังตอบ · เปิดแชต" : "กลับไปที่แชต") : "ถาม AI เกี่ยวกับพื้นที่นี้"}
              <ArrowUpRight />
            </button>
          </footer>
        </aside>
      </main>
      <dialog
        className={modal === "ถาม AI เกี่ยวกับพื้นที่นี้" ? "chat-dialog" : ""}
        style={
          modal === "ถาม AI เกี่ยวกับพื้นที่นี้" ? { fontSize: textSize } : undefined
        }
        aria-label={modal}
        ref={dialog}
        onClose={() => { if (!minimized) cancel(); }}
        onCancel={(e) => { e.preventDefault(); void dismissSheet(); }}
        onClick={(e) => {
          if (e.target === dialog.current) void dismissSheet();
        }}
      >
        <article>
          <div className="row">
            {modal === "ถาม AI เกี่ยวกับพื้นที่นี้" && (
              <SheetHandle expanded label="ย่อแชต" toggle={() => void dismissSheet(true)}>
                <Sparkles /> แชตกับ AI
              </SheetHandle>
            )}
            <h2>{modal}</h2>
            <button aria-label="ปิด" onClick={() => void dismissSheet()}>
              <X />
            </button>
          </div>
          {modal === "ตั้งค่า" && (
            <div className="preferences">
              <fieldset>
                <legend>ขนาดตัวอักษรในแชต</legend>
                {[18, 20, 22].map((size, i) => (
                  <label
                    key={size}
                    className={size === textSize ? "chosen" : ""}
                    style={{ fontSize: size }}
                  >
                    <input
                      type="radio"
                      name="chat-size"
                      value={size}
                      checked={size === textSize}
                      onChange={() => {
                        setTextSize(size);
                        localStorage.setItem("green-chat-size", String(size));
                      }}
                    />
                    {["ปกติ", "ใหญ่", "ใหญ่มาก"][i]} <span>{size} px</span>
                    {size === textSize && <Check aria-hidden="true" />}
                  </label>
                ))}
              </fieldset>
              <p style={{ fontSize: textSize }}>
                ตัวอย่างข้อความในแชต
                <br />
                วันนี้อยากปลูกผักอะไรครับ
              </p>
              <button className="primary" onClick={() => open("")}>
                เสร็จแล้ว
              </button>
            </div>
          )}
          {modal === "พื้นที่ที่บันทึก" &&
            (!saved.length ? (
              <p>กดไอคอนบุ๊กมาร์กข้างชื่อพื้นที่เพื่อเก็บพิกัดไว้ที่นี่</p>
            ) : (
              saved.map((p) => (
                <div className="row item" key={p.lat + "," + p.lon}>
                  <button onClick={() => select(p)}>
                    <LocateFixed />
                    {p.label} ({p.lat.toFixed(4)}, {p.lon.toFixed(4)})
                  </button>
                  <button
                    title="ลบ"
                    onClick={() => save(saved.filter((v) => v !== p))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))
            ))}
          {modal === "พืชทั้งหมด" && (
            <>
              <p>
                คัดกรองจากช่วง pH และปฏิทินปลูกเดือน{months[month - 1]}{" "}
                พืชบางชนิดมีเฉพาะเกณฑ์ดิน
              </p>
              {list(true)}
            </>
          )}
          {crop && (
            <>
              <img
                className="hero"
                src={import.meta.env.BASE_URL + "crops/" + crop.image + ".png"}
                alt=""
              />
              <p>{crop.doc.text}</p>
              <p>
                ค่า pH ที่จุดเลือก {ph ?? "ไม่มีข้อมูล"} · EC แผนที่กับ ECe ใช้วิธีวัดต่างกันได้
                ควรตรวจดินแปลงก่อนปลูก
              </p>
              {crop.planting.map((d) => (
                <p key={d.id}>{d.text}</p>
              ))}
              <button
                className="primary"
                onClick={() =>
                  chat("ควรปลูก" + crop.name + "ที่นี่เดือนนี้ไหม เพราะอะไร")
                }
              >
                <Sparkles />
                ถาม AI เรื่อง{crop.name}
              </button>
            </>
          )}
          {modal === "รายละเอียดพื้นที่" && (
            <>
              <p>
                {place(area)} · {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
              </p>
              <p>
                ภูมิอากาศย้อนหลัง {weather.text} ระยะ {result.km} กม.
              </p>
              <p>
                ดินแผนที่ HWSD ความละเอียดประมาณ 1 กม. {soil?.texture}{" "}
                {soil?.texture &&
                  "ทราย / ทรายแป้ง / ดินเหนียว " +
                    [soil.sand, soil.silt, soil.clay].join(" / ") +
                    "%"}
              </p>
              {result.layers
                .filter((l) => l.ph_water != null)
                .map((l) => (
                  <p key={l.layer}>
                    {l.topdep}–{l.botdep} ซม. · pH {l.ph_water} · EC{" "}
                    {l.elec_cond ?? "—"} dS/m
                  </p>
                ))}
              {result.lab.map((d) => (
                <p key={d.id}>{d.text}</p>
              ))}
              <button onClick={() => open("แหล่งข้อมูล")}>
                แหล่งข้อมูล <ChevronRight />
              </button>
            </>
          )}
          {modal === "แหล่งข้อมูล" && (
            <>
              <p>
                ปักหมุดเพื่ออ่านกริดดินและสถานีใกล้ที่สุด ชื่อพื้นที่อ้างอิงจุดตำบลใกล้เคียง
                ขอบเขตจริงอาจต่างกัน คำแนะนำเป็นการคัดกรองเบื้องต้น
              </p>
              {Object.entries({
                "แผนที่ดิน FAO / IIASA":
                  "https://www.fao.org/family-farming/detail/en/c/1635950/",
                กรมพัฒนาที่ดิน: "https://lddcatalog.ldd.go.th/dataset/osd01",
                "ภูมิอากาศ กรมอุตุนิยมวิทยา": String(weather.metadata.source),
                "ช่วง pH · Texas A&M": crops[0].doc.metadata.source[0],
                "เกณฑ์ ECe · FAO": crops[0].doc.metadata.source[1],
                "ปฏิทินปลูก · กรมส่งเสริมการเกษตร":
                  "https://esc.doae.go.th/wp-content/uploads/2019/07/home-grown_vegetable-.pdf#page=7",
                "สถิติพืช · สศก.":
                  "https://oae.go.th/uploads/files/2026/04/02/db0b6b4ca1f024ea.pdf",
                "ตำบล · DevelopedbyWill CC BY 4.0":
                  "https://github.com/DevelopedbyWill/thailand-canonical-admin-names",
                "ภาพพืช · PNGimg (CC BY-NC 4.0)": "https://pngimg.com",
              }).map(([label, url]) => (
                <a
                  className="item"
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label} ↗
                </a>
              ))}
            </>
          )}
          {modal === "ถาม AI เกี่ยวกับพื้นที่นี้" && (
            <>
              <div
                ref={chatLog}
                className="chat-log"
                role="log"
                aria-label="บทสนทนา"
                tabIndex={0}
              >
                {history.length === 0 && !last && (
                  <p className="greeting">
                    สวัสดีครับ วันนี้อยากคุยเรื่องอะไร หรืออยากให้ผมช่วยดูแปลงผักให้ครับ
                  </p>
                )}
                {history.map((turn, i) => (
                  <div key={i}>
                    <p className="bubble">{turn.question}</p>
                    <RichText text={turn.answer} />
                  </div>
                ))}
                <div ref={latestAnswer} className="latest">
                  {last && <p className="bubble">{last}</p>}
                  <div aria-busy={!!status}>
                    {answer ? (
                      <RichText text={answer} />
                    ) : status ? (
                      <p className="thinking">{status}…</p>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="chat-bottom">
                <div
                  className="questions"
                  aria-label="คำถามแนะนำ"
                  role="group"
                  ref={shortcuts}
                >
                  {suggestedQuestions(result, month, last).map((q) => (
                    <button
                      type="button"
                      key={q}
                      disabled={!!status}
                      onClick={() => void submit(q)}
                    >
                      <Sparkles aria-hidden="true" />
                      {q}
                    </button>
                  ))}
                </div>
                <form
                  className="composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!status) void submit();
                  }}
                >
                  <textarea
                    ref={composer}
                    aria-label="คำถาม"
                    rows={1}
                    maxLength={400}
                    value={question}
                    onChange={(e) => ask(e.target.value)}
                    placeholder="พิมพ์คำถาม…"
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        if (!status) void submit();
                      }
                    }}
                  />
                  {status ? (
                    <button
                      type="button"
                      key="stop"
                      aria-label="หยุดตอบ"
                      title="หยุดตอบ"
                      onClick={cancel}
                    >
                      <Square />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      key="send"
                      aria-label="ส่งคำถาม"
                      title="ส่งคำถาม"
                      disabled={!question.trim()}
                    >
                      <Send />
                    </button>
                  )}
                </form>
              </div>
            </>
          )}
        </article>
      </dialog>
    </>
  );
}
