"""sinkaonline.com -- a real listing was published and checked on 2026-12-28.

It names photos by the second, so there is a pause between them. Its page shows four of the six.
Deleting a listing there needs a CAPTCHA, so a person does that.

Every listing has a password of its own; it gets the password of the connected account.
"My listings" cuts titles short, so a new listing is looked up by the number the form gives it.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

UPLOAD = "form[action='uploadnew.php?count={n}']"
# House or commercial building, land, other.
TYPES = {"house": "61", "townhouse": "61", "commercial": "61", "office": "61", "land": "62",
         "condominium": "63", "apartment": "63", "warehouse": "63"}

RECIPE = SiteRecipe(
    key="sinkaonline.com", name="Sinka Online",
    required=("description", "price", "contactName", "contactPhone", "contactEmail"),
    login_url="https://sinkaonline.com/customer_userlogin.php",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='customer_logout.php']",
    new_listing_url="https://sinkaonline.com/items_postadd1.php?Parentid=1&lang=th",
    fields=(
        F("#poll a[onclick='getVote(12)']", "", "click", fixed="property"),
        F("#poll a[onclick='getVote({value})']", "propertyType", "click", TYPES),
        F("#poll img[src*='10.png']", "", "wait", fixed="chosen"),
        F("#x_Post_Topic", "title"),
        F("#x_Post_Topic_Eng", "title"),  # refused when empty; the site's translation is broken
        F("#detail_thai", "description", "nicedit"),
        F("[name=x_Password]", "accountPassword"),
        F("[name=x_ContactName]", "contactName", max_length=30),
        F("[name=x_ContactMoblie]", "contactPhone", max_length=30),
        F("[name=x_Email]", "contactEmail", max_length=30),
        F("[name=x_Post_Cost]", "price"),
        F("[name=x_sub_Province]", "district", max_length=50),
        F("[name=x_state]", "province", "pick"), F("[name=x_zipcode]", "postalCode"),
    ),
    image_each_input=f"{UPLOAD} [name=myfile]", image_each_button=f"{UPLOAD} [name=submitBtn]",
    image_each_done="[name=x_Pic{n}]:not([value=''])", max_images=6,
    image_each_pause_ms=2500,
    submit_selector="a[href*='dataCheck()']",
    success_selector="",  # unknown until a real submission
    listing_id_selector="[name=nowid]",
    public_url="https://sinkaonline.com/items_postview.php?key={id}",
    my_listings_url="https://sinkaonline.com/customer_postlist.php?lh=th",
    listing_link_selector="a[href*='items_postview.php?key=']",
)
