"""myhomedd.com -- TRIAL: filled, but no real submission is confirmed.

Two photos at most, and a typed CAPTCHA that a person answers for every listing.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

MAIN = "https://myhomedd.com/main/"

RECIPE = SiteRecipe(
    key="myhomedd.com", name="MyHomeDD (ทดลอง)", trial=True, match_title=True,
    required=("description", "contactName", "contactPhone"),
    login_url=MAIN,
    username_selector="[name=user]", password_selector="[name=pass]",  # noqa: S106
    login_submit_selector="form:has([name=pass]) [name=submit]",
    logged_in_selector="a[href$='/logout']",
    new_listing_url=f"{MAIN}ลงประกาศฟรี-อสังหาริมทรัพย์/ลงประกาศฟรี",
    fields=(
        F("#aatype", "listingType", "pick", {"sale": "2", "rent": "3"}),
        F("#atype", "propertyType", "pick",
          {"house": "1", "townhouse": "1", "condominium": "2", "apartment": "3",
           "commercial": "3", "office": "3", "warehouse": "3", "land": "4"}),
        F("#aprovince", "province", "pick"),
        F("#atitle", "title"), F("#aprice", "price"), F("#adetail", "description"),
        F("#cname", "contactName"), F("#caddress", "province"),
        F("#ctelephone", "contactPhone"), F("#cemail", "contactEmail"),
    ),
    image_inputs=("#file1", "#file2"), max_images=2,
    answer_image_selector="img[src*='verify-images.php']", answer_input_selector="#capts",
    submit_selector="#formadd [name=Submit]",
    success_selector="",  # unknown until a real submission
    my_listings_url=MAIN, my_listings_link="a[href*='/ข้อมูลอสังหาริมทรัพย์/']",
    listing_link_selector="a[href*='/1/1/']",
    id_pattern=r"/(\d+)$",
)
