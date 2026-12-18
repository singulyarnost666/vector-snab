"""Generate one storefront asset per distinct original, preserving animated GIFs."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
import shutil
from PIL import Image, ImageOps

SOURCE = Path(__file__).resolve().parents[1] / 'product-parser/outputs/general-table'
CACHE = SOURCE / 'storefront-1000-v1'


def convert(path):
    digest = sha256(path.read_bytes()).hexdigest()
    ext = '.gif' if path.suffix.lower() == '.gif' else '.webp'
    target = CACHE / (digest + ext)
    if not target.exists():
        temp = CACHE / (path.parent.name + '-' + path.name + ext)
        if ext == '.gif':
            shutil.copyfile(path, temp)
        else:
            with Image.open(path) as image:
                image.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
                image = ImageOps.exif_transpose(image)
                if image.mode == 'CMYK':
                    image = image.convert('RGB')
                image.save(temp, 'WEBP', quality=82, method=2)
        temp.replace(target)
    return target


def prepare(paths):
    CACHE.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        return dict(zip(paths, pool.map(convert, paths)))


if __name__ == '__main__':
    files = sorted(p for p in (SOURCE / 'originals').glob('*/*') if p.is_file() and not p.name.startswith('.'))
    print(len(set(prepare(files).values())), 'unique images')
