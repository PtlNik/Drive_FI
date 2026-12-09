import React, { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { isCoordinates } from "./rideLocations.js";
import "leaflet/dist/leaflet.css";

const HELSINKI = [60.1699, 24.9384];

function FitPins({ pickup, dropoff }) {
  const map = useMap();

  useEffect(() => {
    const points = [pickup, dropoff].filter(Boolean);
    if (points.length === 2) {
      map.fitBounds(points, { padding: [45, 50], maxZoom: 16 });
    } else if (points[0]) {
      map.setView(points[0], 14);
    }
  }, [map, pickup, dropoff]);

  return null;
}

function RidePin({ point, color, label }) {
  if (!point) return null;

  return (
    <CircleMarker center={point} radius={8} pathOptions={{
      color: "white", weight: 3, fillColor: color, fillOpacity: 1,
    }}>
      <Tooltip permanent direction="top" offset={[0, -8]}>{label}</Tooltip>
    </CircleMarker>
  );
}

export default function DriverRideMap({ ride }) {
  const pickup = isCoordinates(ride.pickupCoords) ? ride.pickupCoords : null;
  const dropoff = isCoordinates(ride.dropoffCoords) ? ride.dropoffCoords : null;
  const [route, setRoute] = useState([]);

  useEffect(() => {
    setRoute([]);
    if (!pickup || !dropoff) return;

    const controller = new AbortController();
    const points = [pickup, dropoff].map(([lat, lon]) => lon + "," + lat).join(";");

    async function loadRoute() {
      try {
        const response = await fetch(
          "https://router.project-osrm.org/route/v1/driving/" + points +
            "?overview=full&geometries=geojson",
          { signal: controller.signal }
        );

        if (!response.ok) return;
        const data = await response.json();
        if (controller.signal.aborted || !data.routes?.length) return;
        setRoute(data.routes[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]));
      } catch {
        // The two pins remain visible if the routing service is unavailable.
      }
    }

    void loadRoute();
    return () => controller.abort();
  }, [pickup, dropoff]);

  return (
    <>
      <MapContainer center={pickup || dropoff || HELSINKI} zoom={12}
        style={{ position: "absolute", inset: 0 }}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors" />
        {route.length > 1 && <Polyline positions={route} pathOptions={{ color: "#2a2adf", weight: 5 }} />}
        <RidePin point={pickup} color="#188141" label="Pickup" />
        <RidePin point={dropoff} color="#d92e47" label="Drop-off" />
        <FitPins pickup={pickup} dropoff={dropoff} />
      </MapContainer>

      {(!pickup || !dropoff) && (
        <div className="map-message">
          {!pickup && !dropoff ? "Pickup and drop-off pins were not saved for this ride."
            : !pickup ? "Pickup pin unavailable for this ride."
            : "Drop-off pin unavailable for this ride."}
        </div>
      )}
    </>
  );
}
