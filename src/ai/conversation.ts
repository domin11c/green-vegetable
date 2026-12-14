import type { Turn } from "./prompt";

const words = new Map(
  Object.entries({
    แมว: "cat",
    สุนัข: "dog",
    หมา: "dog",
    นก: "bird",
    น้ำ: "water",
    ดิน: "soil",
    อากาศ: "air",
    ฝน: "rain",
    แสงแดด: "sunlight",
    เมล็ดพันธุ์: "seed",
    ปุ๋ย: "fertilizer",
    ผัก: "vegetable",
    ผลไม้: "fruit",
    ข้าว: "rice",
    เกษตรกร: "farmer",
    ต้นกล้า: "seedling",
    มะเขือเทศ: "tomato",
    ผักกาดหอม: "lettuce",
    แตงกวา: "cucumber",
    แครอต: "carrot",
    ข้าวโพด: "corn",
    กระเทียม: "garlic",
    หอมหัวใหญ่: "onion",
    มันฝรั่ง: "potato",
    กะหล่ำปลี: "cabbage",
    บรอกโคลี: "broccoli",
    พริก: "chili pepper",
    ผักชี: "coriander",
    สวัสดี: "hello",
    ขอบคุณ: "thank you",
  }),
);

const greeting =
  /^(?:(?:สวัสดี|หวัดดี)ตอน(?:เช้า|บ่าย|เย็น|ค่ำ)|สวัสดี+|สวัดดี+|สวสดี+|หวัดดียามเช้า|หวัดดี+|ดีจ้า+|ดีครับ|ดีค่ะ|อรุณสวัสดิ์|ฮัลโหล+|ฮาย+|(?:hello+|hey+|hi+|good morning)(?![a-z]))(?:ครับผม(?=$|[\s!?.])|ครับ|คับ|ค่ะ|คะ|จ้า+|จ้ะ|ฮะ|ค่า+)?[\s,!?！？.ๆ🙏👋😊~]*/iu;
const courtesy = /(?:นะครับ|นะคะ|ครับผม|ครับ|คับ|ค่ะ|คะ|ฮะ|จ้า+|ค่า+|นะ|จ้ะ)+$/u;
const topics =
  /ปลูก|เกษตร|พืช|ผัก|(?<!เ)ดิน|ปุ๋ย|รดน้ำ|ให้น้ำ|เพาะ|เก็บเกี่ยว|ต้นไม้|แปลง(?:นี้|ผัก|นา|ที่)|เมล็ด|ฝน|อุณหภูมิ|อากาศ|ความเร็วลม|^ลม|องศา|ฤดู|ความชื้น|พื้นที่นี้|พีเอช|อีซี|(?:^|[^a-z])(?:ph|ece?|soil|planting|weather)(?![a-z])/i;
const followUp =
  /^(?:แล้ว(?:ถ้า|เดือน|ช่วง|ฤดู|ที่นี่|มัน|อัน|ตัว|ต้อง|ควร|ทำไม)|ถ้า(?:เป็น)?เดือน|ทำไม(?:ล่ะ|ถึง|เหรอ|$)|เพราะอะไร|สรุป|ขอรายละเอียด|ขยายความ|อธิบายเพิ่ม|เหมาะไหม|เดือน|ช่วงไหน|ต้องทำยังไง)/;

export function conversation(
  message: string,
  history: Turn[],
  crops: string[],
) {
  const original = message.trim();
  const match = original.match(greeting);
  const query = original.slice(match?.[0].length ?? 0).trim();
  const short = query
    .toLowerCase()
    .replace(/[\s!?！？.,~ๆ🙏👋😊]+/gu, "")
    .replace(courtesy, "");
  const intro = match ? "สวัสดีครับ " : "";
  const reply = (answer: string) => ({
    query,
    answer: intro + answer,
    agricultural: false,
  });
  const english = original
    .replace(/[\s?？]/g, "")
    .replace(courtesy, "")
    .match(
      /^(?:คำว่า)?(.+?)(?:ภาษาอังกฤษ|เป็นภาษาอังกฤษ)(?:คืออะไร|เรียกว่าอะไร|เขียนยังไง|ว่าอะไร)?$/,
    );
  if (english && words.has(english[1]))
    return {
      query: original,
      answer: english[1] + " ภาษาอังกฤษคือ **" + words.get(english[1]) + "** ครับ",
      agricultural: false,
    };
  if (
    /^(?:เมืองหลวง(?:ของ)?(?:ประเทศ)?ไทย(?:คือ|ชื่อ|คือเมือง|คือจังหวัด)?(?:อะไร|ที่ไหน)|(?:ประเทศไทย|ไทย)มีเมืองหลวงชื่ออะไร)$/.test(
      short,
    )
  )
    return reply("เมืองหลวงของประเทศไทยคือ **กรุงเทพมหานคร** หรือ Bangkok ครับ");
  if (/^(?:ประเทศไทย|ไทย|เมืองไทย)มีกี่จังหวัด$/.test(short))
    return reply(
      "ประเทศไทยมี **76 จังหวัด** และกรุงเทพมหานครซึ่งเป็นเขตปกครองพิเศษ รวมเป็น 77 พื้นที่ระดับจังหวัดครับ",
    );
  if (/^(?:ประเทศไทย|ไทย|เมืองไทย)มีกี่ภาค$/.test(short))
    return reply(
      "ถ้าแบ่งตามภูมิศาสตร์ ประเทศไทยมี **6 ภาค** ได้แก่ ภาคเหนือ ภาคตะวันออกเฉียงเหนือ ภาคกลาง ภาคตะวันออก ภาคตะวันตก และภาคใต้ครับ",
    );
  if (/^ทำไม(?:ท้อง)?ฟ้า(?:ถึง|จึง)?(?:เป็น|มี)?สีฟ้า$/.test(short))
    return reply(
      "แสงแดดมีหลายสีรวมกันครับ เมื่อผ่านอากาศ โมเลกุลของอากาศจะกระเจิงแสงสีฟ้าได้มากกว่าแสงสีแดง เราจึงเห็นแสงสีฟ้าจากหลายทิศทางบนท้องฟ้าครับ",
    );
  const math = short.match(
    /^(?:ช่วยคำนวณ|คำนวณ)?(-?\d{1,7}(?:\.\d{1,3})?)([+*/×÷-]|บวก|ลบ|คูณ|หาร)(-?\d{1,7}(?:\.\d{1,3})?)(?:=|ได้เท่าไร|เท่ากับเท่าไร|เท่ากับเท่าไหร่|เท่าไหร่|เท่าไร)?$/,
  );
  if (math) {
    const a = Number(math[1]),
      b = Number(math[3]);
    const op = math[2];
    if (["/", "÷", "หาร"].includes(op) && b === 0)
      return reply("หารด้วยศูนย์ไม่ได้ครับ");
    const value = ["+", "บวก"].includes(op)
      ? a + b
      : ["-", "ลบ"].includes(op)
        ? a - b
        : ["*", "×", "คูณ"].includes(op)
          ? a * b
          : a / b;
    const formatted = value.toLocaleString("th-TH", {
      maximumSignificantDigits: 15,
    });
    return reply("ผลลัพธ์คือ **" + formatted + "** ครับ");
  }
  if (match && !short) {
    return reply(
      history.length
        ? "ยินดีที่ได้คุยกันอีกครั้งครับ วันนี้อยากคุยเรื่องอะไรครับ"
        : "ผมเป็นผู้ช่วยของ Green Vegetable วันนี้อยากคุยเรื่องอะไรครับ",
    );
  }
  if (/^(?:วันนี้)?(?:วันอะไร|วันที่เท่าไหร่|วันที่เท่าไร|วันที่อะไร)$/.test(short)) {
    const date = new Intl.DateTimeFormat("th-TH", {
      dateStyle: "full",
      timeZone: "Asia/Bangkok",
    }).format(new Date());
    return reply("วันนี้ตามเวลาประเทศไทยคือ" + date + "ครับ");
  }
  if (/^(?:ตอนนี้)?(?:กี่โมง|เวลาเท่าไร|เวลาเท่าไหร่)(?:แล้ว)?$/.test(short)) {
    const time = new Intl.DateTimeFormat("th-TH", {
      timeStyle: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date());
    return reply("ตอนนี้เวลา " + time + " น. ตามเวลาประเทศไทยครับ");
  }
  if (
    /^(คุณ|เธอ|นาย|พี่|บอท)?(ชื่ออะไร|คือใคร|เป็นใคร|เป็นอะไร|ชื่อว่าอะไร|เป็นaiไหม|แนะนำตัวหน่อย|แนะนำตัว|whoareyou)$/.test(
      short,
    )
  )
    return reply(
      "ผมเป็นผู้ช่วย AI ของ **Green Vegetable** ครับ คุยเรื่องทั่วไปกับผมได้ หรือให้ผมช่วยดูว่าพื้นที่ที่เลือกเหมาะกับผักชนิดไหนก็ได้ครับ",
    );
  if (
    /^(คุณ|ที่นี่|เว็บนี้|ช่วย|คุณช่วย|คุณทำ)?(ทำอะไรได้บ้าง|ช่วยอะไรได้บ้าง|อะไรได้บ้าง|ถามอะไรได้บ้าง|คุยเรื่องทั่วไปได้ไหม|ใช้งานยังไง|ใช้ยังไง|ช่วยหน่อย|ขอความช่วยเหลือ|help)$/.test(
      short,
    )
  )
    return reply(
      "คุยเรื่องทั่วไปหรือถามเรื่องปลูกผักได้ครับ ถ้าอยากดูแปลงของตัวเอง ให้เลือกจุดบนแผนที่แล้วลองถามผมว่า\n\n- เดือนนี้ปลูกอะไรดี\n- ดินที่นี่เป็นยังไง\n- ปลูกมะเขือเทศเดือนนี้เหมาะไหม\n\nหรือพิมพ์คำถามของคุณเองได้เลยครับ",
    );
  if (
    /^(คุณ|วันนี้|คุณวันนี้)?(สบายดี(ไหม|มั้ย|หรือเปล่า|ป่าว)|เป็น(ยังไง|ไง|อย่างไร)(บ้าง)?|howareyou)$/.test(
      short,
    )
  )
    return reply("ผมสบายดีครับ ขอบคุณที่ถาม แล้ววันนี้คุณเป็นยังไงบ้างครับ");
  if (/^(ผม|ฉัน|เรา|หนู)?(ก็)?สบายดี(เหมือนกัน)?$/.test(short))
    return reply("ดีใจที่ได้ยินแบบนั้นครับ วันนี้มีอะไรอยากเล่าให้ฟังไหมครับ");
  if (
    /^(ขอบคุณ|ขอบใจ|แต๊งกิ้ว|thanks|thankyou)(มาก|มากๆ|สำหรับคำตอบ|สำหรับข้อมูล)?$/.test(
      short,
    )
  )
    return reply("ยินดีครับ ถ้ามีอะไรสงสัยอีก ถามผมได้เลยครับ");
  if (
    /^(ลาก่อน|ไปก่อน|ไปแล้ว|บ๊ายบาย|บาย+|ไว้คุยกัน|bye|goodbye|ฝันดี|ราตรีสวัสดิ์)$/.test(
      short,
    )
  )
    return reply("ขอให้พักผ่อนเต็มที่ แล้วคุยกันใหม่ครับ");
  if (
    /^(โอเค|โอเคเลย|รับทราบ|เข้าใจแล้ว|ตกลง|ok|okay|เยี่ยม|ดีมาก)$/.test(short) ||
    /^(ครับ|ค่ะ|คับ)$/.test(query)
  )
    return reply("ครับผม ถ้าอยากคุยต่อ ผมอยู่ตรงนี้ครับ");
  if (/^(อยู่ไหม|อยู่มั้ย|คุยได้ไหม|ทำอะไรอยู่|ทดสอบ|test|ดี)$/.test(short))
    return reply("ผมอยู่ตรงนี้ครับ มีอะไรอยากถามหรืออยากเล่าให้ฟังไหมครับ");
  if (
    /^(วันนี้)?(ผม|ฉัน|เรา)?(เหนื่อย|เหงา|เครียด|เศร้า|เบื่อ)(มาก|จัง|สุดๆ)?$/.test(short)
  )
    return reply("ผมพร้อมฟังครับ อยากเล่าให้ฟังไหมว่าเกิดอะไรขึ้นบ้างครับ");
  const aboutArea = (s: string) =>
    topics.test(s) || crops.some((name) => s.includes(name));
  const agricultural =
    aboutArea(query) ||
    (followUp.test(short) &&
      history.slice(-2).some((t) => t.agricultural ?? aboutArea(t.question)));
  return { query: query || original, answer: undefined, agricultural };
}
