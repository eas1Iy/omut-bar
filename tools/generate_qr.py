#!/usr/bin/env python3
"""
Генератор статического векторного QR-кода (SVG + PNG) для наклейки в бар ОМУТ.
Установка зависимостей: pip install qrcode[pil]
Запуск: python generate_qr.py https://USERNAME.github.io/omut-bar/
"""
import sys
import qrcode
import qrcode.image.svg


def main():
    if len(sys.argv) < 2:
        print("Использование: python generate_qr.py <URL_сайта>")
        sys.exit(1)

    url = sys.argv[1].strip()

    # 1. Векторный SVG для типографии (идеально резкий в любом размере)
    factory = qrcode.image.svg.SvgPathImage
    qr_svg = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=12,
        border=2,
    )
    qr_svg.add_data(url)
    qr_svg.make(fit=True)
    img_svg = qr_svg.make_image(image_factory=factory)
    img_svg.save("omut-qr-print.svg")

    # 2. Высококачественный PNG (черно-белый для максимальной считываемости в темноте бара)
    qr_png = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=24,
        border=2,
    )
    qr_png.add_data(url)
    qr_png.make(fit=True)
    img_png = qr_png.make_image(fill_color="#08070d", back_color="#ffffff")
    img_png.save("omut-qr-print.png")

    print(f"Готово! Созданы omut-qr-print.svg и omut-qr-print.png для: {url}")


if __name__ == "__main__":
    main()
