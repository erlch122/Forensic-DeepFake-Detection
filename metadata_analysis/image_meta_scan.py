#!/usr/bin/env python3
"""
image_meta_scan.py — Image-only metadata analyzer (ExifTool + magic-bytes; tuned scoring)

Heuristic highlights added:
- xmp-no-datetime (big): XMP present but missing capture time fields
- no-datetime-with-make (medium): camera Make exists but capture times missing
- software/creator non-ascii (small): odd encodings in Software/CreatorTool
"""

import argparse, csv, datetime as dt, hashlib, json, os, pathlib, shutil, subprocess, sys
from typing import Dict, Any, List, Tuple

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".heic", ".heif", ".webp", ".bmp", ".gif"}

EDIT_TOOL_HINTS = [
    "adobe","photoshop","lightroom","camera raw","premiere","after effects","gimp",
    "canva","picsart","snapseed","meitu","facetune","topaz","remini","luminar",
    "midjourney","stable diffusion","stablediffusion","comfyui","novelai","dall·e","dalle",
    "affinity","affinity photo","affinityphoto","serif"
]

# Weighted scores
SCORES = {
    "edit-trace": 35,
    "time-mismatch": 25,
    "modify-before-capture": 20,
    "extension-mismatch": 20,
    "gps-incomplete": 8,
    "gps-out-of-range": 15,
    "gps-zero-zero": 10,
    "no-camera-make-model": 6,          # low
    "zero-dimension": 40,
    "no-datetime": 10,                  # base
    "no-datetime-with-make": 15,        # base + context
    "xmp-no-datetime": 35,              # strong: XMP present but no capture times
    "software-nonascii": 8,             # small hints
    "creator-nonascii": 8,
}

EXIFTOOL = None  # set in init_exiftool()

# ------------------ utils ------------------
def die(msg: str) -> None:
    print(msg, file=sys.stderr); sys.exit(1)

def run(cmd: List[str]) -> str:
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, check=True)
        return out.stdout
    except FileNotFoundError:
        die(f"Missing dependency: {cmd[0]}. Install it or put it in ./tools")
    except subprocess.CalledProcessError as e:
        die(f"Command failed: {' '.join(cmd)}\n{e.stderr}")

def sha256(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1<<20), b""): h.update(chunk)
    return h.hexdigest()

def parse_dt(s: str):
    if not s: return None
    for fmt in ("%Y:%m:%d %H:%M:%S","%Y-%m-%d %H:%M:%S","%Y-%m-%dT%H:%M:%S%z","%Y-%m-%dT%H:%M:%S"):
        try:
            d = dt.datetime.strptime(s, fmt); return d.replace(tzinfo=None)
        except Exception: pass
    return None

def to_float(val):
    try: return float(val)
    except Exception: return None

def within(val, lo, hi) -> bool:
    try:
        v = float(val); return lo <= v <= hi
    except Exception:
        return False

def is_printable_ascii(s: str) -> bool:
    # allow whitespace; flag if >5% chars are outside 0x20..0x7E and not whitespace
    if not isinstance(s, str): return True
    bad = sum(1 for ch in s if not (ch.isspace() or 32 <= ord(ch) <= 126))
    return bad <= max(1, int(0.05 * len(s)))

def _has_xmp_markers(exif: Dict[str, Any]) -> bool:
    """
    Return True if XMP is present. Handles exiftool -s short names.
    Catches common keys: XMPToolkit/Toolkit, CreatorTool, History, and any key starting with 'XMP'.
    """
    if not exif:
        return False
    keys = {str(k).lower() for k in exif.keys()}
    if "xmptoolkit" in keys or "toolkit" in keys:   # exiftool may expose 'Toolkit' as the short name
        return True
    if "creatortool" in keys or "history" in keys:  # common XMP-surfaced tags
        return True
    if any(k.startswith("xmp") for k in keys):      # any flattened XMP namespace key
        return True
    return False



# ------------------ exiftool ------------------
def init_exiftool() -> str:
    global EXIFTOOL
    local = pathlib.Path(__file__).with_name("tools") / ("exiftool.exe" if os.name == "nt" else "exiftool")
    if local.exists(): EXIFTOOL = str(local)
    else:
        exe = shutil.which("exiftool")
        EXIFTOOL = exe if exe else None
    return run([EXIFTOOL, "-ver"]).strip() if EXIFTOOL else "not-installed"

def read_exif(path: pathlib.Path) -> Dict[str, Any]:
    if not EXIFTOOL: return {}
    # -n => numeric output (GPS, dimensions, etc.)
    out = run([EXIFTOOL, "-n", "-j", "-a", "-s", str(path)])
    data = json.loads(out)
    return data[0] if data else {}

# ------------------ type detection ------------------
def magic_type(path: pathlib.Path) -> str:
    with open(path, "rb") as f:
        header = f.read(32)
    if len(header)>=3 and header[0:3]==b"\xFF\xD8\xFF": return "jpeg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"): return "png"
    if header.startswith(b"GIF87a") or header.startswith(b"GIF89a"): return "gif"
    if len(header)>=12 and header[0:4]==b"RIFF" and header[8:12]==b"WEBP": return "webp"
    if header.startswith(b"BM"): return "bmp"
    if header.startswith(b"II*\x00") or header.startswith(b"MM\x00*"): return "tiff"
    if len(header)>=12 and header[4:8]==b"ftyp" and header[8:12] in (b"heic",b"heif",b"heix",b"hevc",b"mif1",b"msf1"): return "heic"
    return "unknown"

def actual_type(exif: Dict[str, Any], path: pathlib.Path) -> str:
    ft = (exif.get("FileType") or "").strip().lower()
    if ft: return ft
    mime = (exif.get("MIMEType") or "").strip().lower()
    if mime.startswith("image/"): return mime.split("/",1)[1]
    return magic_type(path)

def extension_matches(ext: str, actual: str) -> bool:
    ext = ext.lower().lstrip("."); a = actual.lower()
    if ext == a: return True
    aliases = {("jpg","jpeg"), ("tif","tiff"), ("heic","heif")}
    return (ext, a) in aliases or (a, ext) in aliases

# ------------------ checks ------------------
def check_rules(path: pathlib.Path, exif: Dict[str, Any], a_type: str) -> List[Dict[str, Any]]:
    issues: List[Dict[str, Any]] = []
    ext = path.suffix.lower().lstrip(".")

    # 0) extension vs actual
    if a_type != "unknown" and not extension_matches(ext, a_type):
        issues.append({"type":"extension-mismatch","why":f"Extension '.{ext}' vs actual '{a_type}'."})

    # 1) edit traces (keyword search)
    text_fields = []
    for k in (
        "Software","CreatorTool","XMPToolkit","History","HistorySoftwareAgent",
        "WriterName","ReaderName","ImageDescription","ProfileDescription"
    ):
        v = exif.get(k)
        if isinstance(v,str) and v.strip(): text_fields.append((k,v))
    found_tools = []
    for k,v in text_fields:
        low = v.lower()
        if any(h in low for h in EDIT_TOOL_HINTS):
            found_tools.append((k,v))
    if found_tools:
        issues.append({"type":"edit-trace","field_values":found_tools,"why":"Editor/AI tool mentioned in metadata."})

    # 1b) encoding anomalies in Software/CreatorTool
    sw, ct = exif.get("Software"), exif.get("CreatorTool")
    if isinstance(sw,str) and not is_printable_ascii(sw):
        issues.append({"type":"software-nonascii","why":"Software contains non-ASCII characters/encoding anomalies."})
    if isinstance(ct,str) and not is_printable_ascii(ct):
        issues.append({"type":"creator-nonascii","why":"CreatorTool contains non-ASCII characters/encoding anomalies."})

    # 2) time consistency
    dto, cdt, mdt = exif.get("DateTimeOriginal"), exif.get("CreateDate"), exif.get("ModifyDate")
    Dto, Cdt, Mdt = parse_dt(dto), parse_dt(cdt), parse_dt(mdt)

    if not (dto or cdt):
        issues.append({"type":"no-datetime","why":"No capture time (DateTimeOriginal/CreateDate)."})
        if exif.get("Make") or exif.get("Model"):
            issues.append({"type":"no-datetime-with-make","why":"Camera Make/Model exist but capture time missing."})
        if _has_xmp_markers(exif):
            issues.append({"type":"xmp-no-datetime","why":"XMP present but capture time missing (often indicates editing/re-save)."})



    if Dto and Cdt and abs((Dto - Cdt).total_seconds()) > 120:
        issues.append({"type":"time-mismatch","fields":{"DateTimeOriginal":dto,"CreateDate":cdt},
                       "why":">2 minute difference between capture times."})
    if Dto and Mdt and (Mdt + dt.timedelta(minutes=2) < Dto):
        issues.append({"type":"modify-before-capture","fields":{"DateTimeOriginal":dto,"ModifyDate":mdt},
                       "why":"ModifyDate earlier than capture time."})

    # 3) GPS plausibility
    lat, lon = exif.get("GPSLatitude"), exif.get("GPSLongitude")
    if (lat is not None) ^ (lon is not None):
        issues.append({"type":"gps-incomplete","fields":{"GPSLatitude":lat,"GPSLongitude":lon},
                       "why":"GPS present but one coordinate missing."})
    if lat is not None and lon is not None:
        latf, lonf = to_float(lat), to_float(lon)
        if latf is None or lonf is None:
            issues.append({"type":"gps-out-of-range","why":"GPS values not numeric."})
        elif abs(latf) < 1e-6 and abs(lonf) < 1e-6:
            issues.append({"type":"gps-zero-zero","why":"GPS (0,0) placeholder found."})
        elif not within(latf,-90,90) or not within(lonf,-180,180):
            issues.append({"type":"gps-out-of-range","why":"GPS values out of range."})



    # 4) camera identity (low weight)
    if not exif.get("Make") and not exif.get("Model"):
        issues.append({"type":"no-camera-make-model","why":"Camera Make/Model missing (often stripped by platforms)."})

    # 5) dimensions sanity
    w, h = exif.get("ImageWidth"), exif.get("ImageHeight")
    if (w is not None and to_float(w)==0) or (h is not None and to_float(h)==0):
        issues.append({"type":"zero-dimension","fields":{"ImageWidth":w,"ImageHeight":h},
                       "why":"Zero width/height indicates malformed header."})

    return issues

def score(issues: List[Dict[str, Any]]) -> int:
    total = 0
    for i in issues:
        total += SCORES.get(i.get("type",""), 10)
    return min(100, total)

# ------------------ reporting ------------------
def write_json(path_out: pathlib.Path, data: Dict[str, Any]) -> None:
    with open(path_out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def write_markdown(path_out: pathlib.Path, result: Dict[str, Any]) -> None:
    lines: List[str] = []
    base = pathlib.Path(result["file"]).name
    lines.append(f"# Image Metadata Report — {base}\n")
    lines.append(f"**SHA-256:** `{result['sha256']}`  ")
    lines.append(f"**ExifTool:** {result['exiftool_version']}  ")
    lines.append(f"**Actual type:** {result['actual_type']}  ")
    lines.append(f"**Extension:** .{result['extension']}  ")
    lines.append(f"**Size (bytes):** {result['size_bytes']}  ")
    lines.append(f"**Suspicion score (0–100):** {result['suspicion_score']}\n")

    ex = result.get("exif_sample") or {}
    if ex:
        lines.append("## EXIF / Tag Highlights\n")
        for k in ["FileType","MIMEType","Make","Model","Software","CreatorTool","XMPToolkit",
                  "DateTimeOriginal","CreateDate","ModifyDate","GPSLatitude","GPSLongitude",
                  "ImageWidth","ImageHeight"]:
            if k in ex and ex[k] is not None:
                lines.append(f"- **{k}:** {ex[k]}")
        lines.append("")

    lines.append("## Issues & Explanations\n")
    if not result["issues"]:
        lines.append("- No issues found.")
    else:
        for i in result["issues"]:
            lines.append(f"- **{i.get('type','issue')}** — {i.get('why','')}")
    lines.append("\n*Note:* Scores are heuristic and reflect metadata consistency, not visual tampering proof.")
    lines.append("\n---\n_Generated by image_meta_scan.py_")

    with open(path_out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

# ------------------ analysis & main ------------------
def analyse_image(file_path: pathlib.Path, exiftool_ver: str) -> Dict[str, Any]:
    p = file_path.resolve()
    st = p.stat()
    sha = sha256(p)

    exif = read_exif(p)
    a_type = actual_type(exif, p)
    issues = check_rules(p, exif, a_type)
    suspicion = score(issues)

    exif_sample_keys = [
         "FileType","MIMEType","Make","Model","Software","CreatorTool","XMPToolkit",
        "HistorySoftwareAgent","WriterName","ReaderName",
        "DateTimeOriginal","CreateDate","ModifyDate","GPSLatitude","GPSLongitude",
        "ImageWidth","ImageHeight","ColorSpace",
    ]
    exif_sample = {k: exif.get(k) for k in exif_sample_keys if exif.get(k) is not None}

    return {
        "file": str(p),
        "size_bytes": st.st_size,
        "sha256": sha,
        "extension": p.suffix.lower().lstrip("."),
        "actual_type": a_type,
        "exiftool_version": exiftool_ver,
        "issues": issues,
        "suspicion_score": suspicion,
        "exif_sample": exif_sample,
        "all_exif": exif,
    }

def iter_images(root: pathlib.Path, recursive: bool) -> List[pathlib.Path]:
    if root.is_file() and root.suffix.lower() in IMAGE_EXTS: return [root]
    results: List[pathlib.Path] = []
    if root.is_dir():
        it = root.rglob("*") if recursive else root.glob("*")
        for p in it:
            if p.is_file() and p.suffix.lower() in IMAGE_EXTS: results.append(p)
    return results

def main():
    ap = argparse.ArgumentParser(description="Image-only metadata analyzer (tuned scoring).")
    ap.add_argument("path", help="Path to an image file or a folder containing images.")
    ap.add_argument("--out", default="outputs", help="Output directory (default: outputs)")
    ap.add_argument("--recursive", action="store_true", help="Recurse into subfolders.")
    ap.add_argument("--csv", action="store_true", help="Also write a summary CSV when scanning a folder.")
    args = ap.parse_args()

    target = pathlib.Path(args.path)
    out_dir = pathlib.Path(args.out); out_dir.mkdir(parents=True, exist_ok=True)

    exif_ver = init_exiftool()
    files = iter_images(target, recursive=args.recursive)
    if not files:
        die("No matching image files found. Supported extensions: " + ", ".join(sorted(IMAGE_EXTS)))

    summary_rows: List[Tuple] = []
    for f in files:
        try:
            result = analyse_image(f, exif_ver)
        except Exception as e:
            print(f"[ERROR] {f}: {e}", file=sys.stderr)
            continue
        base = f.stem
        write_json(out_dir / f"{base}.metadata.json", result)
        write_markdown(out_dir / f"{base}.report.md", result)
        issues_short = ";".join(sorted({i.get("type","issue") for i in result["issues"]})) if result["issues"] else ""
        summary_rows.append((str(f), result["sha256"], result["size_bytes"],
                             result["extension"], result["actual_type"],
                             result["suspicion_score"], issues_short))
        print(f"[OK] {f} -> {base}.metadata.json, {base}.report.md")

    if args.csv and len(summary_rows) > 1:
        csv_path = out_dir / "summary.csv"
        with open(csv_path, "w", newline="", encoding="utf-8") as cf:
            w = csv.writer(cf)
            w.writerow(["file","sha256","size_bytes","extension","actual_type","suspicion_score","issues"])
            w.writerows(summary_rows)
        print(f"Summary CSV: {csv_path}")

if __name__ == "__main__":
    main()
