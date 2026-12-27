"""ezymar.com -- TRIAL: filled, but no real submission is confirmed.

Titles hold 60 characters and descriptions 2,000. The category and the place are chosen in
pop-up lists.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "house": "บ้าน", "townhouse": "ทาวน์เฮาส์", "condominium": "คอนโด",
    "apartment": "หอพัก อพาร์ทเม้นท์", "commercial": "ตึกแถว อาคารพาณิชย์", "land": "ที่ดิน",
    "office": "สำนักงาน ออฟฟิศ", "warehouse": "โรงงาน โกดัง",
}
CHOICE = 'text="{value}" >> nth=-1'

RECIPE = SiteRecipe(
    key="ezymar.com", name="Ezymar (ทดลอง)", trial=True, match_title=True,
    required=("description", "contactPhone"),
    login_url="https://www.ezymar.com/login?redirectUri=%2F",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href='/member/my-post']",
    new_listing_url="https://www.ezymar.com/post",
    fields=(
        F("button:has-text('เลือกหมวดหมู่สินค้า')", "", "click", fixed="open"),
        F(CHOICE, "", "click", fixed="อสังหาริมทรัพย์"),
        F(CHOICE, "propertyType", "click", TYPES),
        F("#postAction{value}", "listingType", "check", {"sale": "sell", "rent": "rent"}),
        F("#formControlsTitle", "title", max_length=60, remove=r"[^\w\s\u0E00-\u0E7F,.\-/&@()]"),
        F("#conditionUsed", "", "check", fixed="used"),
        F("#formControlsPrice", "price"),
        F("#formControlsArea", "usableArea", optional=True),
        F("#formControlsBedroom", "bedrooms", optional=True),
        F("#formControlsBathroom", "bathrooms", optional=True),
        F("#formControlsDescription", "description", max_length=2000),
        F("button:has-text('เลือกที่อยู่รับสินค้า')", "", "click", fixed="open"),
        F(CHOICE, "province", "click"), F(CHOICE, "district", "click"),
        F("#formControlsPhone", "contactPhone", remove=r"\D+"),
        F("#formControlsLineID", "contactLineId", max_length=26),
    ),
    image_input_selector="input[type=file] >> nth=1", max_images=8,
    submit_selector="button:has-text('ลงประกาศขาย')",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.ezymar.com/member/my-post",
    listing_link_selector="a[href*='/p-']",
    id_pattern=r"/p-(\d+)",
)
