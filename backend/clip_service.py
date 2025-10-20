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

def auto_tag_image(image_path, labels=None, top_k=5, threshold=0.15):
    """
    Automatically tag an image with suggested labels using zero-shot classification
    
    Args:
        image_path: Path to the image
        labels: List of possible labels (defaults to common forensic categories)
        top_k: Number of top predictions to return
        threshold: Minimum confidence threshold for a tag to be suggested
    
    Returns:
        Dictionary with suggested tags and their confidence scores
    """
    # Default forensic investigation labels if none provided
    if labels is None:
        labels = [
            "indoor scene", "outdoor scene", "kitchen", "bedroom", "bathroom", 
            "living room", "office", "street", "parking lot", "building exterior",
            "vehicle", "car interior", "document", "passport", "ID card",
            "driver license", "bank statement", "receipt", "contract",
            "person", "face", "crowd", "empty room", "furniture",
            "computer screen", "phone screen", "handwritten note", "printed text",
            "surveillance footage", "dashboard camera", "body camera",
            "crime scene", "evidence photo", "property damage", "weapon",
            "drugs", "money", "jewelry", "electronics",
            "daytime", "nighttime", "indoor lighting", "natural light",
            "blurry image", "clear image", "close-up", "wide shot"
        ]
    
    try:
        # Load and preprocess image
        image = preprocess(Image.open(image_path)).unsqueeze(0).to(device)
        
        # Prepare text inputs with prompt engineering
        text_inputs = torch.cat([
            clip.tokenize(f"a photo of {label}") for label in labels
        ]).to(device)
        
        # Calculate features
        with torch.no_grad():
            image_features = model.encode_image(image)
            text_features = model.encode_text(text_inputs)
            
            # Normalize features
            image_features /= image_features.norm(dim=-1, keepdim=True)
            text_features /= text_features.norm(dim=-1, keepdim=True)
            
            # Calculate similarity and get probabilities
            similarity = (100.0 * image_features @ text_features.T).softmax(dim=-1)
            values, indices = similarity[0].topk(min(top_k, len(labels)))
        
        # Format results
        tags = []
        suggested_tags = []
        
        for value, index in zip(values, indices):
            confidence = float(value.item())
            label = labels[index]
            
            tag_data = {
                "label": label,
                "confidence": confidence
            }
            
            tags.append(tag_data)
            
            # Only suggest tags above threshold
            if confidence >= threshold:
                suggested_tags.append(label)
        
        return {
            "tags": tags,
            "suggested_tags": suggested_tags,
            "threshold": threshold,
            "total_labels_checked": len(labels)
        }
        
    except Exception as e:
        return {"error": str(e)}

def batch_tag_images(image_paths, labels=None, top_k=5, threshold=0.15):
    """
    Tag multiple images at once
    """
    try:
        results = []
        for img_path in image_paths:
            result = auto_tag_image(img_path, labels, top_k, threshold)
            results.append({
                "image_path": img_path,
                "tagging": result
            })
        return results
    except Exception as e:
        return {"error": str(e)}

def text_to_image_search(text_query, image_paths, threshold=0.25):
    """
    Search for images matching a text query using CLIP's text-image similarity
    
    Args:
        text_query: Natural language description (e.g., "white van", "kitchen scene")
        image_paths: List of image paths to search through
        threshold: Minimum similarity threshold (0-1)
    
    Returns:
        List of matching images with similarity scores, sorted by relevance
    """
    try:
        # Encode the text query
        text_input = clip.tokenize([f"a photo of {text_query}"]).to(device)
        
        with torch.no_grad():
            text_features = model.encode_text(text_input)
            text_features /= text_features.norm(dim=-1, keepdim=True)
        
        # Process each image and calculate similarity
        results = []
        for img_path in image_paths:
            try:
                # Load and encode image
                image = preprocess(Image.open(img_path)).unsqueeze(0).to(device)
                
                with torch.no_grad():
                    image_features = model.encode_image(image)
                    image_features /= image_features.norm(dim=-1, keepdim=True)
                    
                    # Calculate similarity
                    similarity = (image_features @ text_features.T).item()
                
                # Only include results above threshold
                if similarity >= threshold:
                    results.append({
                        "image_path": img_path,
                        "similarity": float(similarity),
                        "matches_query": True
                    })
                else:
                    results.append({
                        "image_path": img_path,
                        "similarity": float(similarity),
                        "matches_query": False
                    })
                    
            except Exception as img_error:
                print(f"Error processing {img_path}: {str(img_error)}", file=sys.stderr)
                results.append({
                    "image_path": img_path,
                    "error": str(img_error)
                })
        
        # Sort by similarity (highest first)
        results.sort(key=lambda x: x.get("similarity", 0), reverse=True)
        
        return {
            "query": text_query,
            "threshold": threshold,
            "total_images": len(image_paths),
            "matches_found": sum(1 for r in results if r.get("matches_query", False)),
            "results": results
        }
        
    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python clip_service.py <mode> <args...>"}))
        print(json.dumps({"error": "Modes: compare, tag"}))
        sys.exit(1)
    
    mode = sys.argv[1]

    if mode == "compare":
        if len(sys.argv) < 4:
            print(json.dumps({"error": "Usage: python clip_service.py compare <image1> <image2> [threshold]"}))
            sys.exit(1)
        
        img1_path = sys.argv[2]
        img2_path = sys.argv[3]
        threshold = float(sys.argv[4]) if len(sys.argv) > 4 else 0.32
        
        result = analyze_same_room(img1_path, img2_path, threshold)
        print(json.dumps(result))
    
    elif mode == "tag":
        if len(sys.argv) < 3:
            print(json.dumps({"error": "Usage: python clip_service.py tag <image_path> [top_k] [threshold] [custom_labels...]"}))
            sys.exit(1)
        
        img_path = sys.argv[2]
        top_k = int(sys.argv[3]) if len(sys.argv) > 3 else 5
        threshold = float(sys.argv[4]) if len(sys.argv) > 4 else 0.15
        
        # Check if custom labels provided
        custom_labels = None
        if len(sys.argv) > 5:
            custom_labels = sys.argv[5:]
        
        result = auto_tag_image(img_path, custom_labels, top_k, threshold)
        print(json.dumps(result))
    
    elif mode == "search":
        if len(sys.argv) < 5:
            print(json.dumps({"error": "Usage: python clip_service.py search <query> <threshold> <img1> [img2 ...]"}))
            sys.exit(1)
        query = sys.argv[2]
        try:
            threshold = float(sys.argv[3])
        except Exception:
            print(json.dumps({"error": f"Invalid threshold: {sys.argv[3]}"}))
            sys.exit(1)
        images = sys.argv[4:]
        out = text_to_image_search(query, images, threshold)
        print(json.dumps(out))
        sys.exit(0 if "error" not in out else 2)
    
    else:
        print(json.dumps({"error": f"Unknown mode: {mode}. Use 'compare' or 'tag'"}))
        sys.exit(1)