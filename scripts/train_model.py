
from ultralytics import YOLO

# Load pretrained YOLOv8 nano model
model = YOLO("yolov8n.pt")

# Train the model
results = model.train(
    data="datasets/road_damage/data.yaml",
    epochs=50,
    imgsz=640,
    batch=8,
    device=0,
    workers=4,
    project="runs/campusnav",
    name="road_damage_detection"
)

print("Training completed!")
    