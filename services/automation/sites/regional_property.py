"""The same system on two regional websites -- TRIAL: no real submission is confirmed.

Step 1 is the listing, step 2 a map (skipped) and step 3 the photos.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"condominium": "คอนโด", "house": "บ้าน", "land": "ที่ดิน",
         "townhouse": "ทาวน์เฮ้าส์ (ตึกแถว)", "commercial": "ทาวน์เฮ้าส์ (ตึกแถว)",
         "apartment": "อพาร์ทเมนท์", "office": "กิจการ,ออฟฟิต", "warehouse": "อสังหาฯ อื่นๆ"}


def recipe(key: str, host: str, *provinces: str) -> SiteRecipe:
    base = f"http://{host}"
    return SiteRecipe(
        key=key, name=f"{key} (ทดลอง)", trial=True, match_title=True,
        required=("description", "address", "subdistrict"),
        login_url=f"{base}/",
        username_selector="", password_selector="", login_submit_selector="",
        logged_in_selector="a[href*='logout_member']",
        new_listing_url=f"{base}/add_property.php",
        fields=(
            F("#name", "title"),
            F("#form1 input[name=cate][value='{value}']", "listingType", "check",
              {"sale": "1", "rent": "2"}),
            F("#group", "propertyType", "pick", TYPES),
            F("#number", "address"),
            F("#Province", "province", "pick", {name: name for name in provinces}),
            F("#District", "district", "pick"), F("#Subdistrict", "subdistrict", "pick"),
            F("#price", "price"), F("#area", "landArea"),
            F("#room", "bedrooms"), F("#toilet", "bathrooms"),
            F("#detail", "description"),
        ),
        submit_selector="#submits",
        success_selector="",  # unknown until a real submission
        my_listings_url=f"{base}/maneg_property.php",
        listing_link_selector="a[href*='/property-']",
        photos_url=f"{base}/edit_img.php?id={{id}}",
        photos_input_selector="#photoimg",
        id_pattern=r"/property-(\d+)-",
    )


RECIPES = (
    recipe("บ้านพัทยา.com", "xn--o3cdcrv2gef4r.com", "ชลบุรี", "ระยอง"),
    recipe("ขายบ้านเชียงใหม่.com", "xn--22cki3de9bcd6fzcc2b7jxbzef.com", "น่าน", "พะเยา", "ลำปาง",
           "ลำพูน", "อุตรดิตถ์", "เชียงราย", "เชียงใหม่", "แพร่", "แม่ฮ่องสอน"),
)
