#!/usr/bin/env python3
"""Создаёт QR-код для печати. Запуск из корня проекта: python tools/generate_qr.py"""

import argparse
from pathlib import Path
from urllib.parse import urlsplit

DEFAULT_URL = "https://eas1iy.github.io/omut-bar/"
OUTPUT_DIR = Path(__file__).resolve().parent / "qr"


# MARK: Генерация печатной и растровой версий одного QR-кода
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default=DEFAULT_URL,
                        help=f"Полный адрес сайта, по умолчанию {DEFAULT_URL}")
    url = parser.parse_args().url.strip()
    try:
        parts = urlsplit(url)
        valid = parts.scheme in ("https", "http") and parts.hostname and not parts.username
        _ = parts.port
    except ValueError:
        valid = False
    if not valid or any(char.isspace() for char in url):
        parser.error(f"Укажите адрес сайта, например {DEFAULT_URL}")

    try:
        import qrcode
        import PIL
        from qrcode.image.svg import SvgPathFillImage
    except ImportError:
        parser.error('Установите зависимости командой python -m pip install "qrcode[pil]>=7.4"')

    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H,
                       box_size=24, border=4)
    qr.add_data(url)
    qr.make(fit=True)
    OUTPUT_DIR.mkdir(exist_ok=True)
    svg = OUTPUT_DIR / "omut-qr-print.svg"
    png = OUTPUT_DIR / "omut-qr-print.png"
    qr.make_image(image_factory=SvgPathFillImage).save(str(svg))
    qr.make_image(fill_color="black", back_color="white").save(png)
    print(f"Адрес сайта: {url}\nДля печати: {svg}\nКартинка: {png}")


if __name__ == "__main__":
    main()
