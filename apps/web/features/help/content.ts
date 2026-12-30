import type { JobStatus } from "@/types";

export interface Step {
  title: string;
  points: string[];
  link: { href: string; label: string };
}

export interface Guide {
  intro: string;
  notice: string;
  stepsTitle: string;
  steps: Step[];
  statusTitle: string;
  statuses: [JobStatus, string][];
  captchaTitle: string;
  captcha: string[];
  faqTitle: string;
  faq: [string, string][];
}

export const GUIDE: Record<"th" | "en", Guide> = {
  th: {
    intro: "กรอกข้อมูลทรัพย์ครั้งเดียว แล้วให้ระบบนำไปลงประกาศในหลายเว็บแทนคุณ ระบบทำงานบนเซิร์ฟเวอร์ ปิดคอมพิวเตอร์ได้",
    notice: "ตอนนี้โพสต์เว็บจริงได้ที่ besthomecondo.com (เฉพาะกรุงเทพฯ และจังหวัดใกล้เคียง) และมีเว็บจำลอง (เดโม) สำหรับทดลอง เว็บอื่นกำลังทยอยเพิ่ม ดูสถานะได้ที่หน้าเว็บไซต์ที่รองรับ",
    stepsTitle: "เริ่มใช้งานใน 5 ขั้นตอน",
    steps: [
      { title: "สมัครแพ็กเกจ", points: ["เลือกแพ็กเกจที่สนใจ แล้วทักแอดมินทาง LINE เพื่อถามโปรโมชั่น", "แอดมินเปิดแพ็กเกจให้ แล้วเมนูอื่นจะใช้งานได้ทันที", "ถ้าโอนเงินแล้ว แนบสลิปในหน้าเดียวกันได้ สลิปต้องไม่เกิน 7 วันและยอดตรงกับแพ็กเกจ"], link: { href: "/subscription", label: "ไปหน้าสมัครสมาชิก" } },
      { title: "เพิ่มทรัพย์", points: ["กรอกข้อมูล ราคา ทำเล และผู้ติดต่อ", "ลากรูปมาวางได้ เลือกรูปปกและเรียงลำดับได้", "มีหลายรายการ ให้ใช้นำเข้าจาก Excel"], link: { href: "/properties/new", label: "เพิ่มทรัพย์" } },
      { title: "เชื่อมบัญชีเว็บ", points: ["สมัครสมาชิกบนเว็บปลายทางด้วยตัวเองก่อน ระบบไม่ได้สมัครให้", "ใช้ชื่อผู้ใช้และรหัสเดียวกันหลายเว็บ กรอกครั้งเดียวได้ (เจ้าขององค์กรเท่านั้น)", "รหัสถูกเข้ารหัสเก็บไว้ และไม่ถูกส่งกลับมาแสดง"], link: { href: "/integrations/accounts", label: "บัญชีที่เชื่อมต่อ" } },
      { title: "สร้างแคมเปญเผยแพร่", points: ["เลือกทรัพย์ เลือกบัญชีเว็บ", "เลือกโพสต์ทันที หรือตั้งวันเวลา"], link: { href: "/publishing/new", label: "สร้างแคมเปญ" } },
      { title: "ติดตามผล", points: ["ดูความคืบหน้าที่คิวเผยแพร่", "ลิงก์ประกาศ การดันอัตโนมัติวันละครั้ง และการลบ อยู่ที่หน้าประกาศที่เผยแพร่แล้ว (ตามที่แต่ละเว็บรองรับ)"], link: { href: "/publishing/published", label: "ประกาศที่เผยแพร่แล้ว" } },
    ],
    statusTitle: "สถานะของงานหมายถึงอะไร",
    statuses: [
      ["scheduled", "ตั้งเวลาไว้ ยังไม่ถึงเวลา"],
      ["queued", "รอคิว อาจรอเพราะบัญชีกำลังทำงานอื่น หรือเว้นจังหวะตามที่เว็บกำหนด"],
      ["publishing", "กำลังล็อกอิน อัปโหลดรูป และส่งประกาศ"],
      ["verification_required", "ต้องให้คุณช่วย เช่น พิมพ์ captcha หรือยืนยันตัวตน"],
      ["success", "ลงประกาศแล้วและตรวจพบบนเว็บ"],
      ["failed", "ไม่สำเร็จ อ่านเหตุผลในบันทึกงาน แล้วกดลองใหม่ได้"],
    ],
    captchaTitle: "เมื่อเว็บถาม captcha",
    captcha: [
      "ระบบไม่แก้ captcha เอง จะส่งรูปมาที่หน้างานและแจ้งเตือนคุณ",
      "พิมพ์คำตอบภายใน 2.5 นาที ระบบจะทำต่อให้",
      "ถ้าไม่ทัน งานจะหยุดรอ กดทำต่อภายหลังได้",
    ],
    faqTitle: "คำถามที่พบบ่อย",
    faq: [
      ["ส่งทรัพย์หลายรายการให้ลูกค้าดูยังไง", "ไปที่ทรัพย์ทั้งหมด ติ๊กทรัพย์ที่ต้องการ แล้วกดส่งให้ลูกค้า จะได้ลิงก์เดียวไว้ส่งทาง LINE หรือ Facebook ลูกค้ากดดูรายละเอียดได้ทุกทรัพย์โดยไม่ต้องสมัครสมาชิก และคุณดูได้ว่ามีคนเปิดกี่ครั้งที่หน้าลิงก์ส่งลูกค้า"],
      ["ต้องเปิดคอมทิ้งไว้ไหม", "ไม่ต้อง ระบบทำงานบนเซิร์ฟเวอร์ แต่ถ้าเว็บถาม captcha ต้องมีคนมาพิมพ์คำตอบ"],
      ["ลงประกาศซ้ำได้ไหม", "หลายเว็บห้ามลงประกาศซ้ำและอาจระงับบัญชี อย่าใช้ระบบนี้กับโปรแกรมอื่นลงทรัพย์ชุดเดียวกันบนเว็บเดียวกัน"],
      ["ขึ้นว่าส่งแล้วแต่ไม่แน่ใจ ระบบจะส่งซ้ำไหม", "ระบบตรวจบนเว็บก่อนว่ามีประกาศแล้วหรือยัง จะไม่ส่งซ้ำแบบสุ่ม"],
      ["แพ็กเกจหมดอายุแล้วเกิดอะไรขึ้น", "ใช้ได้แค่หน้าสมัครสมาชิกและการแจ้งเตือน งานที่ตั้งเวลาไว้จะไม่ทำงาน ต่ออายุก่อนหมดได้ วันจะบวกต่อ"],
      ["ส่งสลิปแล้วขึ้นว่ารอตรวจสอบ", "ระบบตรวจอัตโนมัติยืนยันไม่ได้ ผู้ดูแลระบบจะตรวจให้"],
    ],
  },
  en: {
    intro: "Enter a property once and let the system list it on several websites for you. It runs on the server, so your computer can be off.",
    notice: "Real posting currently works with besthomecondo.com (Bangkok and nearby provinces), plus a demo website for trying things out. More are being added; see the supported websites page.",
    stepsTitle: "Get started in 5 steps",
    steps: [
      { title: "Subscribe", points: ["Choose a package, then message the admin on LINE to ask about promotions", "The admin turns the package on and the other pages unlock", "Already paid? Attach the slip on the same page. It must be at most 7 days old and match the price"], link: { href: "/subscription", label: "Open subscription" } },
      { title: "Add a property", points: ["Fill in details, price, location and contact", "Drag photos in, pick a cover and reorder them", "Many properties: import from Excel"], link: { href: "/properties/new", label: "Add property" } },
      { title: "Connect website accounts", points: ["Register on the website yourself first; the system does not do it", "Same login on several websites? Enter it once (organization owner only)", "Passwords are stored encrypted and never shown again"], link: { href: "/integrations/accounts", label: "Connected accounts" } },
      { title: "Create a campaign", points: ["Choose properties and website accounts", "Post now or pick a date and time"], link: { href: "/publishing/new", label: "Create campaign" } },
      { title: "Follow the results", points: ["Watch progress in the publishing queue", "Listing links, daily auto bump and removal are on the published page (where the website supports them)"], link: { href: "/publishing/published", label: "Published listings" } },
    ],
    statusTitle: "What job statuses mean",
    statuses: [
      ["scheduled", "Waiting for its time"],
      ["queued", "Waiting: the account is busy or the website needs a pause between requests"],
      ["publishing", "Signing in, uploading photos and submitting"],
      ["verification_required", "Needs you, for example to type a CAPTCHA or confirm your identity"],
      ["success", "Listed and found on the website"],
      ["failed", "Did not work. Read the reason in the job log, then retry"],
    ],
    captchaTitle: "When a website asks for a CAPTCHA",
    captcha: [
      "The system never solves it. The picture appears on the job and you are notified",
      "Type the answer within 2.5 minutes and the job continues",
      "If you miss it, the job pauses and can be resumed later",
    ],
    faqTitle: "Questions",
    faq: [
      ["How do I send several properties to a customer?", "Open all properties, tick the ones that fit and choose Send to a customer. You get one link for LINE or Facebook. The customer sees every property in detail without signing up, and the links page shows how often it was opened."],
      ["Do I have to keep my computer on?", "No, it runs on the server. A CAPTCHA still needs a person to answer."],
      ["Can I post the same listing again?", "Many websites forbid duplicates and may suspend the account. Do not post the same property on the same website with another program too."],
      ["If a submission is uncertain, is it sent twice?", "The website is checked for the listing first. It is never blindly resent."],
      ["What happens when the package expires?", "Only the subscription and notification pages work, and scheduled jobs do not run. Renewing early adds days."],
      ["My slip says it is waiting for review", "It could not be confirmed automatically. An administrator will check it."],
    ],
  },
};
