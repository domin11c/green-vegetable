import { expect, test } from "bun:test";
import { conversation } from "../src/ai/conversation";
import { promptParts } from "../src/ai/prompt";

const crops = ["มะเขือเทศ", "ผักชี"];
const field = {
  question: "ปลูกมะเขือเทศเดือนนี้เหมาะไหม",
  answer: "ดิน pH 6.3",
  agricultural: true,
};
const chat = (q: string) => conversation(q, [field], crops);
test("social replies work while Gemma is unavailable", () => {
  for (const q of [
    "สวัสดี",
    "หวัดดีค่ะ 🙏",
    "สวัสดีครับ สบายดีไหม",
    "Hello!",
    "hi",
    "คุณคือใคร",
    "แนะนำตัวหน่อย",
    "คุณทำอะไรได้บ้าง",
    "วันนี้เหนื่อยมาก",
    "ขอบคุณมากนะครับ",
    "ลาก่อน",
    "วันนี้วันอะไร",
    "ตอนนี้กี่โมงแล้ว",
  ]) {
    const result = chat(q);
    expect(result.answer?.endsWith("ครับ"), q).toBe(true);
    expect(result.agricultural).toBe(false);
    expect(result.answer).not.toContain("pH");
  }
});
test("a greeting never swallows a real question", () => {
  expect(chat("สวัสดีครับ ปลูกอะไรดี").query).toBe("ปลูกอะไรดี");
  expect(chat("สวัสดีครับผมอยากปลูกผัก").query).toBe("ผมอยากปลูกผัก");
  for (const q of [
    "สวัสดีค่ะ มะเขือเทศ",
    "แล้วเดือนเมษายนล่ะ",
    "ขอบคุณ แล้วผักชีล่ะ",
    "pH และ EC",
    "ดินที่นี่เป็นยังไง",
    "เดือนนี้ปลูกอะไรดี",
  ]) {
    expect(chat(q).agricultural, q).toBe(true);
    expect(chat(q).answer).toBeUndefined();
  }
});
test("general chat has its own prompt and history", () => {
  const prev = {
    question: "เล่านิทาน",
    answer: "กระต่ายบนดวงจันทร์",
    agricultural: false,
  };
  const { head, tail } = promptParts("เล่าต่อหน่อย", [field, prev], false);
  expect(head).toContain(prev.answer);
  expect(head).not.toContain("pH");
  expect(head).not.toContain("หลักฐาน");
  expect(tail).toContain("เล่าต่อหน่อย");
  for (const q of [
    "สวัสดี ทำไมท้องฟ้าถึงเป็นสีฟ้า",
    "เดินเล่นที่ไหนดี",
    "history of music",
    "ช่วยเขียนกลอนหน่อย",
  ]) {
    expect(chat(q).agricultural).toBe(false);
    expect(chat(q).answer).toBeUndefined();
  }
});
