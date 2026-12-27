"""est2go.com -- a real listing was published and checked on 2026-12-27.

The form has four pages ("ถัดไป" three times). Usable area and floor are required.
There is no "apartment" type; หอพัก is nearest.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "condominium": "คอนโดมิเนียม", "townhouse": "ทาวน์เฮ้าส์", "land": "ที่ดิน",
    "house": "บ้านเดี่ยว", "apartment": "หอพัก", "commercial": "อาคารพาณิชย์",
    "office": "อาคารสำนักงาน",
}

RECIPE = SiteRecipe(
    key="est2go.com", name="EST2GO", match_title=True,
    required=("description", "usableArea", "floorNumber", "bedrooms", "bathrooms", "address"),
    login_url="https://est2go.com/auth/signin",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href='/dashboard/analytics']",
    new_listing_url="https://est2go.com/dashboard/properties/new",
    fields=(
        F("input[name=title]", "title"),
        F("select[name=purpose]", "listingType", "pick", {"sale": "ขาย", "rent": "เช่า"}),
        F("select[name=propertyTypeId]", "propertyType", "pick", TYPES),
        F("input[name=price]", "price"),
        F("button:has-text('ถัดไป')", "", "click", fixed="next"),  # second page
        F("input[name=size]", "usableArea"),
        F("input[name=landsize]", "landArea"),
        F("input[name=bedrooms]", "bedrooms"), F("input[name=bathrooms]", "bathrooms"),
        F("input[name=floor]", "floorNumber"),
        F("textarea[name=description]", "description"),
        F("button:has-text('ถัดไป')", "", "click", fixed="next"),  # third page
        F("input[name=location]", "location"), F("textarea[name=address]", "address"),
        F("button:has-text('ถัดไป')", "", "click", fixed="next"),  # fourth page: photos
    ),
    image_input_selector="#images",
    submit_selector="button:has-text('บันทึก')",  # on the fourth page
    success_selector="",
    my_listings_url="https://est2go.com/dashboard",
    listing_link_selector="a[href$='/edit']", id_pattern=r"/properties/([\w-]+)/edit",
    public_url="https://est2go.com/property/{id}",
)
