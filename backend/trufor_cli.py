# backend/trufor_cli.py
import sys, json
from trufor_service import analyze_image_forgery

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error":"usage: trufor_cli.py <image_path> [--device cpu|cuda]"}))
        sys.exit(1)
    image = sys.argv[1]
    device = "cpu"   # default to CPU
    if "--device" in sys.argv:
        i = sys.argv.index("--device")
        if i+1 < len(sys.argv):
            device = sys.argv[i+1]
    try:
        r = analyze_image_forgery(image, device=device)
        print(json.dumps(r))
    except Exception as e:
        # return error as JSON on stdout so Node can parse it
        print(json.dumps({"error": str(e)}))
        sys.exit(2)
