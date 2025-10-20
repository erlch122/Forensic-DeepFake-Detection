import clip
import torch

print("Testing CLIP installation...")
print(f"Device: {'cuda' if torch.cuda.is_available() else 'cpu'}")

try:
    model, preprocess = clip.load("ViT-B/32")
    print("✅ CLIP model loaded successfully!")
    print(f"Available models: {clip.available_models()}")
except Exception as e:
    print(f"❌ Error: {e}")