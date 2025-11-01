# backend/trufor_service.py
"""
TruFor service wrapper (Windows-friendly)

This runs TruFor_train_test/test.py as a subprocess with an output folder
placed inside the TruFor repo (so TruFor writes outputs reliably),
then reads the produced .npz and returns a JSON-friendly dict.

Usage example:
  from trufor_service import analyze_image_forgery
  r = analyze_image_forgery("../trufor/test_docker/images/tampered1.png", device="cuda")
  print(r)
"""

import sys
import os
import json
import subprocess
from pathlib import Path
import tempfile
import shutil
import time

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

THIS_DIR = Path(__file__).resolve().parent
# parent project/trufor/TruFor_train_test
TRUFOR_TRAIN_TEST = (THIS_DIR.parent / "trufor" / "TruFor_train_test").resolve()
# convenience pointer to trufor/test_docker (where test outputs are often placed)
TRUFOR_TEST_DOCKER = (THIS_DIR.parent / "trufor" / "test_docker").resolve()

# Use the actual weight file inside weights/trufor_ph3
DEFAULT_WEIGHTS = TRUFOR_TRAIN_TEST / "weights" / "trufor_ph3" / "best.pth.tar"

if not DEFAULT_WEIGHTS.exists():
    raise FileNotFoundError(f"TruFor weights not found at {DEFAULT_WEIGHTS}. "
                            f"Please make sure trufor is outside backend as expected.")


def _run_test_py(python_executable, image_path, out_dir, device):
    """Run test.py inside TRUFOR_TRAIN_TEST with an explicit -out folder."""
    if python_executable is None:
        python_executable = sys.executable

    test_py = TRUFOR_TRAIN_TEST / "test.py"
    if not test_py.exists():
        raise FileNotFoundError(f"test.py not found at {test_py}")

    cmd = [
        str(python_executable),
        str(test_py),
        "-in", str(image_path),
        "-out", str(out_dir),
        "-exp", "trufor_ph3",
        "TEST.MODEL_FILE", str(DEFAULT_WEIGHTS),
    ]

    # allow forcing CPU mode
    if device == "cpu":
        # insert -g -1 before TEST.MODEL_FILE (order not strict but keep near end)
        cmd.insert(-2, "-g")
        cmd.insert(-2, "-1")

    proc = subprocess.run(cmd, cwd=str(TRUFOR_TRAIN_TEST), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return proc.returncode, proc.stdout, proc.stderr

def _find_npz_candidates(search_root: Path, image_stem: str):
    """Return list of npz paths containing image_stem under search_root."""
    candidates = list(search_root.rglob(f"*{image_stem}*.npz"))
    # also allow "<basename>.png.npz" patterns
    candidates += list(search_root.rglob(f"{image_stem}.*.npz"))
    # de-duplicate
    unique = list(dict.fromkeys(candidates))
    return unique

def _save_heatmap(arr, out_path):
    arr = np.array(arr, dtype=float)
    arr = np.nan_to_num(arr)
    vmin, vmax = float(arr.min()), float(arr.max())
    if vmax == vmin:
        vmax = vmin + 1e-6
    norm = (arr - vmin) / (vmax - vmin)
    plt.figure(frameon=False)
    plt.axis('off')
    plt.imshow(norm, cmap='jet', interpolation='nearest')
    plt.savefig(str(out_path), bbox_inches='tight', pad_inches=0, dpi=150)
    plt.close()

def analyze_image_forgery(image_path, python_executable=None, device='cuda', keep_outputs=False):
    """
    Run TruFor inference on a single image and return results.

    Args:
      image_path: Path to input image (str or Path)
      python_executable: optional python binary (defaults to current sys.executable)
      device: 'cuda' or 'cpu'
      keep_outputs: if True, keep the produced output folder (useful for debugging)

    Returns:
      dict with keys:
        - score (float)
        - imgsize ([H,W]) or None
        - map_path, conf_path, npz_path (absolute paths or None)
        - stdout, stderr (strings from test.py)
    """
    image_path = Path(image_path).resolve()
    if not image_path.exists():
        raise FileNotFoundError(f"Image not found: {image_path}")

    if not DEFAULT_WEIGHTS.exists():
        raise FileNotFoundError(f"TruFor weights not found at {DEFAULT_WEIGHTS}")

    # Create an output folder inside TruFor_train_test so test.py will reliably write there.
    out_dir = TRUFOR_TRAIN_TEST / "auto_out" / f"{int(time.time())}_{image_path.stem}"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Run test.py
    code, stdout, stderr = _run_test_py(python_executable, image_path, out_dir, device)

    # If test.py failed, include stdout/stderr in exception
    if code != 0:
        raise RuntimeError(f"test.py failed (code {code}). STDOUT:\n{stdout}\nSTDERR:\n{stderr}")

    # Look for .npz in the explicit out_dir first (most likely)
    npz_candidates = _find_npz_candidates(out_dir, image_path.stem)

    # If not found, also search the common test_docker output location
    if not npz_candidates:
        npz_candidates = _find_npz_candidates(TRUFOR_TEST_DOCKER, image_path.stem)

    # As last resort search the whole trufor folder (recursively)
    if not npz_candidates:
        trufor_root = THIS_DIR.parent / "trufor"
        npz_candidates = _find_npz_candidates(trufor_root, image_path.stem)

    if not npz_candidates:
        # helpful debug output
        debug_msg = f"NO .npz FOUND for image {image_path}. Checked:\n - {out_dir}\n - {TRUFOR_TEST_DOCKER}\n - {trufor_root}\n"
        debug_msg += f"\nSTDOUT:\n{stdout}\n\nSTDERR:\n{stderr}\n"
        raise FileNotFoundError(debug_msg)

    # choose the most recent candidate
    npz_candidates.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    npz_path = npz_candidates[0]

    # load .npz
    data = np.load(str(npz_path), allow_pickle=True)
    # keys: map, conf, score, np++, imgsize
    score = float(data['score']) if 'score' in data else None
    imgsize = data['imgsize'].tolist() if 'imgsize' in data else None

    # map handling (could be (H,W) or (1,H,W) etc.)
    map_arr = data.get('map', None)
    if map_arr is not None:
        if isinstance(map_arr, np.ndarray) and map_arr.ndim == 3 and map_arr.shape[0] == 1:
            map_arr = map_arr[0]
    conf_arr = data.get('conf', None)
    if isinstance(conf_arr, np.ndarray) and getattr(conf_arr, 'ndim', 0) == 3 and conf_arr.shape[0] == 1:
        conf_arr = conf_arr[0]

    # save heatmaps next to the npz
    map_path = None
    conf_path = None
    try:
        if map_arr is not None:
            map_path = npz_path.with_suffix("")  # remove .npz extension then append
            map_path = Path(str(map_path) + "_map.png")
            _save_heatmap(map_arr, map_path)
        if conf_arr is not None:
            conf_path = npz_path.with_suffix("") 
            conf_path = Path(str(conf_path) + "_conf.png")
            _save_heatmap(conf_arr, conf_path)
    except Exception as e:
        # heatmap saving should not break the whole pipeline
        print("Warning: failed to save heatmaps:", e)

    result = {
        "score": score,
        "imgsize": imgsize,
        "map_path": str(map_path) if map_path else None,
        "conf_path": str(conf_path) if conf_path else None,
        "npz_path": str(npz_path),
        "stdout": stdout,
        "stderr": stderr,
    }

    # optionally keep outputs, otherwise we can leave them (they're inside repo auto_out)
    if not keep_outputs:
        # leave outputs in repo auto_out (useful). If you prefer to delete:
        # shutil.rmtree(out_dir, ignore_errors=True)
        pass

    return result
