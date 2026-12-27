"""taladx.com -- TRIAL: filled, but no real submission is confirmed.

Posted without membership, which the site allows: on 2026-12-27 its sign-in page only returned an
error page. A person answers the question at the end of the form, and the account's password
becomes the listing's own password. The terms say not to post the same listing many times.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

SUBCATEGORY = {
    "house": "1147", "land": "1148", "condominium": "1149", "apartment": "1150",
    "office": "1151", "commercial": "1153", "townhouse": "1154", "warehouse": "1155",
}

RECIPE = SiteRecipe(
    key="taladx.com", name="TALAD X (ทดลอง)", trial=True, open_access=True, confirm_code=True,
    required=("description", "price", "district", "contactName", "contactPhone",
              "contactEmail"),
    login_url="https://www.taladx.com/post-add.php",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="#postadd",
    new_listing_url="https://www.taladx.com/post-add.php",
    fields=(
        F("#type", "", "select", fixed="guest"),  # "private person", not a company
        F("#want", "listingType", "select", {"sale": "sale", "rent": "forrent"}),
        F("#status", "", "select", fixed="2hand"),
        F("#duration", "", "select", fixed="-1"),
        F("#category", "", "select", fixed="1009"),  # real estate
        F("#subcategory", "propertyType", "select", SUBCATEGORY),
        F("#city", "province", "pick"),  # options are Thai province names
        F("#district", "district", "pick"),
        F("#name", "title"), F("#price", "price"),
        F("#detail", "description", "ckeditor"),
        F("#contact", "contactName"), F("#formpost #email", "contactEmail"),
        F("#phone", "contactPhone"), F("#address", "address"),
        F("#province", "province", "pick"), F("#amphur", "district", "pick"),
        F("#zipcode", "postalCode"),
        F("#formpost #password", "accountPassword"),
        F("#accept", "", "check", fixed="yes"),
    ),
    image_inputs=tuple(f"#photo{n}" for n in range(1, 7)), max_images=6,
    answer_image_selector="p:has(#answer)", answer_input_selector="#answer",
    submit_selector="#postadd",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.taladx.com/",
    listing_link_selector="a[href*='/view']", id_pattern=r"/view\D*(\d+)",
)
