"""Build Office EOT assets from the locked local Fontsource packages (fontTools + Brotli)."""
from io import BytesIO
from pathlib import Path
import shutil
import struct
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "packages/design-tokens/node_modules/@fontsource"
TARGET = ROOT / "packages/exporter/fonts"


def build_face(package, family, weight):
    files = SOURCE / package / "files"
    parts = [str(files / f"{package}-{subset}-{weight}-normal.woff2")
             for subset in ("latin", "vietnamese", "latin-ext")]
    font = Merger().merge(parts)
    font.flavor = None
    font.recalcTimestamp = False
    with TTFont(parts[0]) as source:
        font["head"].created = source["head"].created
        font["head"].modified = source["head"].modified
    style = "Bold" if weight == 700 else "Regular"
    postscript = family.replace(" ", "") + "-" + style
    names = {1: family, 2: style, 3: postscript, 4: family + " " + style, 6: postscript,
             16: family, 17: style}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    # Keep the full license with the derived font when the deck travels on its own.
    font["name"].setName((SOURCE / package / "LICENSE").read_text(encoding="utf-8"), 13, 3, 1, 0x409)
    buf = BytesIO()
    font.save(buf)
    data = buf.getvalue()
    font = TTFont(BytesIO(data))
    os2 = font["OS/2"]
    if os2.fsType != 0:
        raise ValueError(f"Unexpected embedding rights for {package}")
    # EOT 0x00020001, uncompressed sfnt with no URL restriction.
    header = bytearray(82)
    struct.pack_into("<III", header, 4, len(data), 0x20001, 0)
    header[16:26] = font.getTableData("OS/2")[32:42]
    header[26] = 1
    struct.pack_into("<IHH", header, 28, os2.usWeightClass, os2.fsType, 0x504C)
    ranges = [getattr(os2, f"ulUnicodeRange{i}") for i in range(1, 5)]
    struct.pack_into("<7I", header, 36, *ranges, os2.ulCodePageRange1,
                     os2.ulCodePageRange2, font["head"].checkSumAdjustment)
    for name_id in (1, 2, 5, 4):
        value = font["name"].getDebugName(name_id).encode("utf-16-le")
        header.extend(struct.pack("<H", len(value)) + value + bytes(2))
    header.extend(bytes(2))
    struct.pack_into("<I", header, 0, len(header) + len(data))
    return header + data


if __name__ == "__main__":
    TARGET.mkdir(exist_ok=True)
    for package, role in (("inter", "Sans"), ("lora", "Serif"), ("jetbrains-mono", "Mono")):
        shutil.copyfile(SOURCE / package / "LICENSE", TARGET / f"{role}-LICENSE.txt")
        for weight in (400, 600, 700):
            family = f"SlideForge {role}" + (" Semibold" if weight == 600 else "")
            (TARGET / f"{role}-{weight}.fntdata").write_bytes(build_face(package, family, weight))
