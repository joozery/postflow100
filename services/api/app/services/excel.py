import io
from datetime import datetime
from zipfile import BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import ValidationError

from app.errors import ApiError
from app.schemas.inputs import PropertyFields
from app.services.report import BANGKOK

COLUMNS = [
    "code", "title", "description", "propertyType", "listingType", "salePrice", "rentalPrice",
    "province", "district", "subdistrict", "postalCode", "address", "latitude", "longitude",
    "projectName", "building",
    "bedrooms", "bathrooms", "parkingSpaces", "landArea", "usableArea", "floorNumber",
    "facilities", "status",
]
TEXT = {"code", "title", "description", "province", "district", "subdistrict", "postalCode",
        "address", "projectName", "building"}
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MAX_ROWS = 500
MAX_BYTES = 5 * 1024 * 1024


def _safe(value):
    """Stop spreadsheet programs from evaluating user text as a formula."""
    if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + value
    return value


def build_workbook(rows: list[dict]) -> bytes:
    book = Workbook()
    sheet = book.active
    assert sheet is not None
    sheet.title = "properties"
    sheet.append(COLUMNS)
    for row in rows:
        values = [row.get(c) for c in COLUMNS]
        sheet.append([_safe(", ".join(v) if isinstance(v, list) else v) for v in values])
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


LISTING_COLUMNS = {  # width, and the heading in both languages
    "th": [(14, "รหัสทรัพย์"), (48, "ชื่อประกาศ"), (12, "ประเภท"), (14, "ราคา (บาท)"), (18, "เขต/อำเภอ"),
           (18, "จังหวัด"), (26, "เว็บไซต์"), (24, "บัญชี"), (60, "ลิงก์ประกาศ"), (18, "ลงประกาศเมื่อ"),
           (18, "ดันล่าสุด")],
    "en": [(14, "Code"), (48, "Title"), (12, "Type"), (14, "Price (THB)"), (18, "District"),
           (18, "Province"), (26, "Website"), (24, "Account"), (60, "Listing link"),
           (18, "Published"), (18, "Last renewed")],
}
LISTING_TYPES = {
    "th": {"sale": "ขาย", "rent": "ให้เช่า", "sale_rent": "ขายและให้เช่า", "lease_transfer": "เซ้ง"},
    "en": {"sale": "Sale", "rent": "Rent", "sale_rent": "Sale and rent",
           "lease_transfer": "Lease transfer"},
}


def _local(moment: datetime | None) -> datetime | None:
    """Spreadsheets have no time zones: the time in Thailand."""
    return moment.astimezone(BANGKOK).replace(tzinfo=None) if moment else None


def build_listings(groups: list[dict], lang: str) -> bytes:
    """One row per live listing, in the order of the page."""
    book = Workbook()
    sheet = book.active
    assert sheet is not None
    sheet.title = "listings"
    sheet.append([name for _, name in LISTING_COLUMNS[lang]])
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for group in groups:
        kind = LISTING_TYPES[lang].get(group["listingType"] or "", group["listingType"])
        for row in group["listings"]:
            sheet.append([_safe(v) for v in (
                group["code"], group["title"], kind, group["price"], group["district"],
                group["province"], row["websiteName"], row["accountLabel"], row["url"],
                _local(row["publishedAt"]), _local(row.get("renewedAt")))])
            number = sheet.max_row
            sheet.cell(number, 4).number_format = "#,##0"
            link = sheet.cell(number, 9)
            if str(row["url"]).startswith(("https://", "http://")):
                link.hyperlink, link.style = row["url"], "Hyperlink"
            for column in (10, 11):
                sheet.cell(number, column).number_format = "dd/mm/yyyy hh:mm"
    for column, (width, _) in enumerate(LISTING_COLUMNS[lang], 1):
        sheet.column_dimensions[get_column_letter(column)].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


def parse_workbook(data: bytes) -> tuple[list[tuple[int, PropertyFields]], list[dict]]:
    try:
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except (BadZipFile, InvalidFileException, KeyError, OSError) as exc:
        raise ApiError(422, "INVALID_FILE", "Upload a valid .xlsx file") from exc
    rows = book.worksheets[0].iter_rows(values_only=True)
    header = [str(h or "").strip() for h in next(rows, ())]
    if "title" not in header:
        raise ApiError(422, "INVALID_HEADER", "The first row must contain the column names")
    valid, errors = [], []
    for number, values in enumerate(rows, start=2):
        if number > MAX_ROWS + 1:
            raise ApiError(422, "TOO_MANY_ROWS", f"Import at most {MAX_ROWS} rows at a time")
        row = {
            k: v for k, v in zip(header, values, strict=False)
            if k in COLUMNS and v not in (None, "")
        }
        if not row:
            continue
        for key in TEXT & row.keys():
            row[key] = str(row[key])
        if "facilities" in row:
            row["facilities"] = [p.strip() for p in str(row["facilities"]).split(",") if p.strip()]
        try:
            valid.append((number, PropertyFields.model_validate(row)))
        except ValidationError as exc:
            first = exc.errors()[0]
            errors.append({"row": number, "message": f"{first['loc'][0]}: {first['msg']}"})
    return valid, errors
