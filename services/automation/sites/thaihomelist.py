"""thaihomelist.com -- TRIAL: filled, but no real submission is confirmed.

A typed CAPTCHA is answered by a person for every listing. Bangkok is chosen by district.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

BANGKOK = {
    "บางบอน": "Bang Bon / เขตบางบอน", "บางแค": "Bang Khae / เขตบางแค",
    "บางกะปิ": "Bang Kapi / เขตบางกะปิ", "บางเขน": "Bang Khen / เขตบางเขน",
    "บางขุนเทียน": "Bang Khunthien / เขตบางขุนเทียน",
    "บางกอกน้อย": "Bangkok Noi / เขตบางกอกน้อย", "บางกอกใหญ่": "Bangkok Yai / เขตบางกอกใหญ่",
    "บางคอแหลม": "Bang Kholaem / เขตบางคอแหลม", "บางนา": "Bang Na / เขตบางนา",
    "บางพลัด": "Bang Plad / เขตบางพลัด", "บางรัก": "Bang Rak / เขตบางรัก",
    "บางซื่อ": "Bang Sue / เขตบางซื่อ", "บึงกุ่ม": "Bungkum / เขตบึงกุ่ม",
    "ดินแดง": "Din Daeng / เขตดินแดง", "ดอนเมือง": "Donmuang / เขตดอนเมือง",
    "ดุสิต": "Dusit / เขตดุสิต", "ห้วยขวาง": "Huay Kwang / เขตห้วยขวาง",
    "จตุจักร": "Jatujak / เขตจตุจักร", "จอมทอง": "Jomthong / เขตจอมทอง",
    "คันนายาว": "Khanna Yao / เขตคันนายาว", "คลองสามวา": "Khlong Samwa / เขตคลองสามวา",
    "คลองสาน": "Klong San / เขตคลองสาน", "คลองเตย": "Klong Toey เขตคลองเตย",
    "ลาดกระบัง": "Lad Krabang / เขตลาดกระบัง", "ลาดพร้าว": "Ladprao / เขตลาดพร้าว",
    "หลักสี่": "Lak Si / เขตหลักสี่", "มีนบุรี": "Minburi / เขตมีนบุรี",
    "หนองจอก": "Nong Jok / เขตหนองจอก", "หนองแขม": "Nong Khaem / เขตหนองแขม",
    "ภาษีเจริญ": "Phasi Charoen / เขตภาษีเจริญ", "ปทุมวัน": "Pathumwan / เขตปทุมวัน",
    "พญาไท": "Phayathai / เขตพญาไท", "พระโขนง": "Phrakanong / เขตพระโขนง",
    "พระนคร": "Phranakorn / เขตพระนคร", "ประเวศ": "Pravet / เขตประเวศ",
    "ราชเทวี": "Rat Tavee / เขตราชเทวี", "สายไหม": "Sai Mai / เขตสายไหม",
    "สัมพันธวงศ์": "Samphanthawong / เขตสัมพันธวงศ์", "สะพานสูง": "Saphan Sung / เขตสะพานสูง",
    "สาทร": "Sathorn / เขตสาทร", "สวนหลวง": "Suan Luang / เขตสวนหลวง",
    "ตลิ่งชัน": "Talingchan / เขตตลิ่งชัน", "ทวีวัฒนา": "Thawi Wattana / เขตทวีวัฒนา",
    "ธนบุรี": "Thonburi / เขตธนบุรี", "ทุ่งครุ": "Thung Khru / เขตทุ่งครุ",
    "วังทองหลาง": "Wang Thonglang / เขตวังทองหลาง", "วัฒนา": "Wattana / เขตวัฒนา",
    "ยานนาวา": "Yannawa / เขตยานนาวา", "ป้อมปราบศัตรูพ่าย": "Pomprab Sattru Phai / เขตป้อมปราบฯ",
    "ราษฎร์บูรณะ": "Rat Burana / เขตราษฏร์บูรณะ",
}
PROVINCES = {
    "อ่างทอง": "Ang Thong / อ่างทอง",
    "พระนครศรีอยุธยา": "Phra Nakhon Si Ayutthaya / พระนครศรีอยุธยา",
    "ชัยนาท": "Chai Nat / ชัยนาท", "กาญจนบุรี": "Kanchanaburi / กาญจนบุรี",
    "ลพบุรี": "Lop Buri / ลพบุรี", "นครปฐม": "Nakhon Pathom / นครปฐม",
    "นนทบุรี": "Nonthaburi / นนทบุรี", "ปทุมธานี": "Pathum Thani / ปทุมธานี",
    "เพชรบุรี": "Phetchaburi / เพชรบุรี",
    "ประจวบคีรีขันธ์": "Prachuap Khiri Khan / ประจวบคีรีขันธ์",
    "ราชบุรี": "Ratchaburi / ราชบุรี", "สมุทรปราการ": "Samut Prakan / สมุทรปราการ",
    "สมุทรสาคร": "Samut Sakhon / สมุทรสาคร", "สมุทรสงคราม": "Samut Songkhram / สมุทรสงคราม",
    "สระบุรี": "Saraburi / สระบุรี", "สิงห์บุรี": "Sing Buri / สิงห์บุรี",
    "สุพรรณบุรี": "Suphan Buri / สุพรรณบุรี", "อุดรธานี": "Udon Thani / อุดรธานี",
    "เชียงใหม่": "Chiang Mai / เชียงใหม่", "เชียงราย": "Chiang Rai / เชียงราย",
    "กำแพงเพชร": "Kamphaeng Phet / กำแพงเพชร", "ลำปาง": "Lampang / ลำปาง",
    "ลำพูน": "Lamphun / ลำพูน", "แม่ฮ่องสอน": "Mae Hong Son / แม่ฮ่องสอน",
    "นครสวรรค์": "Nakhon Sawan / นครสวรรค์", "น่าน": "Nan / น่าน", "พะเยา": "Phayao / พะเยา",
    "เพชรบูรณ์": "Phetchabun / เพชรบูรณ์", "พิษณุโลก": "Phitsanulok / พิษณุโลก",
    "แพร่": "Phrae / แพร่", "พิจิตร": "Phichit / พิจิตร", "สุโขทัย": "Sukhothai / สุโขทัย",
    "ตาก": "Tak / ตาก", "อุทัยธานี": "Uthai Thani / อุทัยธานี",
    "อุตรดิตถ์": "Uttaradit / อุตรดิตถ์", "อำนาจเจริญ": "Amnat Charoen / อำนาจเจริญ",
    "บุรีรัมย์": "Buriram / บุรีรัมย์", "บึงกาฬ": "Bungkarn / บึงกาฬ",
    "ชัยภูมิ": "Chaiyaphum / ชัยภูมิ", "กาฬสินธุ์": "Kalasin / กาฬสินธุ์",
    "ขอนแก่น": "Khon Kaen / ขอนแก่น", "เลย": "Loei / เลย",
    "มหาสารคาม": "Maha Sarakham / มหาสารคาม", "มุกดาหาร": "Mukdahan / มุกดาหาร",
    "นครพนม": "Nakhon Phanom / นครพนม", "นครราชสีมา": "Nakhon Ratchasima / นครราชสีมา",
    "หนองบัวลำภู": "Nong Bua Lam Phu / หนองบัวลำภู", "หนองคาย": "Nong Khai / หนองคาย",
    "ร้อยเอ็ด": "Roi Et / ร้อยเอ็ด", "สกลนคร": "Sakon Nakhon / สกลนคร",
    "ศรีสะเกษ": "Si Sa Ket / ศรีสะเกษ", "สุรินทร์": "Surin / สุรินทร์",
    "อุบลราชธานี": "Ubon Ratchathani / อุบลราชธานี", "ยโสธร": "Yasothon / ยโสธร",
    "ฉะเชิงเทรา": "Chachoengsao / ฉะเชิงเทรา", "จันทบุรี": "Chanthaburi / จันทบุรี",
    "ชลบุรี": "Chon Buri / ชลบุรี", "นครนายก": "Nakhon Nayok / นครนายก",
    "ปราจีนบุรี": "Prachin Buri / ปราจีนบุรี", "ระยอง": "Rayong / ระยอง",
    "สระแก้ว": "Sakeaw / สระแก้ว", "ตราด": "Trat / ตราด", "ชุมพร": "Chumphon / ชุมพร",
    "กระบี่": "Krabi / กระบี่", "นครศรีธรรมราช": "Nakhon Si Thammarat / นครศรีธรรมราช",
    "นราธิวาส": "Narathiwat / นราธิวาส", "ปัตตานี": "Pattani / ปัตตานี",
    "พังงา": "Phangnga / พังงา", "พัทลุง": "Phatthalung / พัทลุง", "ภูเก็ต": "Phuket / ภูเก็ต",
    "ระนอง": "Ranong / ระนอง", "สตูล": "Satun / สตูล", "สงขลา": "Songkhla / สงขลา",
    "สุราษฎร์ธานี": "Surat Thani / สุราษฎร์ธานี", "ตรัง": "Trang / ตรัง", "ยะลา": "Yala / ยะลา",
}


class Area(dict[str, str]):
    """"{province}|{district}" -> the website's area: a Bangkok district or a province."""

    def get(self, key: str, default: str = "") -> str:  # type: ignore[override]
        province, _, district = key.partition("|")
        return (BANGKOK.get(district.removeprefix("เขต"), key)
                if province == "กรุงเทพมหานคร" else PROVINCES.get(province, key))


RECIPE = SiteRecipe(
    key="thaihomelist.com", name="ThaiHomeList (ทดลอง)", trial=True, match_title=True,
    required=("description", "province", "contactName", "contactPhone"),
    login_url="http://www.thaihomelist.com/member_loginmain.php",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='logout.php']",
    new_listing_url="http://www.thaihomelist.com/post.php",
    fields=(
        F("#title", "title", max_length=90, remove=r"[;\"`|]"),
        F("#form1 [name=for1][value='{value}']", "listingType", "check",
          {"sale": "Sell/ขาย", "rent": "Rent/ให้เช่า"}),
        F("#form1 [name=ty]", "propertyType", "pick",
          {"house": "House/บ้านเดี่ยว", "townhouse": "Townhouse/ทาวน์เฮ้าส์",
           "condominium": "Condominium/คอนโดฯ", "land": "Land/ที่ดิน",
           "commercial": "Commercial Building/อาคารพาณิชย์",
           "office": "Commercial Building/อาคารพาณิชย์",
           "apartment": "Apartment/อพาทเมนท์", "warehouse": "Warehouse/โกดัง"}),
        F("#form1 [name=province]", "location", "pick", Area(),
          template="{province}|{district}"),
        F("#description", "description"),
        F("#price", "salePrice"), F("#rental", "rentalPrice"),
        F("#namec", "contactName", max_length=30), F("#telephone", "contactPhone"),
        F("#em", "contactEmail", max_length=50),
        F("#exp1", "", "select", fixed="365"),  # days
    ),
    image_inputs=tuple(f"#file{n}" for n in range(1, 7)), max_images=6,
    answer_image_selector="img[src*='captcha.php']", answer_input_selector="#im",
    submit_selector="#pp",
    success_selector="",  # unknown until a real submission
    my_listings_url="http://www.thaihomelist.com/member.php",
    listing_link_selector="a[href*='home-th-']",
    id_pattern=r"home-th-(\d+)",
)
