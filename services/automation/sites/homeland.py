"""One system on three websites: homeland4sale.com, homeland4rent.com and oho4sale.com.

TRIAL: filled, but no real submission is confirmed. No membership: the account's password becomes
the listing's own code for editing and deleting it. Their terms (read in full on 2026-12-28) do not
forbid software, only posting the same listing twice. Every form ends with a small sum that "proves
you are not a program", so a person answers it for every listing. The hidden-looking box "website"
is a trap for programs and stays empty.
"""

from automation.adapters.base import FieldSpec
from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "บ้านเดี่ยว", "townhouse": "ทาวน์เฮาส์", "condominium": "คอนโด",
         "land": "ที่ดิน", "commercial": "อาคารพาณิชย์", "apartment": "อพาร์ทเม้นท์",
         "office": "อาคาร", "warehouse": "โกดัง"}
OWNER, AGENT = "เจ้าของทรัพย์", "นายหน้า / ตัวแทน / บริษัท"


def recipe(key: str, *kind: F, custom: tuple[FieldSpec, ...] = (), min_images: int = 0,
           ) -> SiteRecipe:
    base = f"https://www.{key}"
    form = f"{base}/ลงประกาศฟรี/"
    return SiteRecipe(
        key=key, name=f"{key} (ทดลอง)", trial=True, open_access=True, confirm_code=True,
        required=("description", "contactName", "contactPhone"), custom_fields=custom,
        login_url=form, new_listing_url=form,
        username_selector="", password_selector="", login_submit_selector="",
        logged_in_selector="#post-form",
        fields=(
            *kind,
            F("#province", "province", "pick"), F("#amphur", "district", "pick"),
            F("#tumbon", "subdistrict", "pick"),
            F("#title", "title", max_length=200), F("#price", "price"),
            # One size only: the land's, or else the usable area.
            F("#psize", "usableArea", template="{usableArea} ตร.ม."),
            F("#psize", "landArea", template="{landArea} ตร.ว."),
            F("#detail", "description"),
            F("#name", "contactName", max_length=100), F("#phone", "contactPhone", max_length=60),
            F("#email", "contactEmail", max_length=60), F("#line", "contactLineId", max_length=50),
            F("#code", "accountPassword", max_length=40),
            F("#months", "", "select", fixed="3"),
        ),
        image_input_selector="#photos", max_images=10, min_images=min_images,
        answer_image_selector="label[for=captcha]", answer_input_selector="#captcha",
        submit_selector="#submit-btn",
        success_selector="",  # unknown until a real submission
        my_listings_url=f"{base}/ค้นหา/?sort=newest",  # everybody's, newest first
        listing_link_selector="a[href]", id_pattern=r"\.com/(\d+)/",
    )


RECIPES = (
    recipe("homeland4sale.com",
           F("#bn", "listingType", "select", {"sale": "1", "rent": "2"}),
           F("#ptype", "propertyType", "select", TYPES),
           # Shown to buyers as "sold by the owner", so a person says which it is.
           F("label[for='seller-{value}']", "sellerType", "click", {OWNER: "1", AGENT: "2"}),
           custom=(FieldSpec("sellerType", "ผู้ลงประกาศเป็น", "select", options=[OWNER, AGENT]),)),
    recipe("homeland4rent.com",
           F("#post-form", "listingType", "wait", {"rent": "only"}),  # refuses anything for sale
           F("#ptype", "propertyType", "select", TYPES)),
    recipe("oho4sale.com",
           F("#bn", "listingType", "select", {"sale": "1", "rent": "2"}),
           F("#ptype", "listingType", "select",
             {"sale": "บ้าน ที่ดิน คอนโด", "rent": "บ้านเช่า ห้องเช่า"}), min_images=1),
)
