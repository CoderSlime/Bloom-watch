// src/App.js

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Tooltip,
  LayersControl,
  useMapEvents,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "leaflet.heat";
import { useLeafletContext } from "@react-leaflet/core";

const { BaseLayer } = LayersControl;
const { Overlay } = LayersControl;

// Dummy bloom data with lat, lon, NDVI, fluorescence, date, species
const bloomData = [
  { id: 1, lat: 37.77, lon: -122.42, ndvi: 0.85, fluorescence: 0.75, date: "2025-04-01", species: "Wildflower", status: "active" },
  { id: 2, lat: 34.05, lon: -118.25, ndvi: 0.5, fluorescence: 0.42, date: "2025-04-10", species: "Desert Bloom", status: "anomaly" },
  { id: 3, lat: 40.71, lon: -74.0, ndvi: 0.3, fluorescence: 0.35, date: "2025-05-15", species: "Spring Bloom", status: "inactive" },
];

// Color scales for NDVI and Fluorescence
const getNDVIColor = (val) => {
  if (val > 0.7) return "#006400"; // dark green
  if (val > 0.4) return "#66bb6a"; // medium green
  return "#c7f0bd"; // light green
};
const getFluorescenceColor = (val) => {
  if (val > 0.6) return "#9c27b0"; // purple
  if (val > 0.3) return "#ba68c8"; // medium purple
  return "#e1bee7"; // light purple
};

// Status icons color map
const statusColor = {
  active: "limegreen",
  anomaly: "orange",
  inactive: "gray",
};

// Component to handle map zoom to update cascading detail
function ZoomLevelDisplay({ setZoomLevel }) {
  useMapEvents({
    zoomend: (e) => setZoomLevel(e.target.getZoom()),
  });
  return null;
}

// Heatmap layer component using leaflet.heat
function HeatmapLayer({ points, options }) {
  const context = useLeafletContext();
  const heatRef = useRef(null);

  // Mount into the current layer container (LayersControl overlay) if available
  useEffect(() => {
    const container = context.layerContainer || context.map;
    heatRef.current = L.heatLayer(points, options);
    container.addLayer(heatRef.current);
    return () => {
      if (heatRef.current) {
        container.removeLayer(heatRef.current);
        heatRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update points efficiently
  useEffect(() => {
    if (heatRef.current) {
      heatRef.current.setLatLngs(points);
    }
  }, [points]);

  // Rebuild layer if options change
  useEffect(() => {
    const container = context.layerContainer || context.map;
    if (heatRef.current) {
      container.removeLayer(heatRef.current);
    }
    heatRef.current = L.heatLayer(points, options);
    container.addLayer(heatRef.current);
    return () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  return null;
}

 function App() {
  const [selectedDate, setSelectedDate] = useState("2025-04-01");
  const [layer, setLayer] = useState("NDVI");
  const [zoomLevel, setZoomLevel] = useState(2);
  const [isAnimating, setIsAnimating] = useState(false);
  const animationRef = useRef(null);

  // Filter blooms up to selected date
  const filteredData = bloomData.filter((d) => d.date <= selectedDate);

  // Animation: advances date every 1 second by 10 days
  useEffect(() => {
    if (!isAnimating) {
      clearInterval(animationRef.current);
      return;
    }
    animationRef.current = setInterval(() => {
      setSelectedDate((prev) => {
        let nextDate = new Date(prev);
        nextDate.setDate(nextDate.getDate() + 10);
        if (nextDate.getFullYear() > 2025) {
          clearInterval(animationRef.current);
          setIsAnimating(false);
          return prev;
        }
        return nextDate.toISOString().slice(0, 10);
      });
    }, 1000);
    return () => clearInterval(animationRef.current);
  }, [isAnimating]);

  // Legend UI
  const Legend = () => {
    if (layer === "NDVI") {
      return (
        <div className="legend">
          <h4>NDVI Intensity</h4>
          <div><span style={{ backgroundColor: "#006400" }}></span> High (&gt; 0.7)</div>
          <div><span style={{ backgroundColor: "#66bb6a" }}></span> Medium (0.4 - 0.7)</div>
          <div><span style={{ backgroundColor: "#c7f0bd" }}></span> Low (&lt; 0.4)</div>
        </div>
      );
    }
    if (layer === "Fluorescence") {
      return (
        <div className="legend">
          <h4>Fluorescence Intensity</h4>
          <div><span style={{ backgroundColor: "#9c27b0" }}></span> High (&gt; 0.6)</div>
          <div><span style={{ backgroundColor: "#ba68c8" }}></span> Medium (0.3 - 0.6)</div>
          <div><span style={{ backgroundColor: "#e1bee7" }}></span> Low (&lt; 0.3)</div>
        </div>
      );
    }
    return null;
  };

  // Build heatmap points [lat, lon, intensity]
  const heatPoints = useMemo(() => {
    return filteredData.map(({ lat, lon, ndvi, fluorescence }) => {
      const raw = layer === "NDVI" ? ndvi : fluorescence;
      // Clamp intensity to [0, 1]
      const intensity = Math.max(0, Math.min(1, raw));
      return [lat, lon, intensity];
    });
  }, [filteredData, layer]);

  // Heatmap visual style similar to screenshot (blue→green→yellow→red)
  const heatOptions = useMemo(() => ({
    radius: 28,
    blur: 35,
    maxZoom: 17,
    minOpacity: 0.25,
    gradient: {
      0.0: "#2a3bd6",   // deep blue
      0.25: "#1ec9ff", // cyan
      0.45: "#35d04a", // green
      0.65: "#ffd60a", // yellow
      0.85: "#ff7a00", // orange
      1.0: "#ff2d12",  // red
    },
  }), []);

  return (
    <div style={{ padding: "1rem", fontFamily: "Arial, sans-serif" }}>
      <h2>Global Plant Blooming Events Tracker</h2>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem", alignItems: "center" }}>
        <label>
          Select Date:{" "}
          <input
            type="date"
            value={selectedDate}
            min="2025-01-01"
            max="2025-12-31"
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{ cursor: "pointer" }}
          />
        </label>

        <label>
          Vegetation Layer:{" "}
          <select
            value={layer}
            onChange={(e) => setLayer(e.target.value)}
            style={{ cursor: "pointer" }}
          >
            <option value="NDVI">NDVI</option>
            <option value="Fluorescence">Fluorescence</option>
          </select>
        </label>

        <button onClick={() => setIsAnimating(!isAnimating)} style={{ cursor: "pointer" }}>
          {isAnimating ? "Pause" : "Play"} Animation
        </button>
      </div>

      <MapContainer
        center={[20, 0]}
        zoom={zoomLevel}
        style={{ height: "600px", width: "100%" }}
        scrollWheelZoom={true}
        minZoom={2}
        maxZoom={10}
      >
        <ZoomLevelDisplay setZoomLevel={setZoomLevel} />
        <LayersControl position="topright">
          <BaseLayer checked name="OpenStreetMap">
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="&copy; OpenStreetMap contributors"
            />
          </BaseLayer>
          <BaseLayer name="Satellite">
            <TileLayer
              url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
              attribution="&copy; OpenTopoMap contributors"
            />
          </BaseLayer>
          {/* Overlays */}
          <Overlay checked name="Heatmap">
            <HeatmapLayer points={heatPoints} options={heatOptions} />
          </Overlay>
          <Overlay name="Circles">
            <>
              {filteredData.map(({ id, lat, lon, ndvi, fluorescence, species, status }) => {
                const value = layer === "NDVI" ? ndvi : fluorescence;
                const color = layer === "NDVI" ? getNDVIColor(value) : getFluorescenceColor(value);
                const radius = Math.max(5, value * 20);

                return (
                  <CircleMarker
                    key={id}
                    center={[lat, lon]}
                    radius={radius}
                    fillColor={color}
                    stroke={true}
                    color={statusColor[status]}
                    weight={2}
                    fillOpacity={0.7}
                  >
                    <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
                      <div>
                        <strong>{species}</strong> <br />
                        Layer: {layer} <br />
                        Intensity: {(value * 100).toFixed(1)}% <br />
                        Status: {status}
                      </div>
                    </Tooltip>
                  </CircleMarker>
                );
              })}
            </>
          </Overlay>
        </LayersControl>
      </MapContainer>

      <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
        <Legend />
        <div>
          <h4>Zoom Level:</h4>
          <p>{zoomLevel}</p>
          <small style={{ fontStyle: "italic" }}>
            {zoomLevel <= 3 && "Global Overview"}
            {zoomLevel > 3 && zoomLevel <= 6 && "Regional Detail"}
            {zoomLevel > 6 && "Local Detail"}
          </small>
        </div>
      </div>

      <style>{`
        .legend {
          background: white;
          padding: 0.5rem 1rem;
          border-radius: 5px;
          box-shadow: 0 0 7px rgba(0,0,0,0.2);
        }
        .legend div {
          margin: 3px 0;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .legend span {
          display: inline-block;
          width: 20px;
          height: 12px;
          border-radius: 3px;
        }
        button {
          background-color: #008cba;
          border: none;
          color: white;
          padding: 8px 16px;
          text-align: center;
          font-size: 14px;
          border-radius: 4px;
          transition: background-color 0.3s ease;
        }
        button:hover {
          background-color: #005f5f;
        }
      `}</style>
    </div>
  );
}
export default App;