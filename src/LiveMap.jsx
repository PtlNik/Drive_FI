import React, { useEffect, useState } from "react";
import {
    MapContainer,
    TileLayer,
    CircleMarker,
    Polyline,
    useMap,
    useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const HELSINKI = [60.1699, 24.9384];

function MapViewport({ position, route, destination }) {
    const map = useMap();

    useEffect(() => {
        if (route && destination) {
            map.fitBounds([...route.points, position, destination], {
                padding: [40, 40],
                maxZoom: 16,
            });
        } else {
            map.setView(position, 13);
        }
    }, [map, position, route, destination]);

    return null;
}

function PickupSelector({ onSelect }) {
    useMapEvents({ click: ({ latlng }) => onSelect([latlng.lat, latlng.lng]) });
    return null;
}

export default function LiveMap({ searchText, pickupOverride, onPickupSelected, onLocationResolved, onDestinationResolved }) {
    const [location, setLocation] = useState(null);
    const [routes, setRoutes] = useState([]);
    const [destination, setDestination] = useState(null);
    const [routeMessage, setRouteMessage] = useState("");

    const query = (searchText || "").trim();
    const origin = pickupOverride ?? location?.position;

    useEffect(() => {
        if (location && !location.fallback) onLocationResolved?.(location.position);
    }, [location, onLocationResolved]);

    useEffect(() => {
        let active = true;

        function useHelsinki() {
            if (active) {
                setLocation({ position: HELSINKI, fallback: true });
            }
        }

        if (!navigator.geolocation) {
            useHelsinki();
        } else {
            navigator.geolocation.getCurrentPosition(
                ({ coords }) => {
                    if (active) {
                        setLocation({
                            position: [coords.latitude, coords.longitude],
                            fallback: false,
                        });
                    }
                },
                useHelsinki,
                { timeout: 10000, maximumAge: 30000 }
            );
        }

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        setRoutes([]);
        setDestination(null);
        setRouteMessage("");

        if (!query || !origin) return;

        const controller = new AbortController();
        const { signal } = controller;

        async function findRoute() {
            setRouteMessage("Searching route...");

            try {
                const params = new URLSearchParams({
                    format: "json",
                    limit: "1",
                    countrycodes: "fi",
                    q: query,
                });

                const placeResponse = await fetch(
                    `https://nominatim.openstreetmap.org/search?${params}`,
                    { signal }
                );
                if (!placeResponse.ok) throw new Error("Place search failed");

                const places = await placeResponse.json();
                if (signal.aborted) return;

                if (places.length === 0) {
                    setRouteMessage("Place not found");
                    return;
                }

                const destLat = Number(places[0].lat);
                const destLon = Number(places[0].lon);
                if (!Number.isFinite(destLat) || !Number.isFinite(destLon)) {
                    setRouteMessage("Place not found");
                    return;
                }
                const destinationPoint = [destLat, destLon];
                setDestination(destinationPoint);
                onDestinationResolved?.({ query, point: destinationPoint });
                const [startLat, startLon] = origin;

                const routeResponse = await fetch(
                    `https://router.project-osrm.org/route/v1/driving/` +
                    `${startLon},${startLat};${destLon},${destLat}` +
                    "?overview=full&geometries=geojson&alternatives=true",
                    { signal }
                );
                if (!routeResponse.ok) throw new Error("Route search failed");

                const result = await routeResponse.json();
                if (signal.aborted) return;

                if (!result.routes?.length) {
                    setRouteMessage("No route found");
                    return;
                }

                const nextRoutes = result.routes.map((route) => ({
                    points: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
                    minutes: Math.round(route.duration / 60),
                    km: (route.distance / 1000).toFixed(1),
                }));

                setRoutes(nextRoutes);

                const first = nextRoutes[0];
                setRouteMessage(`${first.minutes} min · ${first.km} km`);
            } catch {
                if (!signal.aborted) {
                    setRouteMessage("Could not load the route");
                }
            }
        }

        findRoute();
        return () => controller.abort();
    }, [query, origin, onDestinationResolved]);

    const mainRoute = routes[0];

    let message = routeMessage;
    if (!location && !pickupOverride) {
        message = "Finding your location...";
    } else if (location?.fallback && !pickupOverride) {
        message = routeMessage
            ? `${routeMessage} · From central Helsinki`
            : "Location unavailable · Showing central Helsinki";
    }

    return (
        <>
            <MapContainer
                center={origin || HELSINKI}
                zoom={13}
                style={{ position: "absolute", inset: 0 }}
            >
                <TileLayer
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution="&copy; OpenStreetMap contributors"
                />

                {routes.slice(1).map((route, index) => (
                    <Polyline
                        key={index}
                        positions={route.points}
                        pathOptions={{ color: "#9bb0ff", weight: 6 }}
                    />
                ))}

                {mainRoute && (
                    <Polyline
                        positions={mainRoute.points}
                        pathOptions={{ color: "#2a2adf", weight: 6 }}
                    />
                )}

                {destination && (
                    <CircleMarker
                        center={destination}
                        radius={10}
                        pathOptions={{
                            color: "white",
                            weight: 3,
                            fillColor: "#e63946",
                            fillOpacity: 1,
                        }}
                    />
                )}

                {onPickupSelected && <PickupSelector onSelect={onPickupSelected} />}

                {origin && (pickupOverride || !location?.fallback) && (
                    <CircleMarker
                        center={origin}
                        radius={10}
                        pathOptions={{
                            color: "white",
                            weight: 3,
                            fillColor: pickupOverride ? "#188141" : "#1a73e8",
                            fillOpacity: 1,
                        }}
                    />
                )}

                <MapViewport
                    position={origin || HELSINKI}
                    route={mainRoute}
                    destination={destination}
                />
            </MapContainer>

            {message && <div className="map-message">{message}</div>}
        </>
    );
}