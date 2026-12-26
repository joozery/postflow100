"""taladx.com. DRAFT: not registered, so customers cannot use it.

Checked on the live site on 2026-12-26: the form fills without submitting, and signing in works.

Still to do before registering it:
- submit one real listing and learn what success looks like;
- the list page shows titles, not the property code, so finding a listing needs its own method;
- delete is a link on the list page (manage-post.php?delete=ID) with a confirm box, edit is
  post-edit.php?id=ID, and the site allows moving a listing up once a day.
The sign-in page sometimes returns an error page; retry loading it, not submitting it.

The site's terms say not to post the same listing many times: keep renewal off until checked.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

SUBCATEGORY = {
    "house": "1147", "land": "1148", "condominium": "1149", "apartment": "1150",
    "office": "1151", "commercial": "1153", "townhouse": "1154", "warehouse": "1155",
}

RECIPE = SiteRecipe(
    key="taladx.com", name="TALAD X",
    login_url="https://www.taladx.com/member.php",
    username_selector="#formmember #email",
    password_selector="#formmember #password",  # noqa: S106 -- a CSS selector
    login_submit_selector="#login",
    new_listing_url="https://www.taladx.com/post-add.php",
    fields=(
        F("#type", "", "select", fixed="guest"),  # "private person", not a company
        F("#want", "listingType", "select", {"sale": "sale", "rent": "forrent"}),
        F("#status", "", "select", fixed="2hand"),
        F("#duration", "", "select", fixed="-1"),
        F("#category", "", "select", fixed="1009"),  # real estate
        F("#subcategory", "propertyType", "select", SUBCATEGORY),
        F("#city", "province", "select"),  # options are Thai province names
        F("#district", "district", "select"),
        F("#name", "title"), F("#price", "price"),
        F("#detail", "description", "ckeditor"),
        F("#contact", "contactName"), F("#formpost #email", "contactEmail"),
        F("#phone", "contactPhone"), F("#address", "address"),
        F("#province", "province", "select"), F("#amphur", "district", "select"),
        F("#zipcode", "postalCode"),
        F("#accept", "", "check", fixed="yes"),
    ),
    image_inputs=tuple(f"#photo{n}" for n in range(1, 7)),
    answer_image_selector="p:has(#answer)", answer_input_selector="#answer",
    submit_selector="#postadd",
    # Checked with a real account.
    logged_in_selector="a[href$='logout.php']",
    my_listings_url="https://www.taladx.com/manage-post.php",
    listing_link_selector="a[href*='/view']",
    # Unknown until a real listing is submitted.
    success_selector="",
)
