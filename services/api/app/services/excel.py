import io
from zipfile import BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import ValidationError

from app.errors import ApiError
from app.schemas.inputs import PropertyFields

COLUMNS = [
    "code", "title", "description", "propertyType", "listingType", "salePrice", "rentalPrice",
    "province", "district", "subdistrict", "postalCode", "address", "latitude", "longitude",
    "projectName", "building",
    "bedrooms", "bathrooms", "parkingSpaces", "landArea", "usableArea", "floorNumber",
    "facilities", "status",
]
TEXT = {"code", "title", "description", "province", "district", "subdistrict", "postalCode",
        "address", "projectName", "building"}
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
