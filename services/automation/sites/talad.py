"""talad.me -- proven by a real listing (1104989, 2026-12-28).

It asks for no sale/rent choice and no sizes, so those are only in the title and text.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "205", "townhouse": "206", "commercial": "207", "condominium": "208",
         "apartment": "209", "land": "210", "office": "211", "warehouse": "211"}

RECIPE = SiteRecipe(
    key="talad.me", name="Talad.me", match_title=True,
    allow_site_description=True,
    required=("description", "district", "postalCode", "contactPhone"),
    login_url="https://talad.me/user/login",
    username_selector="[name=email]", password_selector="[name=password]",  # noqa: S106
    login_submit_selector="form:has([name=password]) [type=submit]",
    logged_in_selector="a[href$='/user/logout']",
    new_listing_url="https://talad.me/post",
    fields=(
        F("#postFrm [name=title]", "title"),
        F("#select_category", "", "click", fixed="open"),
        F("#category_choice_0 [data-id='{value}']", "", "click", fixed="23"),  # property
        F("#category_choice_23 [data-id='{value}']", "propertyType", "click", TYPES),
        F("#price", "price"), F("#postFrm [name=detail]", "description"),
        F("#province", "province", "pick"), F("#district", "district", "pick"),
        F("#postFrm [name=postcode]", "postalCode"), F("#phone", "contactPhone"),
    ),
    image_input_selector="#fileupload", image_uploaded_selector="[name='uploadpic[]']",
    submit_selector="#postFrm button[type=submit]",
    success_selector="",  # found in "my listings" instead
    my_listings_url="https://talad.me/user/post",
    listing_link_selector="a[href*='/detail/']",
    id_pattern=r"/detail/(\d+)",
    delete_in_list="a.confirm_delete", delete_dialog="ต้องการลบประกาศ",
)
