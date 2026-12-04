"""Build the light copies of the crime and category images and of the team photos.

Run from the project root after adding or replacing an image (needs Pillow):
    python scripts/optimizar_imagenes.py

The originals are kept as the source; the page only downloads the copies.
"""

from __future__ import annotations

import unicodedata
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "assets" / "images"
CATEGORIES = IMAGES / "categoria y delitos"
CRIMES = CATEGORIES / "delitos"
OUTPUT = IMAGES / "web"
THUMBNAIL = 180  # 60 px on screen, sharp up to 3x displays
TEAM = IMAGES / "fotos del grupo"
TEAM_SIZE = 360  # cards are up to 190 px wide: sharp on 2x displays
# height of the face centre in each photo (share of the height); the square crop keeps head and shoulders
FACE_HEIGHT = {
    "Carlos Suarez": 0.35, "Daniel Ramirez": 0.40, "Luis Fontalvo": 0.33, "Neider Peñaranda": 0.31, "Cesar Pedroza": 0.27, "David Leal": 0.33, "Eduardo Pasion": 0.38,
    "Instructor Miguel Olivares": 0.49, "Jorge Barragan": 0.35, "Juan Cabarcas": 0.31,
    "Luis Buzon": 0.30, "Sebastian Bornacelli": 0.36,
}


def save(image: Image.Image, target: Path, quality: int) -> int:
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, "WEBP", quality=quality, method=6)
    return target.stat().st_size


def resized(path: Path, max_width: int) -> Image.Image:
    with Image.open(path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
    if image.width > max_width:
        height = round(image.height * max_width / image.width)
        image = image.resize((max_width, height), Image.LANCZOS)
    return image


def main() -> None:
    before = after = 0
    for path in sorted(CATEGORIES.glob("*.jpg")):
        before += path.stat().st_size
        after += save(resized(path, 1280), OUTPUT / "categorias" / f"{path.stem}.webp", 76)
    for path in sorted(CRIMES.glob("*.jpg")):
        before += path.stat().st_size
        image = resized(path, 1100)
        after += save(image, OUTPUT / "delitos" / f"{path.stem}.webp", 74)
        thumbnail = ImageOps.fit(image, (THUMBNAIL, THUMBNAIL), Image.LANCZOS)
        after += save(thumbnail, OUTPUT / "miniaturas" / f"{path.stem}.webp", 72)
    for path in sorted(TEAM.glob("*.jp*g")):
        before += path.stat().st_size
        after += save(team_photo(path), OUTPUT / "equipo" / f"{file_name(path.stem)}.webp", 80)
    print(f"Originales: {before / 1e6:.1f} MB · copias web: {after / 1e6:.1f} MB")


def file_name(name: str) -> str:
    """«Instructor Miguel Olivares» -> «miguel-olivares»: the same rule the page uses."""
    name = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower().replace("instructor ", "")
    return "-".join(name.split())


def team_photo(path: Path) -> Image.Image:
    with Image.open(path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
    side = round(min(image.width, image.height) * 0.8)
    centre = FACE_HEIGHT.get(path.stem, 0.35) * image.height
    # the face sits in the middle of the square, with room above the head
    top = min(max(0, round(centre - side * 0.5)), image.height - side)
    left = (image.width - side) // 2
    return image.crop((left, top, left + side, top + side)).resize((TEAM_SIZE, TEAM_SIZE), Image.LANCZOS)


if __name__ == "__main__":
    main()
