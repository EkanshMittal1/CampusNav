
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

function DamageMap() {
  const [reports, setReports] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/v1/reports`
        );

        if (!response.ok) {
          throw new Error("Unable to load damage reports");
        }

        const data = await response.json();
        setReports(data);
      } catch (err) {
        setError(err.message);
      }
    };

    fetchReports();
  }, []);

  return (
    <div>
      <h2>Reported Road Damage Map</h2>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <p>Total reported damage points: {reports.length}</p>

      <div style={{ height: "500px", width: "100%" }}>
        <MapContainer
          center={[30.3398, 76.3869]}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {reports.map((report) => (
            <Marker
              key={report.id}
              position={[report.latitude, report.longitude]}
            >
              <Popup>
                <strong>{report.damage_type}</strong>
                <br />
                Confidence: {(report.confidence * 100).toFixed(1)}%
                <br />
                Image: {report.filename}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}

export default DamageMap;
