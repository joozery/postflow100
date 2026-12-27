# Target websites

`services/automation/sites/catalog.json` holds the 100 sites (plus DDproperty, Hipflat and
Facebook) with the result of a homepage check on 2026-12-26. "Online" means the homepage
answered, not that posting works or is permitted.

First adapter candidates (online, and the previous iMacros program had a form for them):
taladx.com, prakardproperty.com, teedin108.com, hometophit.com, thaimyland.com, teedin2.com,
talad.me, market.onlineoops.com. Each needs a real account to build and test.

## taladx.com (draft, not registered)
Recipe: `services/automation/sites/taladx.py`. Check the form without submitting:
`cd services && PYTHONPATH=api:. uv run python ../scripts/dry_run_site.py taladx shot.png`

To finish, with a real account: sign-in check, success page, "my listings", edit password field,
delete and renew. Site rules: one item per listing, no duplicate listings, no links to other sites.

## renthub.in.th: do not automate
Its listing agreement (checked 2026-12-26, /agreements) forbids using automated programs to add or
edit data, and allows one listing per apartment. No adapter unless RentHub gives written permission.
It lists apartments and dormitories; houses and condos go to its sister site propertyhub.in.th,
whose terms have not been checked.

## 2026-12-26: the list now comes from the old program's own export
`catalog.json` holds the 100 sites of `website_list.xls`. Sign-in tried with the exported
accounts: besthomecondo.com works (WordPress "Houzez" theme: create-listing/, my-properties/,
?edit_property=, delete button, no CAPTCHA seen); teedin108.com refused the password.

## โหมดทดลอง (trial)

`teedintong.com`, `บ้านพัทยา.com` (ชลบุรี ระยอง), `ขายบ้านเชียงใหม่.com` (9 จังหวัดเหนือ),
`ezymar.com`, `bkkasset.com` (ไม่มีอพาร์ตเมนต์และที่ดิน), `banteedin108.com` (รูปไม่เกิน 11),
`sawasdmarket.com` (รูปไม่เกิน 6) เปิดแบบทดลอง: กรอกฟอร์มและค้นประกาศเดิมได้แล้ว
แต่ยังไม่มีการส่งจริงที่ยืนยันผล ถ้ายืนยันไม่ได้ ระบบจะไม่ส่งซ้ำ และไม่นับเป็นเว็บที่รองรับในรายการ
เมื่อมีประกาศจริงสำเร็จแล้ว ให้เอา `trial=True` ออกและใส่ `success_selector`

`kaifrees.com` ลงจริงสำเร็จแล้ว (2026-12-27) เว็บที่ค้นประกาศด้วยหัวข้อจะไม่ส่งซ้ำอัตโนมัติ
`malldd.com` ลงจริงสำเร็จแล้วพร้อมรูป 13 รูป (2026-12-27) รูปอัปหลังลงประกาศ

2026-12-27: การลงจริงครั้งแรกของ `malldd.com` และ `market.onlineoops.com` ไม่ขึ้น เพราะไม่ได้ติ๊กยอมรับเงื่อนไข
และไม่ได้ล็อกอินจริง (ลิงก์ "ประกาศของฉัน" ของ onlineoops มีให้คนนอกเห็นด้วย) แก้แล้วทั้งคู่
onlineoops รับรูปไม่เกิน 6 รูป เกินกว่านั้นฟอร์มไม่ส่ง ระบบจึงส่งเฉพาะ 6 รูปแรก
งานที่ยืนยันผลไม่ได้ ให้ตรวจในเว็บก่อน แล้วกด "ไม่พบประกาศ ลงใหม่"

`est2go.com` และ `market.onlineoops.com` ลงจริงสำเร็จแล้ว (2026-12-27)

## tperty.com: ไม่ทำอัตโนมัติ
เงื่อนไขของเว็บ (/terms-condition ตรวจ 2026-12-27) ห้ามใช้ซอฟต์แวร์อัตโนมัติ (bots)

## บ้านที่ดินถูกๆ.com: พักไว้
หน้าเว็บระบุ "ไม่ผ่านนายหน้า" และห้ามประกาศที่เกี่ยวกับจำนำ จำนอง ขายฝาก (ตรวจ 2026-12-27)

## พักไว้ รอการตัดสินใจ (ตรวจ 2026-12-27)
- `sinkaonline.com`: ทุกประกาศต้องตั้งรหัสผ่านของตัวเอง, อัปโหลดรูปทีละฟอร์ม (6 รูป), หน้ารายการตัดชื่อประกาศให้สั้น จึงค้นด้วยชื่อไม่ได้
- `hyresidence.com`: หน้าใส่รูปเปิดได้หลังส่งหน้าแรกจริงเท่านั้น ซึ่งอาจสร้างประกาศค้างไว้
- `rakpramool.com`: มีร่างที่ `sites/rakpramool.py` ทดสอบกรอกผ่านแล้ว แต่ยังไม่เปิดใช้ เพราะทุกประกาศต้องติ๊กยอมรับข้อ 11-12
  ซึ่งเว็บถือเป็นลายเซ็นดิจิทัลที่มีผลผูกพันตามกฎหมาย เจ้าของบัญชีต้องตกลงก่อน
- `condoable.com`: รับเฉพาะคอนโด และต้องเลือกชื่อโครงการจากรายชื่อของเว็บ ระบบเรายังไม่มีช่องชื่อโครงการ
- `board.rakpaktai.com`: เว็บบอร์ด หัวข้อไม่เกิน 80 ตัวอักษร ใส่รูปได้เฉพาะลิงก์รูป

## ไม่ทำ (ตรวจ 2026-12-27)
- `ecitepage.com`: กติกาบอร์ดห้ามใส่เบอร์โทร อีเมล และลิงก์ และเงื่อนไขของเว็บห้ามใช้เพื่อธุรกิจ
- `hongpakkroo.com`: เว็บบอร์ดสำหรับครู ไม่มีห้องซื้อขายอสังหาฯ
- `thaihometown.com`: ปฏิเสธเบราว์เซอร์อัตโนมัติที่หน้าลงประกาศ ("Access Denied: Invalid Headers") จึงไม่หาทางเลี่ยง
