"""Isolated format validation and text extraction. Input and result travel over pipes."""
import io
import json
import logging
import struct
import sys
import warnings

from PIL import Image
from pypdf import PdfReader

MAX_BYTES = 8 * 1024 * 1024
MAX_PAGES = 20
MAX_PAGE_TEXT = 6000
MAX_PIXELS = 12_000_000


def extract(data):
    if data.startswith(b"%PDF-"):
        if b"%%EOF" not in data[-1024:]:
            return {"error": "corrupt"}
        reader = PdfReader(io.BytesIO(data), strict=True)
        if reader.is_encrypted:
            return {"error": "encrypted"}
        count = len(reader.pages)
        if not 1 <= count <= MAX_PAGES:
            return {"error": "pages"}
        raw = []
        for page in reader.pages:
            try:
                raw.append((page.extract_text() or "").strip()[:MAX_PAGE_TEXT])
            except Exception:
                raw.append("")
        return {"mediaType": "application/pdf", "pages": count, "raw": raw}
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        if len(data) < 33 or data[12:16] != b"IHDR":
            return {"error": "corrupt"}
        width, height = struct.unpack(">II", data[16:24])
        if not 1 <= width * height <= MAX_PIXELS:
            return {"error": "pixels"}
        expected, mime = "PNG", "image/png"
    elif data.startswith(b"\xff\xd8\xff"):
        expected, mime = "JPEG", "image/jpeg"
    else:
        return {"error": "unsupported"}
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data), formats=[expected]) as image:
            if image.width * image.height > MAX_PIXELS or getattr(image, "is_animated", False):
                return {"error": "pixels"}
            image.verify()
        with Image.open(io.BytesIO(data), formats=[expected]) as image:
            image.load()
    return {"mediaType": mime, "pages": 1, "raw": []}


def main():
    if sys.platform.startswith("linux"):
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (384 * 1024**2, 384 * 1024**2))
        resource.setrlimit(resource.RLIMIT_CPU, (6, 7))
    logging.disable(logging.CRITICAL)
    try:
        result = extract(sys.stdin.buffer.read(MAX_BYTES + 1))
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        result = {"error": "pixels"}
    except Exception:
        result = {"error": "corrupt"}
    print(json.dumps(result))


if __name__ == "__main__":
    main()
