"""mall2hand.com -- TRIAL: filled, but no real submission is confirmed."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "74", "townhouse": "75", "condominium": "76", "apartment": "77",
         "commercial": "78", "land": "79", "office": "80", "warehouse": "80"}

RECIPE = SiteRecipe(
    key="mall2hand.com", name="Mall2hand (ทดลอง)", trial=True, match_title=True,
    required=("description", "district", "contactName"),
    login_url="https://www.mall2hand.com/login/",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='/login/logout.php']",
    new_listing_url="https://www.mall2hand.com/post.php",
    fields=(
        F("[name=sapap][value='{value}']", "", "check", fixed="2hand"),
        F("#car_name", "title", max_length=90),
        F("[name=want][value='{value}']", "listingType", "check",
          {"sale": "sale", "rent": "forrent"}),
        F("#b_id", "", "pick", fixed="73"),  # property
        F("#v_id", "propertyType", "pick", TYPES),
        F("#price", "price"), F("#detailBox", "description"),
        F("#seller", "contactName"), F("#tel", "contactPhone"),
        F("#province_id", "province", "pick"), F("#amphur_id", "district", "pick"),
    ),
    image_input_selector="#filesMulti", image_uploaded_selector=".pic_post .btnDelImg",
    max_images=9,
    submit_selector="#postprakad button[name=Submit]",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.mall2hand.com/prakad.php",
    listing_link_selector="a[href*='edit-post.php?id=']",
    id_pattern=r"id=(\d+)", public_url="https://www.mall2hand.com/items/{id}.html",
)
