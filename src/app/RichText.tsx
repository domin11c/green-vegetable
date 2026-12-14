import Markdown from "react-markdown";
import {
  BookOpen,
  CalendarDays,
  CircleAlert,
  CloudRain,
  Coins,
  Droplets,
  FlaskConical,
  Info,
  Leaf,
  Lightbulb,
  MapPin,
  Shovel,
  Sprout,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

const topics: [RegExp, LucideIcon, string][] = [
  [/ปลูกได้ในช่วง/, Sprout, "plant"],
  [/ที่มา|แหล่งข้อมูล|อ้างอิง/, BookOpen, "reference"],
  [/ควรทำ|แนะนำให้|ขั้นตอน|ก่อนเริ่ม|ก่อนลงแปลง|วิธีดูแล/, Lightbulb, "advice"],
  [/ระวัง|ข้อจำกัด|ความเสี่ยง/, CircleAlert, "advice"],
  [/ต่ำสุด|เย็นที่สุด/, ThermometerSnowflake, "rain"],
  [/สูงสุด|ร้อนที่สุด/, ThermometerSun, "temperature"],
  [/อุณหภูมิ|อากาศเดือน|°C|องศา|ร้อน|เย็น/, Thermometer, "temperature"],
  [/ฝน|มม\./, CloudRain, "rain"],
  [/ความชื้น|รดน้ำ|ให้น้ำ|แหล่งน้ำ/, Droplets, "water"],
  [/ความเร็วลม|ลมเฉลี่ย|นอต/, Wind, "wind"],
  [/\bECe?\b|เค็ม|เกลือ|ไฟฟ้า|dS\/m/i, Zap, "ec"],
  [/\bpH\b|กรด|ด่าง/i, FlaskConical, "ph"],
  [/ดิน|ปุ๋ย/, Shovel, "soil"],
  [/ราคา|ต้นทุน|รายได้/, Coins, "money"],
  [/พืช|ปลูก|ผัก|พันธุ์/, Sprout, "plant"],
  [/ฤดู|เดือน|ปฏิทิน/, CalendarDays, "season"],
  [/พื้นที่|จังหวัด|ตำบล|พิกัด/, MapPin, "location"],
  [/สรุป|คำตอบ/, Leaf, "summary"],
];

export function TopicIcon({ label }: { label: string }) {
  const [, Icon, topic] = topics.find(([pattern]) => pattern.test(label)) ?? [
    null,
    Info,
    "info",
  ];
  return (
    <span className={"topic-icon " + topic} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function RichText({ text }: { text: string }) {
  const content = text.replace(/^#{1,6}\s+(.+)$/gm, "### $1");
  const lines = content.split("\n");
  const structured = /^### /m.test(content);
  return (
    <div className="reply">
      {!structured && (
        <h3>
          <TopicIcon label={text} />
          <span>คำตอบสำหรับพื้นที่นี้</span>
        </h3>
      )}
      <Markdown
        skipHtml
        allowedElements={[
          "p",
          "strong",
          "em",
          "ul",
          "li",
          "ol",
          "h3",
          "br",
          "blockquote",
          "code",
        ]}
        unwrapDisallowed
        components={{
          strong: ({ children }) => (
            <strong
              className={
                typeof children === "string" &&
                /^\d+(\.\d+)? (°C|วัน|%|นอต|มม\.|dS\/m)$/.test(children)
                  ? "number-unit"
                  : undefined
              }
            >
              {children}
            </strong>
          ),
          h3: ({ children, node }) => (
            <h3>
              <TopicIcon
                label={lines[(node?.position?.start.line ?? 1) - 1] ?? ""}
              />
              <span>{children}</span>
            </h3>
          ),
          li: ({ children, node }) => {
            const line = lines[(node?.position?.start.line ?? 1) - 1] ?? "";
            return (
              <li>
                <TopicIcon label={line} />
                <div>{children}</div>
              </li>
            );
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
