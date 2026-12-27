"""bkkasset.com -- TRIAL: filled, but no real submission is confirmed. No apartments or land."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"condominium": "4", "house": "5", "townhouse": "7", "office": "8", "commercial": "9"}
MANY = {str(n): "4" for n in range(3, 201)}  # "more than two bedrooms"

RECIPE = SiteRecipe(
    key="bkkasset.com", name="BKKasset (ทดลอง)", trial=True, match_title=True,
    required=("description", "usableArea", "bedrooms", "bathrooms", "floorNumber"),
    login_url="https://www.bkkasset.com/login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='/db/logout']",
    new_listing_url="https://www.bkkasset.com/add",
    fields=(
        F("[name=cat_id]", "propertyType", "pick", TYPES),
        F("label[for=type-{value}]", "listingType", "click", {"sale": "01", "rent": "02"}),
        F("#title_input", "title"),
        F("#type_room", "bedrooms", "pick", {"0": "1", "1": "2", "2": "3", **MANY}),
        F("#size", "usableArea"),
        F("[name=badroom]", "bathrooms", "pick", {str(n): "3" for n in range(3, 201)}),
        F("#form1 [name=floor]", "floorNumber"),
        F("#price_room", "price", optional=True),
        F("#listing_price", "price", optional=True),  # the rent; shown for rentals only
        F("#amphur_input", "district"), F("#province_select", "province", "pick"),
        F("#detail", "description", "ckeditor"),
        # The contact details come from the account and cannot be changed here.
        F("#remember-me", "", "check", fixed="yes"),  # accepts the posting terms
    ),
    image_input_selector="#addfile1", max_images=20,
    submit_selector="#form1 button[type=submit]:has-text('สร้างประกาศ')",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.bkkasset.com/mycondo",
    listing_link_selector="a[href*='/property/']",
    id_pattern=r"/property/(\d+)",
)
