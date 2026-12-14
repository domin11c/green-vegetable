export type Point = { lat: number; lon: number };
export type Area = Point & {
  province: string;
  district: string;
  subdistrict: string;
  code: string;
  point_level: string;
};
type Layer = {
  topdep: number;
  botdep: number;
  sequence: number;
  layer: string;
  ph_water: number | null;
  elec_cond: number | null;
  texture: string | null;
  sand: number;
  silt: number;
  clay: number;
  org_carbon: number;
};
type Doc = {
  id: string;
  text: string;
  metadata: {
    kind: string;
    crop: string;
    month: number;
    lat: number;
    lon: number;
    station_id: string;
    period: string;
    source: string | string[];
    province: string;
    year: number;
  };
  data: Record<string, number>;
};
type Dataset = {
  areas: Area[];
  profiles: Record<string, Layer[]>;
  provinces: string[];
};
export const months =
  "มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม".split(
    " ",
  );
const images: Record<string, string> = {
  มะเขือเทศ: "tomato",
  กะหล่ำปลี: "cabbage",
  กระเทียม: "garlic",
  แครอท: "carrot",
  บรอกโคลี: "broccoli",
  หอมหัวใหญ่: "onion",
  มันฝรั่ง: "potato",
  แตงกวา: "cucumber",
  ผักกาดหอม: "lettuce",
  ข้าวโพดหวาน: "corn",
};
export const distance = (a: Point, b: Point) =>
  12742 *
  Math.asin(
    Math.sqrt(
      Math.sin(((a.lat - b.lat) * Math.PI) / 360) ** 2 +
        Math.cos((a.lat * Math.PI) / 180) *
          Math.cos((b.lat * Math.PI) / 180) *
          Math.sin(((a.lon - b.lon) * Math.PI) / 360) ** 2,
    ),
  );
export function nearest<T extends Point>(points: T[], point: Point) {
  return points.reduce((best, p) =>
    distance(p, point) < distance(best, point) ? p : best,
  );
}
export const place = (a: Area) =>
  [a.subdistrict, a.district, a.province].join(" · ");
const pages = import.meta.env.MODE === "pages";
async function chunk(name: string) {
  const res = await fetch(
    (import.meta.env.BASE_URL ?? "/") +
      "chunks/" +
      name +
      (pages ? ".bin" : ".gz"),
  );
  if (!res.ok || !res.body) throw Error("Missing " + name);
  // Vite can send Content-Encoding: gzip, so fetch may already have decoded the bytes.
  const bytes = new Uint8Array(await res.arrayBuffer());
  const body = new Response(bytes);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return body;
  return new Response(body.body!.pipeThrough(new DecompressionStream("gzip")));
}
async function json<T>(name: string): Promise<T> {
  return (await chunk(name)).json();
}

function indexBy(items: Doc[], key: (doc: Doc) => string) {
  const index = new Map<string, Doc[]>();
  for (const item of items) {
    const k = key(item);
    if (!index.has(k)) index.set(k, []);
    index.get(k)!.push(item);
  }
  return index;
}
export async function load() {
  const [data, grid, weatherDocs, cropDocs, stats] = await Promise.all([
    json<Dataset>("core"),
    chunk("soil").then(async (r) => new Uint16Array(await r.arrayBuffer())),
    json<Doc[]>("weather"),
    json<Doc[]>("crops"),
    json<Doc[]>("stats"),
  ]);
  const byCode = new Map(data.areas.map((a) => [a.code, a]));
  const names = data.areas.map((a) => place(a).replaceAll(" · ", ""));
  function searchAreas(input: string) {
    const q = input.trim().replaceAll(" ", "");
    const results: Area[] = [];
    for (let i = 0; i < names.length && results.length < 7; i++) {
      if (names[i].includes(q) || data.areas[i].code.startsWith(q))
        results.push(data.areas[i]);
    }
    return results;
  }
  const sorted = data.areas
    .map((area, i) => ({ area, i }))
    .sort((a, b) => a.area.lat - b.area.lat);
  function locate(point: Point) {
    const exact = byCode.get((point as Area).code);
    if (exact) return exact;
    let low = 0,
      high = sorted.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (sorted[mid].area.lat < point.lat) low = mid + 1;
      else high = mid;
    }
    let best = sorted[Math.min(low, sorted.length - 1)],
      km = distance(best.area, point);
    // A degree of latitude spans over 111 km on this spherical grid.
    for (const step of [-1, 1]) {
      for (
        let j = step === 1 ? low : low - 1;
        j >= 0 && j < sorted.length;
        j += step
      ) {
        const next = sorted[j];
        if (Math.abs(next.area.lat - point.lat) * 111 > km) break;
        const d = distance(next.area, point);
        if (d < km || (d === km && next.i < best.i)) {
          km = d;
          best = next;
        }
      }
    }
    return best.area;
  }
  const labs = new Map<string, Doc[]>();
  const pending = new Map<string, Promise<void>>();
  function prepareArea(point: Point) {
    const province = locate(point).code.slice(0, 2);
    if (!data.provinces.includes(province)) return Promise.resolve();
    const prefix = pages ? province[0] : province;
    if (!pending.has(prefix))
      pending.set(
        prefix,
        json<Doc[]>("lab/" + prefix)
          .then((rows) => {
            for (const [code, docs] of indexBy(rows, (d) => d.id.slice(4, 10)))
              labs.set(code, docs);
          })
          .catch((error) => {
            pending.delete(prefix);
            throw error;
          }),
      );
    return pending.get(prefix)!;
  }
  await prepareArea(byCode.get("500501")!);
  const stations = weatherDocs
    .filter((d) => d.metadata.month === 1)
    .map((d) => d.metadata);
  const byStation = new Map(weatherDocs.map((d) => [d.id, d]));
  const guides = cropDocs.filter((d) => d.metadata.kind === "guide");
  const schedules = indexBy(
    cropDocs.filter((d) => d.metadata.kind === "planting"),
    (d) => d.metadata.crop,
  );
  const cropNames = [
    ...new Set([...guides.map((g) => g.metadata.crop), ...schedules.keys()]),
  ].sort((a, b) => b.length - a.length);
  const byCrop = indexBy(
    stats.filter((d) =>
      ["annual", "province_crop", "ranking", "harvest"].includes(
        d.metadata.kind,
      ),
    ),
    (d) => d.metadata.crop,
  );
  function analyze(point: Point, month: number) {
    const area = locate(point);
    const id =
      grid[
        Math.floor((22 - point.lat) * 120) * 1440 +
          Math.floor((point.lon - 96) * 120)
      ];
    const layers =
      (point as Area).point_level === "district_weather_only"
        ? []
        : (data.profiles[id]?.filter((l) => l.sequence === 1) ?? []);
    const soil = layers[0];
    const ph = soil?.ph_water;
    const station = nearest(stations, point);
    const weather = byStation.get("tmd-" + station.station_id + "-" + month)!;
    const km = distance(point, station).toFixed(1);
    const crops = guides
      .map((d) => {
        const name = d.metadata.crop;
        const planting = schedules.get(name) ?? [];
        const season = planting.some(
          ({ data: s }) =>
            (month - s.start_month + 12) % 12 <=
            (s.end_month - s.start_month + 12) % 12,
        );
        const match = ph != null && ph >= d.data.ph_min && ph <= d.data.ph_max;
        return {
          name,
          image: images[name],
          match,
          season,
          planting,
          doc: d,
          score: Number(match) * 2 + Number(season),
        };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          Object.keys(images).indexOf(a.name) -
            Object.keys(images).indexOf(b.name),
      );
    const lab = labs.get(area.code) ?? [];
    const context = (question: string) => {
      const named = crops.filter((c) => question.includes(c.name));
      const selected = named.length ? named : crops.slice(0, 3);
      const more = Array.from(byCrop.keys())
        .filter((name) => question.includes(name))
        .flatMap((name) => byCrop.get(name)!)
        .filter(
          (d) =>
            (!d.metadata.province || d.metadata.province === area.province) &&
            (!d.metadata.month || d.metadata.month === month) &&
            (!/25\d{2}/.test(question) ||
              question.includes(String(d.metadata.year))),
        )
        .sort((a, b) => b.metadata.year - a.metadata.year);
      const refs = [
        weather,
        ...lab,
        ...selected.flatMap((c) => [c.doc, ...c.planting]),
        ...more.slice(0, 4),
      ];
      return [
        "จุดใกล้ " +
          place(area) +
          " เดือน" +
          months[month - 1] +
          " สถานีห่าง " +
          km +
          " กม.",
        "HWSD ดินประมาณ 0–20 ซม. pH " +
          (ph ?? "ไม่ทราบ") +
          " EC " +
          (soil?.elec_cond ?? "ไม่ทราบ") +
          " dS/m",
        ...refs.map((r) => r.text),
      ].join("\n");
    };
    return {
      area,
      soil,
      layers,
      lab,
      weather,
      km,
      crops,
      context,
      ph,
      schedules,
      cropNames,
    };
  }
  return { areas: data.areas, analyze, searchAreas, locate, prepareArea };
}
export type Store = Awaited<ReturnType<typeof load>>;
export type Analysis = ReturnType<Store["analyze"]>;

export function soilReading(question: string, result: Analysis) {
  const request = question
    .toLowerCase()
    .replace(/\s+/g, "")
    .replaceAll("พีเอช", "ph")
    .replaceAll("อีซี", "ec");
  if (
    !/^(?:ช่วย|ขอ|บอก|ดู|เช็ก|ตรวจสอบ|ค่า|ของ|ดิน|ที่นี่|พื้นที่นี้|แปลงนี้|บริเวณนี้|ปัจจุบัน|จุดนี้|มี|คือ|อยู่ที่|เป็น|เท่าไร|เท่าไหร่|กี่|ตอบสั้นๆ|หน่อย|ครับ|คะ|ค่ะ|และ|กับ|ph|ec|[?.,/])+$/u.test(
      request,
    )
  )
    return;
  const values = [];
  if (request.includes("ph")) {
    const ph = result.ph;
    const meaning =
      ph == null
        ? "จุดนี้ยังไม่มีข้อมูลความเป็นกรดหรือด่างของดิน"
        : "ค่า pH ประมาณ **" +
          ph +
          "** หมายถึงดิน" +
          (ph < 7 ? "เป็นกรด" : ph > 7 ? "เป็นด่าง" : "เป็นกลาง");
    values.push(
      "### ความเป็นกรดหรือด่างของดิน (pH)\n" +
        meaning +
        "ครับ\n\nผักแต่ละชนิดชอบดินต่างกัน ลองเทียบค่าดินกับช่วงที่ผักชนิดนั้นปลูกได้ก่อนเลือกพันธุ์นะครับ",
    );
  }
  if (request.includes("ec")) {
    const ec = result.soil?.elec_cond;
    values.push(
      "### การนำไฟฟ้าของดิน (EC)\n" +
        (ec == null
          ? "จุดนี้ยังไม่มีข้อมูลค่า EC"
          : "ค่า EC ประมาณ **" + ec + " dS/m**") +
        " ค่านี้ช่วยบอกปริมาณเกลือที่ละลายอยู่ในดินได้คร่าว ๆ ครับ\n\nก่อนเทียบกับเกณฑ์ความเค็มที่ผักทนได้ ควรตรวจให้แน่ใจก่อนว่าใช้วิธีวัดเดียวกันครับ",
    );
  }
  if (!values.length) return;
  return [
    ...values,
    "### ที่มาของข้อมูล\nแผนที่ดิน HWSD บริเวณ " +
      place(result.area) +
      " ใช้ดินชั้นบนลึก 0–20 ซม. หากต้องการทราบค่าของแปลงจริง แนะนำให้เก็บตัวอย่างดินไปตรวจครับ",
  ].join("\n\n");
}

export function weatherReading(
  question: string,
  result: Analysis,
  month: number,
) {
  const q = question.trim().replace(/\s+/g, "").replace(/[?？]/g, "");
  if (
    !/^(?:ดู|ขอ|ช่วย|บอก|สรุป|สภาพ|อากาศ|อุณหภูมิ|ฝน|ปริมาณ|ตก|กี่|วัน|ลม|ความชื้น|เฉลี่ย|เดือนนี้|ที่นี่|พื้นที่นี้|เท่าไร|เท่าไหร่|เป็นอย่างไร|เป็นยังไง|องศา|มิลลิเมตร|หน่อย|ครับ|ค่ะ|คะ|และ|กับ|ค่า|ของ|มี|สูงสุด|ต่ำสุด|มม\.)+$/u.test(
      q,
    )
  )
    return;
  const all = q.includes("อากาศ");
  const d = result.weather.data;
  const sections: string[] = [];
  const number = (value: number, unit: string) =>
    value == null ? "ยังไม่มีข้อมูล" : "**" + value + " " + unit + "**";
  if (all || q.includes("อุณหภูมิ") || q.includes("องศา")) {
    sections.push(
      "### อุณหภูมิเดือน" +
        months[month - 1] +
        "\nอุณหภูมิเฉลี่ย " +
        number(d.temp_c, "°C") +
        " ครับ\n\n- เฉลี่ยช่วงที่เย็นที่สุดของวัน " +
        number(d.min_mean_c, "°C") +
        "\n- เฉลี่ยช่วงที่ร้อนที่สุดของวัน " +
        number(d.max_mean_c, "°C"),
    );
  }
  if (all || q.includes("ฝน"))
    sections.push(
      "### ปริมาณฝน\nเดือน" +
        months[month - 1] +
        "มีฝนรวมเฉลี่ย " +
        number(d.rain_mm, "มม.") +
        " และมีฝนตกเฉลี่ย " +
        number(d.rain_days, "วัน") +
        " ต่อเดือน ฝนอาจตกไม่สม่ำเสมอ ลองดูความชื้นของดินก่อนรดน้ำนะครับ",
    );
  if (all || q.includes("ความชื้น"))
    sections.push(
      "### ความชื้นในอากาศ\nความชื้นสัมพัทธ์เฉลี่ย " +
        number(d.rh_pct, "%") +
        " ค่านี้บอกความชื้นในอากาศ ส่วนความชื้นในดินต้องดูที่แปลงอีกทีครับ",
    );
  if (all || q.includes("ลม"))
    sections.push(
      "### ความเร็วลม\nลมเฉลี่ย " + number(d.wind_knots, "นอต") + " ครับ",
    );
  if (!sections.length) return;
  return [
    ...sections,
    "### ที่มาของข้อมูล\nกรมอุตุนิยมวิทยา เดือน" +
      months[month - 1] +
      " ช่วงปี ค.ศ. " +
      result.weather.metadata.period +
      " จากสถานีห่างประมาณ " +
      result.km +
      " กม. เป็นค่าเฉลี่ยย้อนหลัง ถ้าจะลงแปลงวันนี้ แนะนำให้ดูพยากรณ์ล่าสุดอีกครั้งครับ",
  ].join("\n\n");
}

export function plantingAdvice(result: Analysis, month: number) {
  const { ph, crops } = result;
  const choices = crops
    .filter((c) => (ph == null ? c.season : c.match))
    .slice(0, 3);
  const title = "### พืชที่น่าปลูกในเดือน" + months[month - 1] + "\n";
  const introduction =
    ph == null
      ? "จุดนี้ไม่มีค่า pH ผมจึงดูจากปฏิทินปลูกให้ก่อนครับ"
      : "ดินบริเวณนี้มีค่า pH ประมาณ **" + ph + "** ครับ";
  if (!choices.length)
    return (
      title +
      introduction +
      "\n\nในรายชื่อที่มี ยังไม่พบผักที่ตรงกับค่าดิน ลองตรวจดินในแปลงก่อนเลือกผักนะครับ"
    );
  const items = choices.map((c) => {
    const season = c.season
      ? "ตรงกับช่วงปลูกที่แนะนำ"
      : c.planting.length
        ? "เดือนนี้อยู่นอกช่วงที่ปฏิทินแนะนำ"
        : "ยังไม่มีข้อมูลช่วงปลูก";
    return (
      "**" +
      c.name +
      "** ปลูกได้ในช่วง pH " +
      c.doc.data.ph_min +
      "–" +
      c.doc.data.ph_max +
      " และ" +
      season
    );
  });
  return (
    title +
    introduction +
    "\n\n- " +
    items.join("\n- ") +
    "\n\n### ก่อนเริ่มปลูก\nผมใช้ช่วง pH จาก Texas A&M และปฏิทินของกรมส่งเสริมการเกษตรมาช่วยคัดกรอง ลองตรวจดินและดูว่ามีน้ำพอตลอดฤดูก่อนเริ่มปลูกนะครับ"
  );
}

export function localAdvice(question: string, result: Analysis, month: number) {
  const reading =
    soilReading(question, result) ?? weatherReading(question, result, month);
  if (reading) return reading;
  const q = question
    .replace(/\s+/g, "")
    .replace(/[?？]/g, "")
    .replace(/(?:ครับ|คะ|ค่ะ)$/u, "");
  if (
    /^(?:เดือนนี้|ที่นี่|พื้นที่นี้)?(?:ปลูกอะไรดี|ปลูกผักอะไรดี|แนะนำผัก)(?:ในเดือนนี้|เดือนนี้)?$/u.test(
      q,
    )
  )
    return plantingAdvice(result, month);
  if (
    /^(?:สภาพ)?ดิน(?:ที่นี่|บริเวณนี้|แปลงนี้)?(?:มีข้อจำกัดอะไร|เป็นอย่างไร|เป็นยังไง|ดีไหม)$/u.test(
      q,
    )
  ) {
    const { ph, crops } = result;
    const outside =
      ph == null ? [] : crops.filter((c) => !c.match).map((c) => c.name);
    const limits =
      ph == null
        ? "ข้อมูลดินจุดนี้ยังไม่พอให้เทียบกับช่วงที่ผักแต่ละชนิดต้องการ"
        : outside.length
          ? "ค่า pH ที่ประเมินไว้อยู่นอกช่วงที่แนะนำสำหรับ **" +
            outside.slice(0, 3).join(" และ ") +
            "** ลองตรวจดินจริงก่อนตัดสินใจปลูก"
          : "ค่า pH อยู่ในช่วงที่ผักทั้ง " +
            crops.length +
            " ชนิดในตารางรับได้ แต่ยังต้องดูการระบายน้ำและฤดูปลูกร่วมด้วย";
    return (
      "### ข้อจำกัดของดิน\n" +
      limits +
      "ครับ\n\n" +
      soilReading("pH และ EC", result)
    );
  }
  return cropAssessment(question, result, month);
}

function mentionedCrops(text: string, result: Analysis) {
  const matches: string[] = [];
  for (const name of result.cropNames) {
    if (text.includes(name)) {
      matches.push(name);
      text = text.replaceAll(name, " ");
    }
  }
  return matches;
}

export function resolveQuestion(
  question: string,
  previous: string[],
  result: Analysis,
  month: number,
) {
  const explicit = months.findIndex((m) => question.includes(m));
  const target =
    explicit >= 0
      ? explicit + 1
      : /เดือนหน้า|เดือนถัดไป/.test(question)
        ? (month % 12) + 1
        : /เดือนที่แล้ว|เดือนก่อน/.test(question)
          ? ((month + 10) % 12) + 1
          : month;
  const named = mentionedCrops(question, result);
  let query = question;
  if (
    !named.length &&
    (explicit >= 0 ||
      /^(?:แล้ว|ถ้า|ช่วง|เดือน|ทำไม|เพราะอะไร|ปลูกได้ไหม|เหมาะไหม|ควรปลูกเมื่อ)/.test(
        question.trim(),
      )) &&
    !/ราคา|รายได้|พยากรณ์|อากาศ|ฝน|ดิน|ค่า\s*(?:ph|ec)|ปลูกอะไร|ปลูกผักอะไร|ผักอื่น/i.test(
      question,
    )
  ) {
    for (const old of previous.slice(-3).reverse()) {
      const before = mentionedCrops(old, result);
      if (before.length === 1) {
        query = "ปลูก" + before[0] + " " + question;
        break;
      }
      if (before.length) break;
    }
  }
  return { query, month: target };
}

function cropAssessment(question: string, result: Analysis, month: number) {
  const names = mentionedCrops(question, result);
  if (
    !names.length ||
    /ราคา|ขาย|กำไร|ต้นทุน|สถิติ|ผลผลิต|เก็บเกี่ยว|โรค|แมลง|ปุ๋ย|วิธีปลูก|ปลูกอย่างไร|ปลูกยังไง|รดน้ำ|ระยะห่าง|กี่วัน|กี่ต้น|กี่ไร่|พันธุ์|เพาะเมล็ด|แปรรูป/.test(
      question,
    )
  )
    return;
  if (
    !/ปลูก|เหมาะ|ฤดู|เดือนไหน|ช่วงไหน|ช่วงใด|ลงแปลง|เทียบ|ได้ไหม|ได้มั้ย|ค่า\s*ph|ดิน/i.test(
      question,
    ) &&
    !months.some((m) => question.includes(m)) &&
    question.trim() !== names[0]
  )
    return;
  const sections = names.map((name) => {
    const crop = result.crops.find((c) => c.name === name);
    const windows = result.schedules.get(name) ?? [];
    const ranges = [
      ...new Set(
        windows.map(({ data }) => {
          const start = months[Number(data.start_month) - 1],
            end = months[Number(data.end_month) - 1];
          return start === end ? start : start + "–" + end;
        }),
      ),
    ];
    const inSeason = windows.some(
      ({ data }) =>
        (month - data.start_month + 12) % 12 <=
        (data.end_month - data.start_month + 12) % 12,
    );
    const knownSoil = crop && result.ph != null;
    const verdict =
      windows.length && !inSeason
        ? "อยู่นอกช่วงปลูกที่แนะนำ"
        : knownSoil && !crop.match
          ? "ค่า pH ยังไม่ตรงช่วงที่แนะนำ"
          : inSeason && knownSoil
            ? "เหมาะปลูกเบื้องต้น"
            : inSeason
              ? "ตรงฤดูปลูก แต่ยังประเมินดินไม่ได้"
              : knownSoil
                ? "ค่าดินอยู่ในเกณฑ์ แต่ยังไม่มีข้อมูลฤดูปลูก"
                : "ข้อมูลยังไม่พอประเมิน";
    const period = ranges.length
      ? "ปฏิทินกรมส่งเสริมการเกษตรแนะนำ **" +
        ranges.join(" และ ") +
        "** เดือน" +
        months[month - 1] +
        (inSeason ? "อยู่ในช่วงนี้ครับ" : "อยู่นอกช่วงนี้ครับ")
      : "ยังไม่มีช่วงปลูกของ" + name + " ในปฏิทินที่ใช้ครับ";
    const reading =
      result.ph == null
        ? "จุดที่เลือกยังไม่มีค่า pH"
        : "ดินชั้นบนมีค่า pH ประมาณ **" + result.ph + "** จากแผนที่ HWSD";
    const soil = crop
      ? reading +
        (knownSoil ? (crop.match ? " อยู่ใน" : " อยู่นอก") : " ส่วน") +
        "ช่วง **" +
        crop.doc.data.ph_min +
        "–" +
        crop.doc.data.ph_max +
        "** ที่" +
        name +
        "รับได้ตามเกณฑ์ของ Texas A&M ครับ"
      : reading + " แต่ยังไม่มีเกณฑ์ pH ของ" + name + " ให้เทียบครับ";
    return (
      "### " +
      name +
      " เดือน" +
      months[month - 1] +
      "\n**" +
      verdict +
      "ครับ**\n\n### ช่วงปลูก\n" +
      period +
      "\n\n### สภาพดิน\n" +
      soil
    );
  });
  const w = result.weather.data;
  const weather = [
    w.temp_c != null ? "อุณหภูมิเฉลี่ย **" + w.temp_c + " °C**" : "",
    w.rain_mm != null ? "ฝนรวมเฉลี่ย **" + w.rain_mm + " มม.**" : "",
  ].filter(Boolean);
  if (weather.length)
    sections.push(
      "### อากาศเดือน" +
        months[month - 1] +
        "\n" +
        weather.join(" และ") +
        " ตามสถิติกรมอุตุนิยมวิทยา ปี ค.ศ. " +
        result.weather.metadata.period +
        " ที่สถานีห่างประมาณ " +
        result.km +
        " กม. ค่านี้เป็นค่าเฉลี่ยย้อนหลังครับ",
    );
  sections.push(
    "### ก่อนลงแปลง\nลองตรวจดินจริงและดูว่ามีน้ำพอตลอดช่วงปลูกไหม เพราะค่าจากแผนที่อาจต่างจากดินในแปลงครับ",
  );
  return sections.join("\n\n");
}

export function suggestedQuestions(
  result: Analysis,
  month: number,
  last: string,
) {
  const named = mentionedCrops(last, result);
  const ranked = result.crops.filter((c) => c.match || c.season);
  const other =
    ranked.find((c) => !named.includes(c.name)) ??
    result.crops.find((c) => !named.includes(c.name));
  const suggestions: string[] = [];
  if (named.length === 1) {
    const next = months[month % 12];
    suggestions.push("ปลูก" + named[0] + "เดือน" + next + "ได้ไหม");
  }
  suggestions.push("ปลูกอะไรดีในเดือนนี้");
  if (other) suggestions.push("ปลูก" + other.name + "เดือนนี้เหมาะไหม");
  suggestions.push("สภาพอากาศเดือนนี้", "ดินที่นี่มีข้อจำกัดอะไร", "ปริมาณฝนเดือนนี้เท่าไร");
  return suggestions.filter((q) => q !== last).slice(0, 4);
}
