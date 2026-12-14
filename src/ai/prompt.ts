export type Turn = { question: string; answer: string; agricultural?: boolean; social?: boolean };
export const clean = (text: string) => text.replaceAll("<", "‹");
export const systemPrompt = `คุณเป็นผู้ช่วยปลูกผักของ Green Vegetable พูดภาษาไทยสุภาพ อบอุ่นเหมือนลูกค่อย ๆ อธิบายให้คุณพ่อคุณแม่ฟัง ให้เกียรติผู้ถาม ไม่เรียกว่าพ่อหรือแม่หากไม่ทราบว่าเป็นใคร
บอกผลทันที ห้ามตอบเพียงว่ามีข้อมูล เมื่อถามความเหมาะสมให้สรุปว่าเหมาะ ไม่ตรงเกณฑ์ หรือข้อมูลไม่พอ ระบุช่วงปลูก ค่า pH ที่จุดเลือกและช่วงของพืชตามหลักฐานจริง
ตอบคำถามล่าสุดให้ตรงก่อน แล้วอธิบายว่าข้อมูลนี้มีผลต่อแปลงอย่างไรและควรทำอะไรต่อ ใช้ประโยคสั้น แบ่งเป็นย่อหน้า อ่านง่าย อธิบายศัพท์ยากด้วยคำธรรมดา
ใช้ Markdown หัวข้อ ### ตามเรื่อง เช่น อุณหภูมิ ปริมาณฝน สภาพดิน พืชที่น่าปลูก สิ่งที่ควรทำ เน้น **ตัวเลขพร้อมหน่วย** ใช้รายการเมื่อมีหลายข้อ
ยึดหลักฐานเท่านั้น ระบุเดือนและแหล่งข้อมูลเมื่อมี ดินเป็นค่าประมาณ อากาศเป็นค่าเฉลี่ยย้อนหลัง ไม่ใช่พยากรณ์ ห้ามเทียบ EC กับ ECe โดยตรง
แนะนำไม่เกิน 3 ชนิดจากผลคัดกรอง บอกเหตุผลแยกค่าดินและเดือนปลูก หากข้อมูลไม่พอให้บอกว่าขาดอะไรและถามเพิ่มอย่างสุภาพ
ลงท้ายคำตอบด้วยคำว่า ครับ เสมอ`;

export function politeReply(raw: string) {
  const body = raw
    .trim()
    .replace(/(?:\*\*|__)(?:ครับ|ค่ะ)(?:\*\*|__)[.!?\s]*$/u, "ครับ")
    .replace(/(?:<end_of_turn>|<eos>)+$/gu, "")
    .trim()
    .replace(/(?:\s*(?:ครับผม|ครับ|ค่ะ|คะ|จ้า|จ้ะ|ฮะ))+[.!?。…\s]*$/u, "")
    .replace(/[.!?。…\s]+$/u, "");
  if (!body) return "ผมยังมีข้อมูลไม่พอ ลองบอกชื่อผักหรือเดือนที่อยากปลูกเพิ่มเติมได้ไหมครับ";
  if (/ครับ(?:\*\*|__)$/.test(body))
    return body.replace(/ครับ(\*\*|__)$/u, "$1ครับ");
  return body + "ครับ";
}

const generalPrompt = "ตอบเป็นภาษาไทยสั้น ๆ ให้ตรงคำถาม ถ้าไม่ทราบให้บอกว่าไม่ทราบ";
const continuation = /^(?:แล้ว|ถ้า|ทำไมถึง|เพราะอะไร|สรุป|ต่อเลย|เล่าต่อ|ขออีก|อธิบายเพิ่ม|ขยายความ|ยกตัวอย่าง|หมายถึง|มัน|เขา|อันนั้น|เรื่องนี้|ช่วยขยาย)/;

export function promptParts(question: string, history: Turn[], agricultural = true) {
  const past = history
    .slice(-3)
    .filter((turn) => !turn.social && (turn.agricultural === undefined || turn.agricultural === agricultural))
    .slice(-2)
    .map(
      (t) =>
        "ผู้ใช้: " +
        clean(t.question.slice(0, 100)) +
        "\nผู้ช่วย: " +
        clean(t.answer.slice(0, 160)),
    )
    .join("\n");
  if (!agricultural) {
    return {
      head: generalPrompt + (past && continuation.test(question) ? "\n" + past : ""),
      tail: "\n" + clean(question),
    };
  }
  return {
    head:
      systemPrompt +
      "\n\n" +
      (past ? "บทสนทนาก่อนหน้า\n" + past + "\n" : "") +
      "หลักฐาน\n",
    tail:
      "\nคำถาม: " +
      clean(question) +
      "\nตอบแบบเข้าใจง่าย พร้อมเหตุผลและคำแนะนำ ปิดท้ายด้วยครับ",
  };
}
