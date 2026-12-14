# Green Vegetable

Green Vegetable เป็นเว็บแผนที่สำหรับเลือกผักให้เหมาะกับพื้นที่และเดือนปลูกในประเทศไทย ผู้ใช้ค้นหาตำบลหรือปักหมุดบนแผนที่เพื่อดูสภาพดิน ค่าอุณหภูมิและปริมาณฝนเฉลี่ย พร้อมเปรียบเทียบช่วงปลูกของผักแต่ละชนิด

**ดัชนีพื้นที่ครอบคลุม 77 จังหวัด รวม 7,436 ตำบลและแขวง** ระบบใช้ข้อมูลสถานีอากาศ 87 แห่ง ปฏิทินปลูกผัก 39 ชนิด และเกณฑ์ pH สำหรับพืช 10 ชนิด ปริมาณข้อมูลของแต่ละพื้นที่และแต่ละชนิดพืชต่างกัน

## Architecture

ผู้ใช้เลือกพื้นที่และเดือนบนแผนที่ ระบบนำพิกัดไปหาข้อมูลดินและสถานีอากาศใกล้ที่สุด จากนั้นเปรียบเทียบค่า pH กับช่วงที่พืชแต่ละชนิดรับได้และตรวจปฏิทินปลูก เมื่อผู้ใช้ถามต่อ ระบบจะใช้ข้อมูลของพื้นที่เดิมประกอบคำตอบ

```mermaid
flowchart TD
    User(["User"]) -->|ค้นหาตำบลหรือปักหมุด| Map["แผนที่ในเบราว์เซอร์"]
    Map -->|เลือกเดือนปลูก| Selection["พิกัดและเดือนที่เลือก"]

    Selection --> Soil["ดินและผลตรวจในพื้นที่<br/>pH และ EC"]
    Selection --> Climate["สถานีอากาศใกล้ที่สุด<br/>อุณหภูมิและฝนเฉลี่ย"]
    Selection --> Crops["ข้อมูลพืช<br/>ช่วง pH และปฏิทินปลูก"]

    Soil --> Engine["Agriculture Engine"]
    Climate --> Engine
    Crops --> Engine
    Engine --> View["แสดงสภาพพื้นที่และพืชแนะนำให้ผู้ใช้"]
    View -->|ผู้ใช้ถามต่อ| Chat["คำถามและบริบทการสนทนา"]
    Chat --> Retrieval["ค้นข้อมูลตามพื้นที่ เดือน และชื่อพืช"]

    Retrieval --> Route{"มีเกณฑ์คำนวณโดยตรงหรือไม่"}
    Route -->|มี| Direct["คำนวณจากข้อมูลต้นทาง"]
    Route -->|คำถามปลายเปิด| Gemma["Gemma 3 เรียบเรียงจากหลักฐาน"]
    Direct --> Answer["จัดหัวข้อ ตัวเลข หน่วย และไอคอน"]
    Gemma --> Answer
    Answer --> Result(["ผู้ใช้อ่านคำตอบในแชต"])
```

### การประมวลผลในเบราว์เซอร์

React รับการเลือกพื้นที่และแสดงผล ส่วน TypeScript อ่านข้อมูลที่แบ่งเป็นไฟล์ย่อยและจัดอันดับพืชจากค่า pH กับเดือนปลูก ค่า EC และสถิติอากาศแสดงประกอบการพิจารณา คะแนนความเหมาะสมใช้เฉพาะเกณฑ์ที่มีข้อมูลรองรับ

คำถามที่มีเกณฑ์ชัดเจน เช่น ช่วงปลูกและค่าดิน ตอบได้ทันทีจากฐานข้อมูลแม้โมเดลยังโหลดอยู่ สำหรับคำถามปลายเปิด ระบบค้นข้อมูลที่เกี่ยวข้องและส่งให้ Gemma 3 ผ่าน wllama พร้อมประวัติไม่เกินสองรอบล่าสุด การเปลี่ยนพื้นที่หรือเดือนบนแผนที่จะเริ่มบทสนทนาใหม่

## Project Structure

| Path | หน้าที่ |
|---|---|
| `src/app` | หน้าจอแผนที่ แชต การตั้งค่า และ Rich Text |
| `src/map` | ผู้ให้บริการแผนที่และขอบเขตประเทศไทย |
| `src/agriculture` | ดัชนีพื้นที่ การอ่านดินและอากาศ การประเมินพืช และการค้นข้อมูล |
| `src/ai` | การโหลดโมเดล คำสั่งสำหรับ Gemma และการตอบแบบสตรีม |
| `public/data` | ข้อมูลต้นทาง JSON และกริดดินแบบ binary |
| `public/crops` | ภาพประกอบพืช |
| `scripts` | สร้างข้อมูลย่อย ตรวจความครบถ้วน และวัดเวลาค้นหา |
| `tests` | ชุดทดสอบข้อมูล การตอบคำถาม และตัวจำลองโมเดล |
| `deploy` | HTTP server สำหรับติดตั้งด้วย Bun |
| `docs` | ไฟล์เว็บไซต์แบบ Static และเครดิตภาพ |
| `release` | ผลลัพธ์จาก `bun run build` สำหรับ Bun หรือ Docker |

## Installation & Usage

ขั้นตอนนี้สำหรับพัฒนาหรือ build ใหม่ ใช้ Bun ตาม [คู่มือการติดตั้ง](https://bun.com/docs/installation) รุ่นที่ใช้ทดสอบคือ 1.4.5 ให้เปลี่ยนตำแหน่งโครงการในคำสั่งหากเก็บไว้ที่อื่น

### Windows PowerShell

```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

เปิด PowerShell ใหม่แล้วรัน

```powershell
Set-Location "$env:USERPROFILE\Desktop\green-vegetable"
bun --version
bun install --frozen-lockfile
bun run dev
```

### Linux

ตัวอย่างสำหรับ Ubuntu และ Debian

```bash
sudo apt-get update
sudo apt-get install -y curl unzip
curl -fsSL https://bun.com/install | bash -s "bun-v1.4.5"
export PATH="$HOME/.bun/bin:$PATH"
cd ~/green-vegetable
bun --version
bun install --frozen-lockfile
bun run dev
```

เปิด [Development server](http://127.0.0.1:5173) หรือ URL ที่ Vite แสดงใน Terminal ใช้ Ctrl+C เพื่อหยุดเซิร์ฟเวอร์ การเปิดไฟล์ HTML โดยตรงผ่าน `file://` จะไม่ให้สภาพแวดล้อมที่เว็บต้องใช้

### Test & Benchmark

```sh
bun run chunks
bun test
bun run bench
```

คำสั่ง `chunks` สร้างไฟล์บีบอัด 82 ไฟล์สำหรับเครื่องพัฒนาและ Bun server ทั้ง dev และ build สร้างชุดนี้ให้อัตโนมัติ

Benchmark วัดการค้นพื้นที่และจัดชุดหลักฐาน 500 ครั้งต่อรอบหลังโหลดข้อมูลเข้าหน่วยความจำ รายงานค่ามัธยฐานของห้ารอบ ไม่รวมเครือข่ายและเวลาสร้างคำตอบของโมเดล

## Configuration

ค่าเริ่มต้นใช้ได้ทันที หากต้องการเปลี่ยนค่า ให้คัดลอก `.env.example` เป็น `.env.local` หรือสร้างไฟล์นี้เองที่ root ของโครงการ หลีกเลี่ยงการอัปโหลดไฟล์ environment ที่ใช้งานจริง

| ตัวแปร | ค่าเริ่มต้น | การใช้งาน |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | ว่าง | Google Maps สำหรับ dev และ Bun build เท่านั้น |
| `VITE_ENABLE_GEMMA` | `true` | ตั้งเป็น `false` ก่อน build หากต้องการปิดการดาวน์โหลดและใช้งานโมเดล |
| `VITE_USE_WEBGPU` | `false` | เปิด WebGPU บนอุปกรณ์ที่รองรับ ค่าเริ่มต้นใช้ CPU หนึ่งเธรด |
| `HOST` | `127.0.0.1` | ที่อยู่สำหรับ Bun server |
| `PORT` | `4176` | พอร์ตสำหรับ Bun server |

ตัวแปรที่ขึ้นต้นด้วย `VITE_` ถูกอ่านเมื่อ build และอาจปรากฏในไฟล์ที่ส่งไปยังเบราว์เซอร์ หลังเปลี่ยนค่าให้ build ใหม่ หากใช้ Google Maps ให้จำกัดคีย์ตามโดเมนและ [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/load-maps-js-api)

## Self-hosted Production

สำหรับเครื่องที่ให้บริการเว็บเอง ใช้คำสั่งชุดเดียวกันบน Windows และ Linux

```sh
bun install --frozen-lockfile
bun run build
bun test
bun run start
```

เปิด [Green Vegetable](http://127.0.0.1:4176) และตรวจ [Health check](http://127.0.0.1:4176/healthz) ซึ่งควรตอบ `ok` เซิร์ฟเวอร์อ่านเฉพาะไฟล์ใน `release` ให้เริ่มเซิร์ฟเวอร์ใหม่หลัง build ทุกครั้ง เมื่อใช้กับโดเมนจริงให้วาง reverse proxy ที่ root path และเปิด HTTPS

### Docker

ใช้ Docker Engine บน Linux หรือ Docker Desktop ในโหมด Linux containers บน Windows

```sh
docker build -t green-vegetable:local .
docker run -d --name green-vegetable --restart unless-stopped -p 127.0.0.1:4176:4176 green-vegetable:local
docker logs green-vegetable
```

## ข้อมูลและความเป็นส่วนตัว

เว็บใช้พิกัดตำบลที่ใกล้ที่สุดเพื่อแสดงชื่อพื้นที่ จึงอาจคลาดเคลื่อนตามแนวเขตปกครอง พื้นที่ที่มีเพียงพิกัดระดับอำเภอจะใช้พิกัดนั้นเพื่อตรวจสถานีอากาศเท่านั้น

| ข้อมูล | ที่มาและข้อจำกัด |
|---|---|
| ดิน | [FAO และ IIASA HWSD v2.0](https://www.fao.org/family-farming/detail/en/c/1635950/) เป็นค่าประมาณจากกริดราว 1 กม. ที่ความลึก 0–20 ซม. ควรตรวจดินในแปลงก่อนตัดสินใจ |
| ผลตรวจดิน | [กรมพัฒนาที่ดิน](https://lddcatalog.ldd.go.th/dataset/osd01) มีข้อมูลเฉพาะบางพื้นที่ ต้องตรวจวิธีสกัดก่อนเทียบค่า EC กับเกณฑ์ ECe |
| อากาศ | [กรมอุตุนิยมวิทยา](https://ubonmet.tmd.go.th/files/MetInfo/climate_normal.pdf) ค่าเฉลี่ยย้อนหลังของสถานีใกล้เคียง ใช้ดูแนวโน้มรายเดือน |
| พืช | [กรมส่งเสริมการเกษตร](https://esc.doae.go.th/wp-content/uploads/2019/07/home-grown_vegetable-.pdf) และ [Texas A&M](https://aggie-horticulture.tamu.edu/vegetable/guides/organic-vegetable-production-guide/appendix-of-useful-tables/) ใช้เปรียบเทียบฤดูปลูกและช่วง pH เบื้องต้น |
| สถิติ | [สำนักงานเศรษฐกิจการเกษตร](https://oae.go.th/uploads/files/2026/04/02/db0b6b4ca1f024ea.pdf) เป็นข้อมูลตามปีที่ระบุ |
| แผนที่ | [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) และ [ข้อมูลเขตการปกครอง](https://github.com/DevelopedbyWill/thailand-canonical-admin-names) สำหรับแสดงภาพรวมและค้นพื้นที่ |

ข้อความแชตประมวลผลในเบราว์เซอร์ ประวัติอยู่ในหน่วยความจำและถูกล้างเมื่อเปลี่ยนพื้นที่หรือเดือน ตำแหน่งที่บันทึกและขนาดตัวอักษรเก็บใน localStorage การเปิดแผนที่ทำให้เบราว์เซอร์ขอภาพตามบริเวณที่ดูจากผู้ให้บริการแผนที่ การโหลดโมเดลต้องติดต่อ Hugging Face และเบราว์เซอร์บางรุ่นอาจโหลดส่วนเสริมจาก CDN

[Gemma 3 270M Instruct Q4_K_M](https://huggingface.co/gguf-org/gemma-3-270m-it-gguf) ใช้แคชของเบราว์เซอร์และอาจดาวน์โหลดใหม่หลังล้างข้อมูล โมเดลอาจตอบคลาดเคลื่อน ให้ตรวจตัวเลขกับข้อมูลพื้นที่และแหล่งอ้างอิง ข้อกำหนดการใช้โมเดลอยู่ที่ [Gemma Terms of Use](https://ai.google.dev/gemma/terms)

## Brand assets

[โลโก้ SVG](public/green-vegetable.svg) ใช้เส้นถนนแบ่งรูปผลไม้เป็นแปลงเพาะปลูก ใช้ที่หัวเว็บ ไอคอนแท็บ และหน้าโหลด ส่วน [โลโก้ PNG](green-vegetable-logo.png) มีพื้นหลังโปร่งใสสำหรับสื่อแนะนำโครงการ

[หมุดต้นกล้า](public/planting-pin.svg) แสดงจุดปลูกผักบน Google Maps และ Leaflet ปลายหมุดชี้พิกัดที่เลือก กดที่ต้นกล้าเพื่อขยายแผนที่ไปยังจุดนั้น

## Credits

ภาพผักจาก [PNGimg](https://pngimg.com/license) อยู่ภายใต้ CC BY-NC 4.0 ชุดนี้จัดไว้สำหรับสาธิตโดยไม่แสวงหากำไร ดู [รายการภาพ](docs/ASSETS.md) และ [เครดิตข้อมูล](NOTICE.md) หากปรับใช้กับบริการที่มีผู้ใช้จำนวนมาก ให้ตรวจ [นโยบายการใช้แผนที่ OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) และเงื่อนไขของผู้ให้บริการที่เลือก
