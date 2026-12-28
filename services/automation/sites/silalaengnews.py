"""silalaengnews.com -- TRIAL: filled, but no real submission is confirmed.

A person types the code shown beside the last box for every listing; it is never read by a program.
Six photos of at most 200 kB each.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "บ้านเดี่ยว", "townhouse": "ทาวน์เฮาส์", "commercial": "ตึกแถว",
         "condominium": "คอนโดมิเนียม", "apartment": "อื่นๆ", "land": "ที่ดิน",
         "office": "อื่นๆ", "warehouse": "อื่นๆ"}

RECIPE = SiteRecipe(
    key="silalaengnews.com", name="ศิลาแลงนิวส์ (ทดลอง)", trial=True, match_title=True,
    required=("title", "description", "province", "contactName", "contactPhone", "contactEmail"),
    login_url="http://silalaengnews.com/signup.php",
    username_selector="#loginForm [name=email]",
    password_selector="#loginForm [name=pass]",  # noqa: S106
    login_submit_selector="#loginForm [type=submit]",
    logged_in_selector="a[href*='logout.php']",
    new_listing_url="http://silalaengnews.com/member/classifieds-post.php",
    fields=(
        F("#cate_id", "", "select", fixed="23"),
        F("#sub_cate_id", "propertyType", "pick", TYPES),
        F("#class_type_id", "listingType", "select", {"sale": "2", "rent": "4"}),
        F("#post_title", "title"),
        F("#detail", "description", "summernote"),
        F("#post_s_detail", "description", max_length=200),
        F("[name=post_price_type][value='2']", "price", "check"),
        F("#post_price", "price"),
        F("#name", "contactName"), F("#add", "location"),
        F("#province", "province", "pick"),
        F("#tel", "contactPhone"), F("#email", "contactEmail"),
    ),
    image_inputs=("#fileshow", "#file1", "#file2", "#file3", "#file4", "#file5"),
    max_images=6, max_image_bytes=200_000,
    answer_image_selector="div[class*=col-]:has(+ div[class*=col-] #capcha)",
    answer_input_selector="#capcha",
    submit_selector="form:has(#capcha) input[type=submit] >> visible=true",
    success_selector="",  # unknown until a real submission
    my_listings_url="http://silalaengnews.com/member/list-classifieds.php",
    listing_link_selector="a[href*='/post-']", id_pattern=r"/post-(\d+)/",
)
