#!/usr/bin/env python3
"""
Nonescape AI-Generated Image Detection Service
Provides API for detecting AI-generated images using the nonescape classifier
"""

import sys
import os
import json
from pathlib import Path

# Add nonescape to path
NONESCAPE_PATH = Path(__file__).parent.parent / "nonescape"
sys.path.insert(0, str(NONESCAPE_PATH))

# Set environment variable to disable symlink warnings
os.environ['HF_HUB_DISABLE_SYMLINKS_WARNING'] = '1'

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import torch
        print(f"PyTorch version: {torch.__version__}", file=sys.stderr)
        print(f"Python version: {sys.version}", file=sys.stderr)
        return True
    except ImportError as e:
        print(json.dumps({
            "error": "PyTorch not installed. Please install with: pip install torch torchvision",
            "details": str(e)
        }))
        return False

class NonescapeService:
    def __init__(self, model_path=None):
        """Initialize the nonescape classifier"""
        import torch
        from PIL import Image
        from nonescape import NonescapeClassifier, preprocess_image
        
        self.torch = torch
        self.Image = Image
        self.preprocess_image = preprocess_image
        
        if model_path is None:
            # Default to weights in nonescape directory
            model_path = NONESCAPE_PATH / "nonescape-v0.safetensors"
        
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model weights not found at {model_path}")
        
        print(f"Loading nonescape model from {model_path}...", file=sys.stderr)
        
        try:
            print("Importing NonescapeClassifier...", file=sys.stderr)
            print("Loading model with from_pretrained...", file=sys.stderr)
            self.model = NonescapeClassifier.from_pretrained(str(model_path))
            self.model.eval()  # Set to evaluation mode
            print("Nonescape model loaded successfully", file=sys.stderr)
        except Exception as e:
            print(f"Error loading model: {type(e).__name__}: {str(e)}", file=sys.stderr)
            import traceback
            traceback.print_exc(file=sys.stderr)
            raise
    
    def analyze_image(self, image_path):
        """
        Analyze a single image for AI generation
        
        Args:
            image_path: Path to the image file
            
        Returns:
            dict: Analysis results with is_synthetic and confidence
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image not found: {image_path}")
        
        try:
            # Load and preprocess image
            image = self.Image.open(image_path).convert('RGB')
            input_tensor = self.preprocess_image(image).unsqueeze(0)  # Add batch dimension
            
            # Run inference
            with self.torch.no_grad():
                probs = self.model(input_tensor)
            
            # Get prediction
            # probs is [batch_size, num_classes] where classes are [real, synthetic]
            confidence = float(probs[0, 1].item())  # Probability of being synthetic
            is_synthetic = confidence > 0.5
            
            return {
                "is_synthetic": is_synthetic,
                "confidence": confidence,
                "image_path": image_path
            }
        except Exception as e:
            import traceback
            traceback.print_exc(file=sys.stderr)
            raise RuntimeError(f"Prediction failed: {str(e)}")
    
    def analyze_batch(self, image_paths):
        """
        Analyze multiple images for AI generation
        
        Args:
            image_paths: List of paths to image files
            
        Returns:
            list: List of analysis results
        """
        results = []
        
        for image_path in image_paths:
            try:
                if not os.path.exists(image_path):
                    results.append({
                        "error": f"Image not found: {image_path}",
                        "image_path": image_path
                    })
                    continue
                
                # Load and preprocess image
                image = self.Image.open(image_path).convert('RGB')
                input_tensor = self.preprocess_image(image).unsqueeze(0)
                
                # Run inference
                with self.torch.no_grad():
                    probs = self.model(input_tensor)
                
                # Get prediction
                confidence = float(probs[0, 1].item())
                is_synthetic = confidence > 0.5
                
                results.append({
                    "is_synthetic": is_synthetic,
                    "confidence": confidence,
                    "image_path": image_path
                })
                
            except Exception as e:
                results.append({
                    "error": str(e),
                    "image_path": image_path
                })
        
        return results


def main():
    """CLI interface for nonescape service"""
    if len(sys.argv) < 2:
        print(json.dumps({
            "error": "No image path provided",
            "usage": "python nonescape_service.py <image_path> [additional_images...]"
        }))
        sys.exit(1)
    
    # Check dependencies
    if not check_dependencies():
        sys.exit(1)
    
    try:
        service = NonescapeService()
        image_paths = sys.argv[1:]
        
        if len(image_paths) == 1:
            result = service.analyze_image(image_paths[0])
        else:
            result = service.analyze_batch(image_paths)
        
        print(json.dumps(result, indent=2))
        
    except Exception as e:
        import traceback
        print(json.dumps({
            "error": str(e),
            "type": type(e).__name__,
            "traceback": traceback.format_exc() if os.environ.get('DEBUG') else None
        }))
        sys.exit(1)


if __name__ == "__main__":
    main()