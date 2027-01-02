"""One system on several websites. sbaset, ทรัพย์ดีอสังหาระยอง and meekhong are proven (2026-12-27),
athomegroup and พร้อมเช่า too (2026-12-28).

poipetall.com refuses every listing: its own translation service has a wrong key.

The same system also runs acnaraproperty.com, dealbaan.com and toptenestate.com, but those
want a reCAPTCHA tick for every listing, so they are not automated.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

SALE_OR_RENT = {"sale": "sell", "rent": "rent"}
TYPES = {"condominium": "คอนโด", "house": "บ้าน", "land": "ที่ดิน", "townhouse": "ทาวน์โฮม",
         "commercial": "ตึกแถว", "apartment": "อพาร์ตเมนต์", "office": "สำนักงาน",
         "warehouse": "โรงงานโกดัง"}
QUILL = "#editor-container .ql-editor"


def box(name: str) -> str:
    return f"#postForm [name=realestate_post_{name}]"


SIZE = (
    F(box("bedroom"), "bedrooms"), F(box("bathroom"), "bathrooms"),
    # One size only: the usable area wins, and land is measured in square wah.
    F(box("area_size"), "landArea"), F(box("area_unit"), "landArea", "menu", template="ตร.ว."),
    F(box("area_size"), "usableArea"), F(box("area_unit"), "usableArea", "menu", template="ตร.ม."),
)


def recipe(key: str, host: str, *, types: dict[str, str] = TYPES,
           deal: tuple[F, ...] = (F(box("listing_type"), "listingType", "menu", SALE_OR_RENT),),
           size: tuple[F, ...] = SIZE, province: F = F(box("province_id"), "province", "menu"),
           editor: str = QUILL, mine: str = "/cp-account-classified.php",
           before_form: tuple[str, ...] = (), trial: bool = True) -> SiteRecipe:
    base = f"https://www.{host}"
    return SiteRecipe(
        key=key, name=f"{key} (ทดลอง)" if trial else key, trial=trial, match_title=True,
        required=("description",),
        login_url=f"{base}/th/",
        login_open_selector="button.px-4[data-bs-target='#loginModal']",
        username_selector="#loginModal [name=login_email]",
        password_selector="#loginModal [name=login_password]",  # noqa: S106
        login_submit_selector="#loginModal button[value=login]",
        logged_in_selector="a[href*='cp-account-classified']",
        new_listing_url=f"{base}/th/post/",
        before_form=before_form,
        fields=(
            *deal,
            F(box("title"), "title"),
            F(box("property_type"), "propertyType", "menu", types),
            F("#priceInputDisplay", "price"),
            *size,
            F(editor, "description"),
            province,
            F(box("address_detail"), "location"),
            F(box("phone"), "contactPhone"), F(box("idline"), "contactLineId"),
        ),
        image_input_selector="#imageUploadInput", min_images=2,
        submit_selector="#postForm button[type=submit]",
        success_selector="",  # unknown until a real submission
        my_listings_url=base + mine,
        listing_link_selector="a[href*='/R'][href$='.html']",
        id_pattern=r"/R(\d+)-",
        delete_in_list="button.btn-delete", delete_confirm_selector=".swal2-confirm",
    )


RECIPES = (
    recipe("sbaset.com", "sbaset.com", trial=False),
    recipe("ทรัพย์ดีอสังหาระยอง.com", "xn--72ca1bl9ayacde2emvf4bgft2c33a.com",
           trial=False),
    recipe("meekhong.com", "meekhong.com", editor="#editor-container", trial=False,
           types={**TYPES, "apartment": "หอพัก/อพาร์ตเมนต์"}),
    # Poipet, Aranyaprathet and "other" are the only places it knows.
    recipe("poipetall.com", "poipetall.com", deal=(F("#typeSystemInput", "", "menu", fixed="0"),
                 F(box("listing_type"), "listingType", "menu", SALE_OR_RENT)),
           types={"condominium": "คอนโด", "house": "บ้าน–อาคาร–ตึก", "townhouse": "บ้าน–อาคาร–ตึก",
                  "commercial": "บ้าน–อาคาร–ตึก", "apartment": "ห้องพัก–อพาร์ตเมนต์",
                  "office": "ออฟฟิศ–สำนักงาน", "land": "ที่ดิน–โกดัง–โรงงาน",
                  "warehouse": "ที่ดิน–โกดัง–โรงงาน"},
           province=F(box("province_id"), "", "menu", fixed="อื่นๆ")),
    # Rentals only.
    recipe("athomegroup.net", "athomegroup.net", trial=False,
           before_form=("[data-post-system='0']",),
           deal=(F("#dailyMonthlyInput", "listingType", "menu", {"rent": "1"}),
                 F("#dailyMonthlyCountInput", "", fixed="1"),
                 F("#dailyMonthlyDetailInput", "price", template="ค่าเช่า {price} บาทต่อเดือน"))),
    recipe("พร้อมเช่า.com", "xn--b3c3bjh4c6a4gxce.com", editor="#postForm .ql-editor", size=(),
           trial=False,
           deal=(F("[name=realestate_post_rent_unit][value='{value}']", "listingType", "check",
                   {"rent": "month"}),),
           types={"condominium": "ที่พัก", "house": "ที่พัก", "townhouse": "ที่พัก",
                  "apartment": "ที่พัก", "commercial": "อาคารสำนักงานและพื้นที่",
                  "office": "อาคารสำนักงานและพื้นที่", "warehouse": "อาคารสำนักงานและพื้นที่",
                  "land": "อาคารสำนักงานและพื้นที่"}),
)
