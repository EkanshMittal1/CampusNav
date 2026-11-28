

import json
from datetime import datetime, timezone
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
from PIL import Image
from io import BytesIO
from uuid import uuid4
from ultralytics import YOLO


app = FastAPI(title="CampusNav API")

# Frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://campus-3404vcap3-ekansh13.vercel.app",
        "https://campus-nav-one.vercel.app",
        "https://campus-k3xpf8kx-ekansh13.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directories
BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
REPORTS_FILE = BASE_DIR / "reports.json"

if not REPORTS_FILE.exists():
    REPORTS_FILE.write_text("[]")

MODEL_PATH = BASE_DIR / "models" / "best.pt"

# Load trained YOLO model
model = YOLO(str(MODEL_PATH))


@app.get("/")
def home():
    return {"message": "Welcome to CampusNav!"}


@app.get("/api/v1/health")
def health():
    return {"status": "running"}

@app.get("/api/v1/reports")
def get_reports():
    reports = json.loads(REPORTS_FILE.read_text())
    return reports



@app.post("/api/v1/reports/upload")
async def upload_image(
    file: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...)
):

    # Check file type
    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp"
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WEBP images are allowed"
        )

    # Read image with size limit
    image_data = await file.read(10 * 1024 * 1024 + 1)

    if len(image_data) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Image must be smaller than 10 MB"
        )

    # Verify actual image content
    try:
        image = Image.open(BytesIO(image_data))
        image.verify()

        formats = {
            "JPEG": ("image/jpeg", ".jpg"),
            "PNG": ("image/png", ".png"),
            "WEBP": ("image/webp", ".webp")
        }

        if image.format not in formats:
            raise ValueError("Unsupported image format")

        expected_type, extension = formats[image.format]

        if file.content_type != expected_type:
            raise ValueError("Image format mismatch")

        # Reopen image after verification
        image = Image.open(BytesIO(image_data)).convert("RGB")

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image"
        )

    # Generate unique filename
    filename = f"{uuid4()}{extension}"

    # Save image
    file_path = UPLOAD_DIR / filename
    file_path.write_bytes(image_data)

    # Run YOLO detection
    try:
        results = model.predict(
            source=image,
            conf=0.25,
            verbose=False
        )

        detections = []
        

        for result in results:
            for box in result.boxes:
                class_id = int(box.cls[0])

                detections.append({
                    "class_id": class_id,
                    "class_name": model.names[class_id],
                    "confidence": round(float(box.conf[0]), 4),
                    "bounding_box": [
                        round(float(x), 2)
                        for x in box.xyxy[0].tolist()
                    ]
                })
        print("Original image dimensions:", image.size)
        print("YOLO detections:", detections)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Detection failed: {str(e)}"
        )

    
    # Save report for the damage map
    if detections:
        reports = json.loads(REPORTS_FILE.read_text())

        for detection in detections:
            reports.append({
                "id": str(uuid4()),
                "filename": filename,
                "latitude": latitude,
                "longitude": longitude,
                "damage_type": detection["class_name"],
                "confidence": detection["confidence"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })

        REPORTS_FILE.write_text(json.dumps(reports, indent=4))

    return {
        "message": "Image processed successfully",
        "filename": filename,
        "status": "detected" if detections else "no_damage_detected",
        "total_detections": len(detections),
        "detections": detections
    }
