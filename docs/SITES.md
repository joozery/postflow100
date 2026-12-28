# Target websites

`services/automation/sites/catalog.json` holds the 100 sites (plus DDproperty, Hipflat and
Facebook) with the result of a homepage check on 2026-12-26. "Online" means the homepage
answered, not that posting works or is permitted.

First adapter candidates (online, and the previous iMacros program had a form for them):
taladx.com, prakardproperty.com, teedin108.com, hometophit.com, thaimyland.com, teedin2.com,
talad.me, market.onlineoops.com. Each needs a real account to build and test.

## renthub.in.th: do not automate
Its listing agreement (checked 2026-12-26, /agreements) forbids using automated programs to add or
edit data, and allows one listing per apartment. No adapter unless RentHub gives written permission.
It lists apartments and dormitories; houses and condos go to its sister site propertyhub.in.th,
which forbids it too (below).

## 2026-12-26: the list now comes from the old program's own export
`catalog.json` holds the 100 sites of `website_list.xls`. Sign-in tried with the exported
accounts: besthomecondo.com works (WordPress "Houzez" theme: create-listing/, my-properties/,
?edit_property=, delete button, no CAPTCHA seen); teedin108.com refused the password.

## โหมดทดลอง (trial)

`teedintong.com`, `บ้านพัทยา.com` (ชลบุรี ระยอง), `ขายบ้านเชียงใหม่.com` (9 จังหวัดเหนือ),
`bkkasset.com` (ไม่มีอพาร์ตเมนต์และที่ดิน), `banteedin108.com` (รูปไม่เกิน 11)
เปิดแบบทดลอง: กรอกฟอร์มและค้นประกาศเดิมได้แล้ว
แต่ยังไม่มีการส่งจริงที่ยืนยันผล ถ้ายืนยันไม่ได้ ระบบจะไม่ส่งซ้ำ และไม่นับเป็นเว็บที่รองรับในรายการ
เมื่อมีประกาศจริงสำเร็จแล้ว ให้เอา `trial=True` ออกและใส่ `success_selector`

`kaifrees.com` ลงจริงสำเร็จแล้ว (2026-12-27) เว็บที่ค้นประกาศด้วยหัวข้อจะไม่ส่งซ้ำอัตโนมัติ
`mall2hand.com` (รูป 9) และ `sawasdmarket.com` (รูป 6) ลงจริงสำเร็จแล้ว รูปครบตามจำนวนสูงสุดของเว็บ (2026-12-27)
`ezymar.com` ลงจริงสำเร็จแล้วพร้อมรูป 8 รูป ซึ่งเป็นจำนวนสูงสุดของเว็บ (2026-12-27)
`sbaset.com`, `ทรัพย์ดีอสังหาระยอง.com`, `meekhong.com` ลงจริงสำเร็จแล้วพร้อมรูป 13 รูป (2026-12-27)
`hometophit.com` ลงจริงสำเร็จแล้ว (2026-12-27) หน้าประกาศแสดงแค่รูปแรก เป็นแบบนี้ทุกประกาศในเว็บ
`board.rakpaktai.com` ลงจริงสำเร็จแล้ว (2026-12-27) บอร์ดไม่มีช่องราคา ระบบจึงเขียนราคาไว้ในข้อความ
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
- `rakpramool.com`: มีร่างที่ `sites/rakpramool.py` ทดสอบกรอกผ่านแล้ว แต่ยังไม่เปิดใช้ เพราะทุกประกาศต้องติ๊กยอมรับข้อ 11-12
  ซึ่งเว็บถือเป็นลายเซ็นดิจิทัลที่มีผลผูกพันตามกฎหมาย เจ้าของบัญชีต้องตกลงก่อน
- `condoable.com`: รับเฉพาะคอนโด และต้องเลือกชื่อโครงการจากรายชื่อของเว็บ ระบบเรายังไม่มีช่องชื่อโครงการ
  หน้าหัวข้อ รายละเอียด และรูป เปิดได้หลังบันทึกหน้าแรกจริงเท่านั้น
  บันทึกหน้าแรกจริง 1 ครั้ง (2026-12-27, `publish=false`) ประกาศขึ้นหน้าแรกสาธารณะทันที คำว่า "ฉบับร่าง" จึงเชื่อไม่ได้
  กด "ถัดไป" ซ้ำจากประกาศเดิม เซิร์ฟเวอร์ตอบ 500 (HibernateException ใน AddCommonDetailAction) จึงยังไม่เห็นหน้าถัดไป
  ลบประกาศทดสอบแล้ว และพักเว็บนี้ไว้ ก่อนลองใหม่ต้องยอมรับว่าประกาศจะขึ้นสาธารณะแบบไม่มีรูปถ้าเว็บยังพัง

## ไม่ทำ (ตรวจ 2026-12-27)
- `ecitepage.com`: กติกาบอร์ดห้ามใส่เบอร์โทร อีเมล และลิงก์ และเงื่อนไขของเว็บห้ามใช้เพื่อธุรกิจ
- `hongpakkroo.com`: เว็บบอร์ดสำหรับครู ไม่มีห้องซื้อขายอสังหาฯ
- `thaihometown.com`: ปฏิเสธเบราว์เซอร์อัตโนมัติที่หน้าลงประกาศ ("Access Denied: Invalid Headers") จึงไม่หาทางเลี่ยง

## เพิ่มแบบทดลอง 13 เว็บ (2026-12-27)
ทดสอบด้วยการล็อกอินจริง กรอกฟอร์มจริง แล้วกดส่งโดยกันคำขอไว้ไม่ให้ออก ยังไม่มีการลงจริงที่ยืนยันผล

- ระบบเดียวกัน 6 เว็บ (`sites/realestate_post.py`) ต้องมีรูปอย่างน้อย 2 รูป: `sbaset.com`, `ทรัพย์ดีอสังหาระยอง.com`,
  `meekhong.com`, `poipetall.com` (จังหวัดลงเป็น "อื่นๆ" เสมอ), `athomegroup.net` และ `พร้อมเช่า.com` (เฉพาะให้เช่า)
- `talad.me`: บังคับรหัสไปรษณีย์ ไม่มีช่องขาย/เช่า จึงต้องบอกในหัวข้อ
- `mall2hand.com`: หัวข้อไม่เกิน 90 ตัวอักษร รูปไม่เกิน 9
- `prakardteedin.com`: เฉพาะที่ดิน ฉบับร่างของเว็บเก็บรูปที่ค้างไว้ ระบบจึงลบรูปเก่าก่อนใส่รูปใหม่
- `hometophit.com`: รูปไม่เกิน 4 รูป รูปละไม่เกิน 85 kB (ระบบย่อให้) เว็บมีแค่ http
- `thaihomelist.com`: คนต้องตอบ CAPTCHA ทุกประกาศ รูปไม่เกิน 6 หัวข้อไม่เกิน 90 ตัวอักษร เว็บมีแค่ http
- `myhomedd.com`: คนต้องตอบ CAPTCHA ทุกประกาศ รูปไม่เกิน 2
- `siamadvisor.com`: เว็บบอร์ด ลงได้เฉพาะข้อความ ห้ามใส่เบอร์และ LINE ในหัวข้อ (ระบบตัดออกให้)
  ประกาศอาจต้องรอผู้ดูแลอนุมัติ ระหว่างนั้นระบบจะยืนยันผลไม่ได้

## เพิ่มแบบทดลองอีก 5 เว็บ (2026-12-27)
ทดสอบแบบเดียวกัน: กรอกฟอร์มจริงแล้วกันคำขอส่งไว้ ยังไม่มีการลงจริงที่ยืนยันผล

- `sinkaonline.com`: รูปไม่เกิน 6 คอนโด อพาร์ตเมนต์ และโกดังลงในกลุ่ม "อื่นๆ" รหัสแก้ไขประกาศ = รหัสผ่านของบัญชี
  หน้ารายการตัดชื่อสั้น ระบบจึงตรวจผลจากเลขประกาศที่ฟอร์มให้มา และไม่เห็นประกาศเก่าที่ลงเองไว้
- `board.rakpaktai.com`: เว็บบอร์ด ลงได้เฉพาะข้อความ หัวข้อไม่เกิน 80 ตัวอักษร
- `10property.com`, `market2easy.com`, `taladx.com`: ลงได้โดยไม่ต้องเป็นสมาชิก คนต้องตอบ CAPTCHA หรือคำถามทุกประกาศ
  ในหน้าเชื่อมบัญชีให้ใส่อีเมล และรหัสที่จะใช้แก้ไข/ลบประกาศบนเว็บนั้น รายการประกาศเป็นของทุกคน
  ระบบจึงนับว่าเป็นของเราเฉพาะเมื่อหน้าประกาศมีรหัสทรัพย์
  - `10property.com`: ต้องมีตำบล รูปไม่เกิน 18 เว็บจะนำประกาศไปขึ้น Facebook ของแต่ละจังหวัด ห้ามลงซ้ำ
  - `market2easy.com`: หัวข้อไม่เกิน 80 รูปไม่เกิน 6 ประกาศขึ้นหลังกดลิงก์ยืนยันในอีเมลเท่านั้น
    ผลครั้งแรกจึงเป็น "ยืนยันไม่ได้" เสมอ อย่ากดลงใหม่ก่อนเช็กอีเมล
  - `taladx.com`: รูปไม่เกิน 6 หน้าล็อกอินของเว็บล่ม (HTTP 500) จึงลงแบบไม่ใช้สมาชิก

- `hyresidence.com`: ส่งหน้าแรกจริงแล้ว 1 ครั้ง (2026-12-27) เว็บสร้างประกาศทันทีและขึ้น "รออนุมัติ" แล้วเปิดหน้าใส่รูป
  ลงทรัพย์จริง A0001 แล้ว (ประกาศ 31890) รูปขึ้นครบ 9 ใบ ข้อมูลถูก รอเว็บอนุมัติก่อนเลิกเป็นทดลอง รูปไม่เกิน 20 เว็บห้ามรูปที่มีลายน้ำ ข้อมูลติดต่อ หรือหลายรูปรวมกัน
  ประกาศทดสอบลบแล้ว ช่องรูปโฉนดถูกเว้นไว้ คอนโดลงเป็น "ไม่พบชื่อโครงการ" ไม่รับโกดัง

## พักไว้ ต้องมีข้อมูลหรือการตัดสินใจจากเจ้าของบัญชี (ตรวจ 2026-12-27)
- `thaiapartment.com`, `thaitopproperty.com`: มี CAPTCHA ก่อนถึงฟอร์มหรือก่อนล็อกอิน ต้องมีคนตอบก่อนจึงจะทดสอบได้
- `propertydit.com`: ฟอร์มของเว็บเสียเอง หมวดหมู่และจังหวัดขึ้นว่า `null` จึงเลือกไม่ได้ (ตรวจซ้ำวันเดียวกัน ยังเป็นเหมือนเดิม)
- `urban.in.th`: ต้องกรอกข้อมูลส่วนตัวในบัญชีให้ครบก่อน เว็บจึงเปิดฟอร์มให้
- `plakard.com`, `rumruay.com`, `sinkardd.com`: ขอเลขบัตรประชาชน 13 หลักทุกประกาศ
- `click2studio`: ใช้ 15 เครดิตต่อประกาศ บัญชีมี 0
- `thaimyland.com`: ฟอร์มและช่องรูป 5 ช่องอยู่หน้าเดียวกัน แต่ต้องพิมพ์ CAPTCHA ก่อนไปขั้นที่ 2 และ 3 ซึ่งยังไม่เคยเห็น
  ต้องมีคนตอบ CAPTCHA 1 ครั้งก่อนจึงจะทำต่อได้
- `teedin2.com`, `wattajuk.com`: ไม่มีรหัสที่บันทึกไว้
- `kaiteedin`, `amanahpropertythailand`: ล็อกอินไม่ผ่าน น่าจะเป็นรหัสผ่านผิด

## ไม่ทำเพิ่มเติม (ตรวจ 2026-12-27)
- `pantipmarket.com` (ปิดบริการ), `thailandlistings.com` (โดเมนประกาศขาย), `housetheland.com` (หน้าเว็บเสีย),
  `thailandgoodproperty.com`, `landloanmarkets.com`, `pin-prop.com`, `post.web-dodee.com`, `teedindd.com`,
  `property.smeswww.com` (เปิดใช้งานไม่ได้), `thelist.group` (บล็อกเบราว์เซอร์อัตโนมัติ)
- `cokoh.com` (เว็บห้องเรียน), `star-circuit.com`, `forlady.thai-forum.net`, `thaifranchisecenter.com` (คนละเรื่องกับอสังหาฯ)
- เว็บราชการ (.go.th) 7 เว็บ
- `thailand.classifiedsfree.co`: รับเฉพาะประกาศภาษาอังกฤษ และเงื่อนไขห้ามโปรแกรมอ่านเนื้อหาเว็บอัตโนมัติ
  (ลงเองได้โดยไม่ต้องเป็นสมาชิก หัวข้อไม่เกิน 60 ห้ามใส่เบอร์ อีเมล ลิงก์ในข้อความ ห้ามลงซ้ำใน 30 วัน)
- `smbwheel.com` (ร้านขายล้อแม็กและยาง), `racingweb.site` (ส่งต่อไปกลุ่ม Facebook ของคนเล่นรถ)
- `lampangcenter.com`: ตอบ 403 Forbidden ทั้งจากเบราว์เซอร์และ curl
- `acnaraproperty.com`, `dealbaan.com`, `toptenestate.com`: ต้องติ๊ก reCAPTCHA ทุกประกาศ
- `9teedin`: เงื่อนไขห้ามใช้บอต
- `buydee.com` (โดเมนประกาศขาย), `postmyzone.com` (โดเมนหมดอายุ), `concept.in.th` (ไม่มีฟอร์มลงประกาศ),
  `คอนโดให้เช่า.com` (เปิดไม่ได้)

## ลงจริงแล้วไม่ผ่าน (2026-12-27)
- `poipetall.com`: เว็บเสียเอง บันทึกไม่ได้เพราะ OpenAI key ของระบบแปลภาษาในเว็บผิด ไม่มีปุ่มปิด ต้องรอเจ้าของเว็บแก้
- `talad.me`: ผ่านแล้ว (2026-12-28) ประกาศ 1104989 ราคาถูก รูปครบ 13 รูป รอบแรกเว็บตอบ "เนื้อหามีคำไม่พึงประสงค์"
  กับข้อความเดิมของ A0001 โดยไม่บอกว่าคำไหน พอใช้ข้อความสั้นที่มีแต่ข้อเท็จจริงในช่อง "ข้อความเฉพาะเว็บนี้" ก็ผ่าน
- `athomegroup.net`, `พร้อมเช่า.com`: ผ่านแล้ว (2026-12-28) ประกาศ 4953 และ 4993 ให้เช่าเท่านั้น รูปอย่างน้อย 2 รูป
  เว็บตอบช้าหลังส่ง ระบบจะลองอีกรอบ แล้วเจอประกาศที่ส่งไปแล้ว ไม่ส่งซ้ำ
- `bkkasset.com`: ผ่านแล้ว (2026-12-28) ประกาศ 6152 เว็บเอาประกาศไปโพสต์บนเพจ Facebook ของเว็บเองด้วย
- `prakardteedin.com`: ล็อกอินจากเครื่องอื่นได้ แต่ตอบ 403 ให้เซิร์ฟเวอร์ของเรา (2026-12-28) ไม่หาทางเลี่ยง
- `siamadvisor.com`: ผ่านแล้ว (2026-12-28) ประกาศ t=86782 ขึ้นหน้าสาธารณะ แต่ไม่ขึ้นทันทีหลังส่ง
  งานจะจบแบบ "ยังไม่ยืนยัน" กด "ตรวจอีกครั้ง" ภายหลัง ระบบจะค้นแล้วบันทึกลิงก์ให้ ไม่ส่งซ้ำ
- `sinkaonline.com`: ผ่านแล้ว (2026-12-28) ประกาศ 1798410700 รูปไม่ซ้ำ ราคาและเบอร์ถูก การลบประกาศบนเว็บต้องตอบ CAPTCHA เอง
- `teedintong.com`: ผ่านแล้ว (2026-12-28) ประกาศ 3422 ขึ้นทันที หัก 20 เครดิต ระบบจึงไม่ติ๊กเลือกให้เอง
- `hyresidence.com`: ลงใหม่ (2026-12-28) ประกาศ 31941 รหัส 24-BKK-M8SVG3466 รอแอดมินอนุมัติ
- `hyresidence.com`: ประกาศ 31890 หายไปก่อนอนุมัติ (ตรวจ 2026-12-28) ไม่อยู่ทั้งรายการเผยแพร่และรออนุมัติ ยังไม่รู้สาเหตุ
- `บ้านพัทยา.com`, `ขายบ้านเชียงใหม่.com`: ตอบ 403 ให้เซิร์ฟเวอร์ของเรา เปิดจากเครื่องอื่นได้ (2026-12-28)
- `banteedin108.com`, `myhomedd.com`: ปฏิเสธการเข้าจากเซิร์ฟเวอร์ของเรา (403) ไม่หาทางเลี่ยง
- `thaihomelist.com`: เคยตอบ 410 Gone ตอนนี้เปิดได้ แต่ตอบ 403 ให้เซิร์ฟเวอร์ของเรา (2026-12-28)
- `taladx.com`: ตอบ 500 ให้เซิร์ฟเวอร์ของเรา แต่เปิดจากเครื่องอื่นได้

## หน้า "เว็บไซต์ที่รองรับ"
`catalog.json` เก็บ `stage` (`testing`, `waiting`, `unavailable`) และ `reason` ของทุกเว็บที่ยังไม่พร้อม
"พร้อมใช้งาน" มาจากโค้ดเท่านั้น: มีตัวลงประกาศและไม่ใช่ `trial` เมื่อเลิก `trial` แล้วเว็บจะย้ายกลุ่มเอง
เมื่อสถานะเปลี่ยน ให้แก้ `reason` และ `checkedAt` ด้วย

## 2026-12-28: propertyhub.in.th, livinginsider.com, meezub.com: do not automate
Added to the catalog at the owner's request, as unavailable. Nothing was posted.
- propertyhub.in.th: sign-in works, but /agreement forbids automated programs to enter or edit data
  and threatens legal action. The phone number of the account is not confirmed yet.
- meezub.com: sign-in works, but /articles/post-condition allows no posting program of any kind.
  The form also asks for a typed CAPTCHA and takes 2 coins per listing.
- livinginsider.com: answers 403 to an automated browser; its terms could not be read.
Only written permission or an official API from the site changes this.
