import io

from PIL import Image

from app.services.images import inspect_image


def test_multi_picture_jpeg_from_cameras_is_accepted():
    out = io.BytesIO()
    first = Image.new("RGB", (64, 48), "red")
    first.save(out, "MPO", save_all=True, append_images=[Image.new("RGB", (32, 24))])
    assert inspect_image(out.getvalue(), "image/jpeg") == (64, 48)
    assert inspect_image(out.getvalue(), "image/png") is None
