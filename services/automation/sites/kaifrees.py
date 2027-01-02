"""kaifrees.com -- a real listing was published and found again on 2026-12-27."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "house": "7", "condominium": "8", "townhouse": "9", "land": "10", "commercial": "11",
    "apartment": "38", "office": "39", "warehouse": "40",
}

RECIPE = SiteRecipe(
    key="kaifrees.com", name="Kaifrees", match_title=True,
    required=("description",),
    login_url="https://www.kaifrees.com/login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href='/logout']",
    new_listing_url="https://www.kaifrees.com/dashboard/post",
    fields=(
        F("select[name=category_id]", "", "select", fixed="6"),  # อสังหาริมทรัพย์
        F("select[name=sub_category_id]", "propertyType", "select", TYPES),
        F("[data-a=deal]", "listingType", "select", {"sale": "ขาย", "rent": "ให้เช่า"}),
        F("[data-a=bed]", "bedrooms"), F("[data-a=bath]", "bathrooms"),
        F("[data-a=wa]", "landArea", decimals=1),
        F("[data-a=sqm]", "usableArea", decimals=0),  # the exact size stays in the text
        F("[data-a=floors]", "floorNumber"),
        F("input[name=title]", "title"), F("input[name=price]", "price"),
        F("textarea[name=description]", "description"),
        F("select[name=province_id]", "province", "pick"),
        F("select[name=amphoe_id]", "district", "pick"),
        F("select[name=tambon_id]", "subdistrict", "pick"),
        F("input[name=phone]", "contactPhone"), F("input[name=line_id]", "contactLineId"),
    ),
    image_input_selector="input[data-up-input]",
    image_uploaded_selector="[data-up-grid] input[name=images]",
    submit_selector="form:has(select[name=category_id]) button:has-text('ลงประกาศ')",
    success_selector="",
    my_listings_url="https://www.kaifrees.com/dashboard",
    listing_link_selector="a[href*='/detail/']",
    delete_in_list=".my-actions button[name=do][value=delete]", delete_dialog="ลบประกาศนี้ถาวร",
)
