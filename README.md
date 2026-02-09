# PWA Offline with Dexie (pwa-offline-dexie)

คู่มือนี้อธิบายการตั้งค่าและการใช้งานโปรเจคเพื่อให้เป็น Progressive Web App (PWA) ที่รองรับโหมดออฟไลน์โดยใช้ Dexie (IndexedDB wrapper)

ส่งต่อเจตนารมณ์ให้คนต่อไป จาก Kriwich_o สู่คนรุ่นหลัง :)

**โครงร่างสั้นๆ**
- **Framework:** Angular
- **Service Worker:** ใช้ไฟล์คอนฟิก [ngsw-config.json](ngsw-config.json)
- **Local DB:** Dexie ใช้เก็บข้อมูลออฟไลน์ (ไฟล์หลัก: [src/app/services/dexieDb.ts](src/app/services/dexieDb.ts))
- **UI ตัวอย่าง:** คอมโพเนนต์ Dexie (ดูที่ [src/app/components/dexie/dexie.ts](src/app/components/dexie/dexie.ts))

## เริ่มต้น (Prerequisites)
- Node.js (แนะนำ v16+)
- npm
- Angular CLI (ถ้าต้องการ run คำสั่ง `ng build` หรือ `ng add`)

## ติดตั้งและรันโปรเจค
1. ติดตั้ง dependencies:

```
npm install
```

2. รันในโหมดพัฒนา (development):

```
npm start
```

หรือใช้สคริปต์ที่มีใน `server/` หากต้องการรันฝั่ง Node server: ดู [server/index.js](server/index.js)

3. สร้าง build สำหรับ production:

```
npm run build
```

หมายเหตุ: โปรเจคนี้มีไฟล์ manifest อยู่ที่ `public/manifest.webmanifest` และไอคอนใน `public/icons/` เพื่อให้เบราว์เซอร์สามารถติดตั้งเป็น PWA

## การทำงานของ PWA และ Service Worker
- Angular service worker ถูกกำหนดด้วยไฟล์ [ngsw-config.json](ngsw-config.json) — ปรับแต่งแคชและ asset groups ที่นี่
- เมื่อติดตั้งแอปในเบราว์เซอร์, service worker จะช่วยให้ไฟล์ static ถูกให้บริการจากแคชเมื่อออฟไลน์

การตั้งค่าหลักที่ควรตรวจสอบ:
- `ngsw-config.json` — ตรวจสอบ `assetGroups` และ `dataGroups` ตามความต้องการของแอป
- `public/manifest.webmanifest` — ตั้งค่าชื่อ, สีพื้นหลัง, และไอคอน

## Dexie (IndexedDB) — เก็บข้อมูลออฟไลน์
- โมดูล Dexie อยู่ที่: [src/app/services/dexieDb.ts](src/app/services/dexieDb.ts)
- ตัวอย่างการเรียกใช้งานจากคอมโพเนนต์: [src/app/components/dexie/dexie.ts](src/app/components/dexie/dexie.ts)
- มีบริการซิงค์อยู่ที่: [src/app/services/sync.service.ts](src/app/services/sync.service.ts)

แนวคิดการใช้งาน:
- เมื่อผู้ใช้ทำงานขณะออฟไลน์ ข้อมูลจะถูกบันทึกลง Dexie/IndexedDB
- ขณะออนไลน์อีกครั้ง `sync.service.ts` จะพยายามส่งข้อมูลไปยังเซิร์ฟเวอร์และเคลียร์/อัพเดตสถานะใน DB

ตัวอย่างโค้ดสั้นๆ (แนวคิด):

```ts
// เปิด DB (ดูไฟล์ dexieDb.ts)
db.items.add({ id: 1, title: 'ตัวอย่าง' })
const all = await db.items.toArray()
```

## ทดสอบโหมดออฟไลน์
1. เปิด Chrome DevTools -> Application -> Service Workers ดูว่า service worker ลงทะเบียนสำเร็จหรือไม่
2. ใน DevTools -> Network เลือก `Offline` เพื่อจำลองการออฟไลน์
3. โหลดหน้าแอปที่เคยเปิดแล้ว (cached) และลองใช้งานฟีเจอร์ที่เก็บข้อมูลด้วย Dexie
4. กลับมาออนไลน์และตรวจสอบว่า `sync.service.ts` ทำงานส่งข้อมูลไปยัง API สำเร็จ

## Debugging / การล้างฐานข้อมูล
- ลบข้อมูล IndexedDB ใน DevTools -> Application -> IndexedDB -> ลบฐานข้อมูลที่เกี่ยวข้อง
- หรือใช้โค้ดจาก `dexieDb.ts` เพื่อ clear table เช่น `db.items.clear()`

## ไฟล์สำคัญในโปรเจค
- [ngsw-config.json](ngsw-config.json) — service worker config
- [public/manifest.webmanifest](public/manifest.webmanifest) — PWA manifest
- [src/app/services/dexieDb.ts](src/app/services/dexieDb.ts) — Dexie DB layer
- [src/app/services/sync.service.ts](src/app/services/sync.service.ts) — Sync logic
- [src/app/components/dexie/dexie.ts](src/app/components/dexie/dexie.ts) — ตัวอย่าง UI

## คำแนะนำเพิ่มเติม
- ตรวจสอบสิทธิ์ CORS และ API endpoints สำหรับการซิงค์
- ทดสอบด้วย Lighthouse (DevTools -> Lighthouse) เพื่อประเมิน PWA, offline และ performance
- ถ้าต้องการฟีเจอร์ background sync ที่ซับซ้อนขึ้น ให้พิจารณา Web Background Sync API หรือ Workbox

---
ถ้าต้องการ ผมสามารถช่วยอธิบายโค้ดในไฟล์ `dexieDb.ts` หรือ `sync.service.ts` ทีละฟังก์ชัน, เพิ่มตัวอย่างการซิงค์แบบละเอียด, หรือเพิ่มสคริปต์ CLI สำหรับเคลียร์ DB ให้อัตโนมัติ บอกผมได้เลยครับ
# PwaOffline

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.1.4.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
