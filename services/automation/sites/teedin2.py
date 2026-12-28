"""teedin2.com -- TRIAL: filled, but no real submission is confirmed.

No membership: the account's e-mail is not used, and its password becomes the listing's own code
for editing and deleting it on the website. No CAPTCHA (2026-12-28). Its rules forbid repeating a
listing. The kind of title deed is required and shown publicly, so a person chooses it for every
listing. The choice about agents stays on the website's own default.
"""

from automation.adapters.base import FieldSpec
from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

# The website's names, word for word: the option is found by its text.
DEEDS = [
    "โฉนดที่ดิน (น.ส. 4)", "โฉนดที่ดิน (น.ส. 4 ก)", "โฉนดที่ดิน (น.ส. 4 ข)",
    "โฉนดที่ดิน (น.ส. 4 ค)", "โฉนดที่ดิน (น.ส. 4 ง)", "โฉนดที่ดิน (น.ส. 4 จ)",
    "หนังสือรับรองการทำประโยชน์ (น.ส.3)", "หนังสือรับรองการทำประโยชน์ (น.ส.3 ก)",
    "หนังสือรับรองการทำประโยชน์ (น.ส.3 ข)", "แบบแจ้งการครอบครองที่ดิน (ส.ค.1)",
    "ใบจอง (น.ส. 2)", "ใบไต่สวน (น.ส. 5)", "เอกสารสิทธิ์อื่นๆ",
]
# 1 land, 2 land with a house, 3 land with another building. There is no choice for a condo.
TYPES = {"land": "1", "house": "2", "townhouse": "2", "apartment": "3", "commercial": "3",
         "office": "3", "warehouse": "3"}
# The website asks for the region first; its lists of provinces were read on 2026-12-28.
REGIONS = {
    "1": ("กรุงเทพมหานคร", "กำแพงเพชร", "ชัยนาท", "นครนายก", "นครปฐม", "นครสวรรค์", "นนทบุรี",
          "ปทุมธานี", "พระนครศรีอยุธยา", "พิจิตร", "พิษณุโลก", "เพชรบูรณ์", "ลพบุรี",
          "สมุทรปราการ", "สมุทรสงคราม", "สมุทรสาคร", "สระบุรี", "สิงห์บุรี", "สุโขทัย",
          "สุพรรณบุรี", "อ่างทอง", "อุทัยธานี"),
    "2": ("เชียงราย", "เชียงใหม่", "น่าน", "พะเยา", "แพร่", "แม่ฮ่องสอน", "ลำปาง", "ลำพูน",
          "อุตรดิตถ์"),
    "3": ("กาฬสินธุ์", "ขอนแก่น", "ชัยภูมิ", "นครพนม", "นครราชสีมา", "บึงกาฬ", "บุรีรัมย์",
          "มหาสารคาม", "มุกดาหาร", "ยโสธร", "ร้อยเอ็ด", "เลย", "ศรีสะเกษ", "สกลนคร", "สุรินทร์",
          "หนองคาย", "หนองบัวลำภู", "อำนาจเจริญ", "อุดรธานี", "อุบลราชธานี"),
    "4": ("จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี", "ตราด", "ปราจีนบุรี", "ระยอง", "สระแก้ว"),
    "5": ("กระบี่", "ชุมพร", "ตรัง", "นครศรีธรรมราช", "นราธิวาส", "ปัตตานี", "พังงา", "พัทลุง",
          "ภูเก็ต", "ยะลา", "ระนอง", "สงขลา", "สตูล", "สุราษฎร์ธานี"),
    "6": ("กาญจนบุรี", "ตาก", "ประจวบคีรีขันธ์", "เพชรบุรี", "ราชบุรี"),
}

RECIPE = SiteRecipe(
    key="teedin2.com", name="ที่ดิน 2 (ทดลอง)", trial=True,
    open_access=True, confirm_code=True,
    required=("description", "price", "landArea", "district", "subdistrict",
              "contactName", "contactPhone", "contactEmail"),
    custom_fields=(FieldSpec("deedType", "ประเภทเอกสารสิทธิ์", "select", options=DEEDS),),
    login_url="https://www.teedin2.com/topic1Policy.php",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="[name=acceptBTN]",
    new_listing_url="https://www.teedin2.com/topic1Policy.php",
    before_form=("[name=acceptBTN]",),
    fields=(
        F("[name=thisForSaleField][value='{value}']", "listingType", "check",
          {"sale": "1", "rent": "2"}),
        F("[name=thisTypeField][value='{value}']", "propertyType", "check", TYPES),
        F("#title", "title", max_length=300, remove=r"[<>\\^'\"]"),
        F("[name=thisPriceField]", "price"),
        F("#region", "province", "select",
          {province: region for region, names in REGIONS.items() for province in names}),
        F("#province", "province", "pick"), F("#amphur", "district", "pick"),
        F("#district", "subdistrict", "pick"),
        F("#detailTA", "description", max_length=4000),
        # All of it in square wah. The box drops the point, so 799.2 would become 7992.
        F("#size3", "landArea", remove=r"\..*"),
        F("#deedType", "deedType", "pick"),
        F("#name", "contactName", max_length=150), F("#phone", "contactPhone", max_length=60),
        F("#email", "contactEmail", max_length=60),
        F("#password", "accountPassword", max_length=20),
    ),
    image_inputs=tuple(f"#pictureField{n}" for n in (1, 2, 3)), max_images=3,
    submit_selector="#submitForm",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.teedin2.com/",  # newest first
    listing_link_selector="a[href*='/detail/']", id_pattern=r"/detail/(\d+)",
)
