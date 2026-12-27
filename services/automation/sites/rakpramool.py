"""rakpramool.com -- DRAFT, not registered.

Every listing must tick "legal_consent_clause11_12", which the website calls a legally binding
digital signature. The account owner has to agree to that before this recipe is offered.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="rakpramool.com", name="รักประมูล (ทดลอง)", trial=True, match_title=True,
    required=("description",),
    login_url="https://rakpramool.com/index.php?page=login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='page=my_market_products']",
    new_listing_url="https://rakpramool.com/index.php?page=post_market",
    fields=(
        F(".pm-type-pill[data-mtype='{value}']", "listingType", "click",
          {"sale": "1", "rent": "3"}),
        F("#pm_name", "title"),
        F("#pm_category_id", "", "pick", fixed="21"),  # อสังหาริมทรัพย์: contacts allowed
        F("#main_price", "price"),
        F("textarea[name=description]", "description"),
        F("label[for=pmConsentClause1112]", "", "click", fixed="agree"),
    ),
    image_inputs=tuple(f"#file_{n}" for n in range(1, 10)), max_images=9,
    submit_selector="#btn-save-market",
    success_selector="",
    my_listings_url="https://rakpramool.com/index.php?page=my_market_products",
    listing_link_selector="a[href*='view_market_product']",
    id_pattern=r"[?&]id=(\d+)",
)
