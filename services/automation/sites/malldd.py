"""malldd.com -- a real listing with 13 photos was published and checked on 2026-12-27."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "26", "townhouse": "27", "commercial": "28", "condominium": "29",
         "apartment": "30", "land": "31"}

RECIPE = SiteRecipe(
    key="malldd.com", name="MallDD", match_title=True,
    required=("description", "contactPhone", "contactEmail"),
    login_url="https://www.malldd.com/posting",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='logout']",
    new_listing_url="https://www.malldd.com/posting",
    fields=(
        F("#name", "title", max_length=75),  # it cuts off the rest without a word
        F("#section", "listingType", "select", {"sale": "1", "rent": "3"}),
        F("#group", "", "select", fixed="6"),  # อสังหาริมทรัพย์
        F("#cate", "propertyType", "pick", TYPES),
        F("#detail", "description"),
        F("#Province", "province", "pick"), F("#District", "district", "pick"),
        F("#price", "price"),
        F("#phone", "contactPhone"), F("#form1 #email", "contactEmail"),
        F("#lineid", "contactLineId"),
        F("#form1 [name=checked]", "", "check", fixed="yes"),  # accepts the posting terms
    ),
    submit_selector="#submits",
    success_selector="",
    my_listings_url="https://www.malldd.com/maneg_post",
    listing_link_selector="a[href*='/posts/']",
    photos_url="https://www.malldd.com/edit_img.php?id={id}",
    photos_input_selector="#photoimg",
    id_pattern=r"/posts/(\d+)",
)
