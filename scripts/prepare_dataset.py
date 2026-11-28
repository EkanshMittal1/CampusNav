
import os
import random
import shutil
import xml.etree.ElementTree as ET

from pathlib import Path

# Dataset source
SOURCE = Path.home() / ".cache/kagglehub/datasets/musfequa/india-road-damage/versions/1/India"

IMAGE_DIR = SOURCE / "train/images"
XML_DIR = SOURCE / "train/annotations/xmls"

# Output directories
BASE = Path("datasets/road_damage")

random.seed(42)

# Find matching files
images = list(IMAGE_DIR.glob("*.jpg"))

pairs = [
    (img, XML_DIR / f"{img.stem}.xml")
    for img in images
    if (XML_DIR / f"{img.stem}.xml").exists()
]

print("Matching pairs:", len(pairs))

# Collect all classes
classes = set()

for _, xml_file in pairs:
    root = ET.parse(xml_file).getroot()

    for obj in root.findall("object"):
        classes.add(obj.find("name").text)

classes = sorted(classes)
class_map = {name: i for i, name in enumerate(classes)}

print("Classes:", class_map)

# Split dataset
random.shuffle(pairs)

split = int(0.8 * len(pairs))

train_pairs = pairs[:split]
val_pairs = pairs[split:]


def process_dataset(data, split_name):

    image_output = BASE / "images" / split_name
    label_output = BASE / "labels" / split_name

    image_output.mkdir(parents=True, exist_ok=True)
    label_output.mkdir(parents=True, exist_ok=True)

    for image, xml_file in data:

        shutil.copy2(image, image_output / image.name)

        root = ET.parse(xml_file).getroot()

        size = root.find("size")
        width = int(size.find("width").text)
        height = int(size.find("height").text)

        labels = []

        for obj in root.findall("object"):

            name = obj.find("name").text
            box = obj.find("bndbox")

            xmin = float(box.find("xmin").text)
            ymin = float(box.find("ymin").text)
            xmax = float(box.find("xmax").text)
            ymax = float(box.find("ymax").text)

            x_center = ((xmin + xmax) / 2) / width
            y_center = ((ymin + ymax) / 2) / height

            box_width = (xmax - xmin) / width
            box_height = (ymax - ymin) / height

            class_id = class_map[name]

            labels.append(
                f"{class_id} {x_center} {y_center} {box_width} {box_height}"
            )

        label_file = label_output / f"{image.stem}.txt"

        label_file.write_text("\n".join(labels))

    print(split_name, "completed:", len(data))


process_dataset(train_pairs, "train")
process_dataset(val_pairs, "val")

print("Dataset preparation complete!")
