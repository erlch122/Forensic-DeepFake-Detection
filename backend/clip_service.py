import clip
import torch
import sys
import json
from PIL import Image

# Initialize device and model
device = "cuda" if torch.cuda.is_available() else "cpu"
model, preprocess = clip.load("ViT-B/32", device=device)

def embed_image(image_path):
    """Extract CLIP embeddings from an image"""
    try:
        image = preprocess(Image.open(image_path)).unsqueeze(0).to(device)
        with torch.no_grad():
            feature = model.encode_image(image)
            feature /= feature.norm(dim=-1, keepdim=True)
        return feature
    except Exception as e:
        raise Exception(f"Failed to embed image {image_path}: {str(e)}")

def cosine_similarity(feature_a, feature_b):
    """Calculate cosine similarity between two feature vectors"""
    return (feature_a @ feature_b.T).item()


def analyze_same_room(img1_path, img2_path, threshold=0.32):
    """
    Analyze if two images are from the same room
    Returns similarity score and boolean decision
    """
    try:
        # Extract features
        feature1 = embed_image(img1_path)
        feature2 = embed_image(img2_path)
        
        # Calculate similarity
        similarity = cosine_similarity(feature1, feature2)
        
        return {
            "similarity": float(similarity),
            "same_room": similarity > threshold,
            "threshold": threshold
        }
    except Exception as e:
        return {"error": str(e)}

def batch_analyze(image_paths, threshold=0.32):
    """
    Analyze multiple image pairs
    Returns similarity matrix
    """
    try:
        features = []
        for img_path in image_paths:
            features.append(embed_image(img_path))
        
        results = []
        for i in range(len(features)):
            for j in range(i + 1, len(features)):
                sim = cosine_similarity(features[i], features[j])
                results.append({
                    "image1_index": i,
                    "image2_index": j,
                    "image1_path": image_paths[i],
                    "image2_path": image_paths[j],
                    "similarity": float(sim),
                    "same_room": sim > threshold
                })
        
        return results
    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: python clip_service.py <image1_path> <image2_path> [threshold]"}))
        sys.exit(1)
    
    img1_path = sys.argv[1]
    img2_path = sys.argv[2]
    threshold = float(sys.argv[3]) if len(sys.argv) > 3 else 0.32
    
    result = analyze_same_room(img1_path, img2_path, threshold)
    print(json.dumps(result))