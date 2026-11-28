
import { useState, useEffect, useRef } from "react";
import "./App.css";
import "leaflet/dist/leaflet.css";
import DamageMap from "./DamageMap";

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mapRefresh, setMapRefresh] = useState(0);

  const imageRef = useRef(null);
  const canvasRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];

    if (!selectedFile) return;

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setResult(null);
    setError("");
  };

  
const handleUpload = async () => {
  if (!file) {
    setError("Please select an image first.");
    return;
  }

  setLoading(true);
  setError("");
  setResult(null);

  try {
    // Get the device's current GPS location
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });

    const formData = new FormData();
    formData.append("file", file);
    formData.append("latitude", position.coords.latitude);
    formData.append("longitude", position.coords.longitude);

    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/api/v1/reports/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Upload failed");
    }

    setResult(data);
    setMapRefresh((prev) => prev + 1); // Trigger map refresh
  } catch (err) {
    setError(
      err.code === 1
        ? "Location permission denied. Allow location access and try again."
        : err.message || "Unable to get your location."
    );
  } finally {
    setLoading(false);
  }
};


  // Draw YOLO bounding boxes over the uploaded image
  const drawBoundingBoxes = () => {
    const image = imageRef.current;
    const canvas = canvasRef.current;

    if (!image || !canvas || !image.complete || !image.naturalWidth) {
      return;
    }

    const width = image.naturalWidth;
    const height = image.naturalHeight;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, width, height);

    if (!result?.detections) return;

    result.detections.forEach((detection) => {
      const box = detection.bounding_box;

      if (!Array.isArray(box) || box.length !== 4) return;

      const [x1, y1, x2, y2] = box;

      const boxWidth = x2 - x1;
      const boxHeight = y2 - y1;

      const label = `${detection.class_name} ${(
        detection.confidence * 100
      ).toFixed(1)}%`;

      ctx.strokeStyle = "#ff3333";
      ctx.lineWidth = Math.max(3, width / 250);
      ctx.strokeRect(x1, y1, boxWidth, boxHeight);

      const fontSize = Math.max(14, width / 45);
      ctx.font = `bold ${fontSize}px Arial`;

      const textWidth = ctx.measureText(label).width;
      const labelHeight = fontSize + 10;

      const labelY = Math.max(0, y1 - labelHeight);

      ctx.fillStyle = "#ff3333";
      ctx.fillRect(
        x1,
        labelY,
        textWidth + 12,
        labelHeight
      );

      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, x1 + 6, labelY + fontSize);
    });
  };

  // Redraw boxes whenever detection results change
  useEffect(() => {
    drawBoundingBoxes();
  }, [result]);

  return (
    <div className="app">

      <nav className="navbar">
        <h2>Campus<span>Nav</span></h2>
        <p>Road Safety Intelligence</p>
      </nav>

      <section className="hero">
        <h1>AI-Powered Road Damage Detection</h1>
        <p>
          Identify and report road damage using
          artificial intelligence.
        </p>
      </section>

      <main className="container">

        <div className="upload-card">

          <h2>Upload Road Image</h2>

          <p>Select an image of a damaged road.</p>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
          />

          {preview && (
            <img
              src={preview}
              alt="Selected road"
              className="preview"
            />
          )}

          <button onClick={handleUpload} disabled={loading}>
            {loading ? "Analyzing Image..." : "Upload & Detect Damage"}
          </button>

          {error && (
            <p style={{ color: "red", marginTop: "15px" }}>
              {error}
            </p>
          )}

        </div>

        {result && (
          <div className="results-card">

            <h2>Detection Results</h2>

            <div className="stats">

              <p>
                Status: <strong>{result.status}</strong>
              </p>

              <p>
                Total Detections:{" "}
                <strong>{result.total_detections}</strong>
              </p>

            </div>

            <h3>Detected Road Damage</h3>

            <div className="detection-image-container">

              <img
                ref={imageRef}
                src={preview}
                alt="Road damage detection"
                className="detection-image"
                onLoad={drawBoundingBoxes}
              />

              <canvas
                ref={canvasRef}
                className="detection-canvas"
              />

            </div>

            {result.detections?.length > 0 ? (

              <div className="detection-list">

                {result.detections.map((detection, index) => (

                  <div className="detection" key={index}>

                    <p>
                      <strong>Damage:</strong>{" "}
                      {detection.class_name}
                    </p>

                    <p>
                      <strong>Confidence:</strong>{" "}
                      {(detection.confidence * 100).toFixed(2)}%
                    </p>

                  </div>

                ))}

              </div>

            ) : (

              <p>No road damage detected.</p>

            )}

          </div>
        )}

      </main>
        <section className="container">
        <DamageMap key={mapRefresh} />
        </section>
      <footer className="footer">
        CampusNav | AI-Based Road Damage Detection System
      </footer>

    </div>
  );
}

export default App;
