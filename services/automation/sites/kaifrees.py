"""kaifrees.com -- TRIAL: the form was filled, but no real submission has been confirmed."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "house": "7", "condominium": "8", "townhouse": "9", "land": "10", "commercial": "11",
    "apartment": "38", "office": "39", "warehouse": "40",
}

RECIPE = SiteRecipe(
    key="kaifrees.com", name="Kaifrees (ทดลอง)", trial=True, match_title=True,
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
        F("[data-a=wa]", "landArea"), F("[data-a=sqm]", "usableArea"),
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
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.kaifrees.com/dashboard",
    listing_link_selector="a[href*='/detail/']",
)
