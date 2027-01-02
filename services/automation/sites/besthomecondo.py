"""besthomecondo.com (WordPress, Houzez theme).

One real listing was published with this recipe on 2026-12-26, photos included
(/?p=241653). After submitting, the site goes to create-listing/?edit_property=ID&success=1.

Before posting, "my listings" is searched for the property code, so a property that is
already there is recorded instead of posted twice. Renew, edit and delete are not done.
Only Bangkok and six nearby provinces can be chosen.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "condominium": "79", "house": "80", "townhouse": "81", "land": "82", "office": "85",
    "commercial": "86", "apartment": "87", "warehouse": "88",
}

RECIPE = SiteRecipe(
    key="besthomecondo.com", name="Best Home Condo",
    login_url="https://www.besthomecondo.com/create-listing/",
    login_open_selector="a:has-text('เข้าสู่ระบบ')",
    username_selector="[name=username]:visible",
    password_selector="[name=password]:visible",  # noqa: S106 -- a CSS selector
    login_submit_selector="#houzez-login-btn:visible",
    logged_in_selector="a[href*='action=logout']",
    new_listing_url="https://www.besthomecondo.com/create-listing/",
    fields=(
        F("#property_title", "title"),
        F("#property_description", "description", "tinymce"),
        F("#property_type", "propertyType", "pick", TYPES),
        F("#property_status", "listingType", "pick", {"sale": "83", "rent": "84"}),
        F("#property_price", "price"),
        F("#property_bedrooms", "bedrooms"), F("#property_bathrooms", "bathrooms"),
        F("#property_size", "usableArea"), F("#property_land", "landArea"),
        F("#property_id", "code"),
        F("#geocomplete", "address"),
        F("#country", "province", "pick"),
        F("#countyState", "district", "pick", template="{province}-{district}"),
        F("#city", "subdistrict", "pick", template="{province}-{district}-{subdistrict}"),
        F("#zip", "postalCode"),
        F("#latitude", "latitude"), F("#longitude", "longitude"),
    ),
    image_input_selector="#houzez_gallery_dragDrop input[type=file]",
    image_uploaded_selector="input[name='propperty_image_ids[]']",
    submit_selector="#add_new_property",
    success_selector="text=Submitted successfully",
    my_listings_url="https://www.besthomecondo.com/my-properties/",
    listing_link_selector="a[href*='/property/']",
    listing_row_selector="tr:has(a[href*='/property/'])",
    listings_page_url="https://www.besthomecondo.com/my-properties/page/{page}/",
    delete_in_list="a.delete-property", delete_confirm_selector=".bootbox .btn-primary",
    hide_selector=".cmplz-cookiebanner",
)
