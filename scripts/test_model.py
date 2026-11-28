
from ultralytics import YOLO

# Load trained model
model = YOLO(
    "runs/detect/runs/campusnav/road_damage_detection/weights/best.pt"
)

# Run detection on validation images
results = model.predict(
    source="datasets/road_damage/images/val",
    conf=0.25,
    save=True
)

print("Detection testing completed!")
