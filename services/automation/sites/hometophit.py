"""hometophit.com -- a real listing was published and checked on 2026-12-27.

The public page shows the first photo only, also for everybody else's listings.

Four photos of at most 85 kB each. Bangkok also asks for a group of districts.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

PROVINCES = {
    "กรุงเทพมหานคร": "1", "กระบี่": "2", "กาญจนบุรี": "3", "กาฬสินธุ์": "4", "กำแพงเพชร": "5",
    "ขอนแก่น": "6", "จันทบุรี": "7", "ฉะเชิงเทรา": "8", "ชลบุรี": "9", "ชัยนาท": "10",
    "ชัยภูมิ": "11", "ชุมพร": "12", "เชียงราย": "13", "เชียงใหม่": "14", "ตรัง": "15",
    "ตราด": "16", "ตาก": "17", "นครนายก": "18", "นครปฐม": "19", "นครพนม": "20",
    "นครราชสีมา": "21", "นครศรีธรรมราช": "22", "นครสวรรค์": "23", "นนทบุรี": "24",
    "นราธิวาส": "25", "น่าน": "26", "บุรีรัมย์": "27", "ปทุมธานี": "28", "ประจวบคีรีขันธ์": "29",
    "ปราจีนบุรี": "30", "ปัตตานี": "31", "พระนครศรีอยุธยา": "32", "พะเยา": "33", "พังงา": "34",
    "พัทลุง": "35", "พิจิตร": "36", "พิษณุโลก": "37", "เพชรบุรี": "38", "เพชรบูรณ์": "39",
    "แพร่": "40", "ภูเก็ต": "41", "มหาสารคาม": "42", "มุกดาหาร": "43", "แม่ฮ่องสอน": "44",
    "ยโสธร": "45", "ยะลา": "46", "ร้อยเอ็ด": "47", "ระนอง": "48", "ระยอง": "49", "ราชบุรี": "50",
    "ลพบุรี": "51", "ลำปาง": "52", "ลำพูน": "53", "เลย": "54", "ศรีสะเกษ": "55", "สกลนคร": "56",
    "สงขลา": "57", "สตูล": "58", "สมุทรปราการ": "59", "สมุทรสงคราม": "60", "สมุทรสาคร": "61",
    "สระแก้ว": "62", "สระบุรี": "63", "สิงห์บุรี": "64", "สุโขทัย": "65", "สุพรรณบุรี": "66",
    "สุราษฎร์ธานี": "67", "สุรินทร์": "68", "หนองคาย": "69", "หนองบัวลำภู": "70",
    "อ่างทอง": "71", "อำนาจเจริญ": "72", "อุดรธานี": "73", "อุตรดิตถ์": "74", "อุทัยธานี": "75",
    "อุบลราชธานี": "76",
}
BANGKOK = {
    "ป้อมปราบศัตรูพ่าย": "10100", "สัมพันธวงศ์": "10100", "คลองเตย": "10110", "วัฒนา": "10110",
    "บางคอแหลม": "10120", "ยานนาวา": "10120", "ราษฎร์บูรณะ": "10140", "ทุ่งครุ": "10140",
    "จอมทอง": "10150", "บางขุนเทียน": "10150", "บางบอน": "10150", "ภาษีเจริญ": "10160",
    "หนองแขม": "10160", "บางแค": "10160", "ตลิ่งชัน": "10170", "ทวีวัฒนา": "10170",
    "พระนคร": "10200", "ดอนเมือง": "10210", "หลักสี่": "10210", "บางเขน": "10220",
    "สายไหม": "10220", "คันนายาว": "10230", "บางกะปิ": "10240", "บึงกุ่ม": "10240",
    "สะพานสูง": "10240", "ประเวศ": "10250", "สวนหลวง": "10250", "พระโขนง": "10260",
    "บางนา": "10260", "ดุสิต": "10300", "ลาดพร้าว": "10310", "ห้วยขวาง": "10310",
    "วังทองหลาง": "10310", "ปทุมวัน": "10330", "พญาไท": "10400", "ราชเทวี": "10400",
    "ดินแดง": "10400", "บางรัก": "10500", "มีนบุรี": "10510", "คลองสามวา": "10510",
    "ลาดกระบัง": "10520", "หนองจอก": "10530", "คลองสาน": "10600", "ธนบุรี": "10600",
    "บางกอกใหญ่": "10600", "บางกอกน้อย": "10700", "บางพลัด": "10700", "บางซื่อ": "10800",
    "จตุจักร": "10900", "สาทร": "10120",
}


class Zone(dict[str, str]):
    """"{province}|{district}" -> the Bangkok zone; empty, so left out, anywhere else."""

    def get(self, key: str, default: str = "") -> str:  # type: ignore[override]
        province, _, district = key.partition("|")
        return (BANGKOK.get(district.removeprefix("เขต"), "")
                if province == "กรุงเทพมหานคร" else "")


FORM = "[name=homepost]"
COUNTS = {str(n): "99" for n in range(11, 1000)}  # "more than 10"

RECIPE = SiteRecipe(
    key="hometophit.com", name="Hometophit", match_title=True,
    required=("description", "province"),
    login_url="http://www.hometophit.com/hometh/login.php",
    username_selector="#mem_user", password_selector="#mem_pwd",  # noqa: S106
    login_submit_selector="form:has(#mem_pwd) [name=Submit]",
    logged_in_selector="a[href$='logout.php']",
    new_listing_url="http://www.hometophit.com/hometh/home_post.php",
    fields=(
        F("[name=home_name]", "title", remove="!"),  # it drops them itself
        F(f"{FORM} [name=home_type]", "propertyType", "pick",
          {"house": "11", "townhouse": "06", "condominium": "03", "apartment": "25",
           "commercial": "05", "land": "07", "office": "27", "warehouse": "02"}),
        F(f"{FORM} [name=home_for]", "listingType", "pick", {"sale": "2", "rent": "4"}),
        F("[name=home_timeshow]", "", "select", fixed="4"),  # six months
        # One size only: the usable area wins, and land is measured in square wah.
        F("[name=home_area]", "landArea", max_length=7),
        F("[name=home_areatype]", "landArea", "select", template="1"),
        F("[name=home_area]", "usableArea", max_length=7),
        F("[name=home_areatype]", "usableArea", "select", template="2"),
        F("[name=home_bedr]", "bedrooms", "select", COUNTS),
        F("[name=home_bathr]", "bathrooms", "select", COUNTS),
        F("[name=home_detail]", "description"),
        F("[name=home_price]", "salePrice"), F("[name=home_rent]", "rentalPrice"),
        F("[name=home_address]", "location"),
        F("[name=mem_city]", "province", "pick", PROVINCES),
        F("[name=mem_city]", "", "click", fixed="open"),  # unlocks the zones
        F("[name=mem_province]", "location", "pick", Zone(), template="{province}|{district}"),
    ),
    image_inputs=("[name=home_pic]", "[name=home_pic2]", "[name=home_pic3]", "[name=home_pic4]"),
    max_images=4, max_image_side=1000, max_image_bytes=80_000,
    submit_selector=f"{FORM} [name=Submit]",
    success_selector="",  # unknown until a real submission
    my_listings_url="http://www.hometophit.com/hometh/mem_panel.php",
    listing_link_selector="a[href*='home_view.php?home_id=']",
    id_pattern=r"home_id=(\d+)",
)
