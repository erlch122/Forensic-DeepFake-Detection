import os, sys, pathlib, subprocess, json, pytest

BASE_SAMPLE_REL = pathlib.Path("samples") / "base.jpg"

def _project_root():
    return pathlib.Path(__file__).resolve().parents[2]

def _exiftool_path():
    tools = _project_root() / "tools"
    exe = "exiftool.exe" if os.name == "nt" else "exiftool"
    local = tools / exe
    if local.exists():
        return str(local)
    return "exiftool"

def _ensure_base_or_skip():
    base = _project_root() / BASE_SAMPLE_REL
    if not base.exists():
        pytest.skip(f"Base sample not found at {BASE_SAMPLE_REL}. Add a JPEG there to run real-fixture tests.")
    return base

def _run(cmd):
    cp = subprocess.run(cmd, capture_output=True, text=True)
    if cp.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{cp.stderr}")
    return cp.stdout

def _analyze(img_path, tmp_path):
    out_dir = tmp_path / "out"; out_dir.mkdir()
    cp = subprocess.run([sys.executable, str(_project_root() / "image_meta_scan.py"),
                         str(img_path), "--out", str(out_dir)],
                        capture_output=True, text=True)
    assert cp.returncode == 0, cp.stderr
    data = json.loads((out_dir / (img_path.stem + ".metadata.json")).read_text(encoding="utf-8"))
    return data

@pytest.mark.integration
def test_edit_trace(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "edit_trace.jpg"; work.write_bytes(base.read_bytes())
    _run([exiftool, "-overwrite_original", "-Software=Adobe Photoshop 2023", str(work)])
    data = _analyze(work, tmp_path)
    assert "edit-trace" in {i["type"] for i in data["issues"]}

@pytest.mark.integration
def test_xmp_no_datetime(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "xmp.jpg"; work.write_bytes(base.read_bytes())
    _run([exiftool, "-overwrite_original",
          "-DateTimeOriginal=", "-CreateDate=", "-ModifyDate=",
          "-XMP:CreatorTool=someXMP", str(work)])
    data = _analyze(work, tmp_path)
    types = {i["type"] for i in data["issues"]}
    assert "no-datetime" in types and "xmp-no-datetime" in types

@pytest.mark.integration
def test_gps_zero_zero(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "gps.jpg"; work.write_bytes(base.read_bytes())
    _run([exiftool, "-overwrite_original", "-GPSLatitude=0", "-GPSLongitude=0", str(work)])
    data = _analyze(work, tmp_path)
    assert "gps-zero-zero" in {i["type"] for i in data["issues"]}

@pytest.mark.integration
def test_extension_mismatch(tmp_path):
    base = _ensure_base_or_skip()
    work = tmp_path / "fake.png"; work.write_bytes(base.read_bytes())
    data = _analyze(work, tmp_path)
    assert "extension-mismatch" in {i["type"] for i in data["issues"]}

@pytest.mark.integration
def test_time_mismatch(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "time_mismatch.jpg"; work.write_bytes(base.read_bytes())
    # CreateDate one hour later than DateTimeOriginal
    _run([exiftool, "-overwrite_original", "-DateTimeOriginal=2023:01:01 10:00:00",
          "-CreateDate=2023:01:01 11:30:00", str(work)])
    data = _analyze(work, tmp_path)
    assert "time-mismatch" in {i["type"] for i in data["issues"]}

@pytest.mark.integration
def test_modify_before_capture(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "modbefore.jpg"; work.write_bytes(base.read_bytes())
    _run([exiftool, "-overwrite_original", "-DateTimeOriginal=2023:01:01 10:00:00",
          "-ModifyDate=2022:12:31 23:59:00", str(work)])
    data = _analyze(work, tmp_path)
    assert "modify-before-capture" in {i["type"] for i in data["issues"]}

@pytest.mark.integration
def test_no_datetime_with_make(tmp_path):
    base = _ensure_base_or_skip(); exiftool = _exiftool_path()
    work = tmp_path / "nodt_make.jpg"; work.write_bytes(base.read_bytes())
    _run([exiftool, "-overwrite_original",
          "-DateTimeOriginal=", "-CreateDate=", "-ModifyDate=",
          "-Make=Canon", "-Model=EOS", str(work)])
    data = _analyze(work, tmp_path)
    types = {i["type"] for i in data["issues"]}
    assert "no-datetime-with-make" in types
