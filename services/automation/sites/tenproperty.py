"""10property.com -- TRIAL: filled, but no real submission is confirmed.

No membership needed. A person answers the typed CAPTCHA for every listing, and the account's
password becomes the listing's own code for editing and deleting it on the website.
Its rules forbid repeating a listing; the site also shares listings on its Facebook pages.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "บ้านเดี่ยว", "townhouse": "ทาวน์เฮาส์", "condominium": "คอนโด",
         "apartment": "อพาร์ทเม้นท์", "commercial": "อาคารพาณิชย์", "office": "อาคาร",
         "land": "ที่ดิน", "warehouse": "โกดัง"}

RECIPE = SiteRecipe(
    key="10property.com", name="10property (ทดลอง)", trial=True,
    open_access=True, confirm_code=True,
    required=("description", "price", "district", "subdistrict", "contactName", "contactPhone"),
    login_url="https://www.10property.com/free-post/",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="form[name=p] #code1",
    new_listing_url="https://www.10property.com/free-post/",
    hide_selector="ins.adsbygoogle",
    fields=(
        F("#bn", "listingType", "select", {"sale": "1", "rent": "2"}),
        F("form[name=p] #ptype", "propertyType", "select", TYPES),
        F("form[name=p] #province", "province", "pick"),
        F("form[name=p] [name=amphur]", "district", "pick"),
        F("form[name=p] [name=tumbon]", "subdistrict", "pick"),
        F("#title", "title"), F("#detail", "description"),
        F("#psize", "", fixed="ไม่ระบุ"),
        F("#psize", "landArea", template="{landArea} ตร.ว."),
        F("#psize", "usableArea", template="{usableArea} ตร.ม."),
        F("form[name=p] #price", "price"), F("#duedate", "", "select", fixed="12"),
        F("form[name=p] #name", "contactName"), F("form[name=p] #phone", "contactPhone"),
        F("form[name=p] #email", "contactEmail", max_length=60),
        F("#code", "accountPassword", max_length=20),
    ),
    image_each_input="#file", image_each_done="#img_{n}", max_images=18,
    answer_image_selector="#captcha img", answer_input_selector="#code1",
    submit_selector="form[name=p] input[type=submit]", confirm_submit="ต้องการลงประกาศ",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.10property.com/",
    listing_link_selector="a[href]", id_pattern=r"10property\.com/(\d+)/",
)
