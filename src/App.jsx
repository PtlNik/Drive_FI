import React, { useEffect, useState } from "react";
import LiveMap from "./LiveMap.jsx";
import { isCoordinates } from "./rideLocations.js";
import RiderAccount, { saveCompletedRide } from "./RiderAccount.jsx";
import ActiveTrip, { useSharedRide } from "./ActiveTrip.jsx";
import RiderDriverList from "./RiderDriverList.jsx";
import {
  advanceTrip,
  cancelRide,
  publishRideRequest,
  rateRide,
  readRide,
  respondToCounter,
  selectListedDriver,
} from "./rideRequests.js";
import "./FarePage.css";
import "./App.css";

export default function App({ onLogout }) {
  const [destination, setDestination] = useState("");
  const [page, setPage] = useState("home");
  const [fare, setFare] = useState(12);
  const [searchText, setSearchText] = useState("");
  const [ride, trackRide] = useSharedRide("rider");
  const [tripError, setTripError] = useState("");
  const [savingRide, setSavingRide] = useState(false);
  const [riderLocation, setRiderLocation] = useState(null);
  const [pickupOverride, setPickupOverride] = useState(null);
  const [resolvedDestination, setResolvedDestination] = useState(null);
  const [requestError, setRequestError] = useState("");

  useEffect(() => {
    if (!ride?.listedDriver || !["accepted", "inProgress"].includes(ride.status)) {
      return;
    }

    const delay = ride.status === "accepted" ? ride.listedDriver.time * 5000 : 5000;

    const timer = window.setTimeout(async () => {
      try {
        const updated = await advanceTrip(ride.id, ride.driverId, ride.status);
        trackRide(updated);
      } catch {
        const latest = readRide(ride.id);

        if (latest && latest.status !== ride.status) {
          trackRide(latest);
        } else {
          setTripError("Could not advance this trip.");
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [ride, trackRide]);

  async function requestRide() {
    const address = destination.trim();
    if (!address || ride || savingRide) return;

    setRequestError("");
    const pickupCoords = pickupOverride ?? riderLocation;
    if (!isCoordinates(pickupCoords)) {
      setRequestError("Allow location access or tap the map to set your pickup.");
      return;
    }
    if (resolvedDestination?.query !== address || !isCoordinates(resolvedDestination.point)) {
      setRequestError("Wait for the destination pin. If it does not appear, go back and enter a more specific destination.");
      return;
    }

    setSavingRide(true);

    try {
      const response = await fetch("/api/rides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rider: "A rider",
          pickup: pickupOverride ? "Pinned pickup" : "Current location",
          pickupCoords,
          dropoffCoords: resolvedDestination.point,
          destination: address,
          fare,
        }),
      });

      const savedRide = await response.json();

      if (!response.ok || !savedRide?._id) {
        throw new Error(savedRide?.error || "Could not save the ride.");
      }

      trackRide(publishRideRequest({
        id: savedRide._id,
        pickup: savedRide.pickup,
        pickupCoords: savedRide.pickupCoords,
        dropoffCoords: savedRide.dropoffCoords,
        destination: address,
        fare,
      }));
    } catch {
      setRequestError("Could not save the ride. Check that the API terminal is running.");
    } finally {
      setSavingRide(false);
    }
  }

  async function updateRide(action) {
    setTripError("");

    try {
      trackRide(await action());
    } catch (error) {
      setTripError(error.message);
    }
  }

  async function finishRide(rating) {
    setTripError("");

    try {
      if (ride.status === "completed") {
        const ratedRide = await rateRide(ride.id, rating);
        saveCompletedRide({
          id: ride.id,
          date: new Date(ride.completedAt).toISOString(),
          destination: ride.destination,
          driver: ride.listedDriver?.name || "DriveFI driver",
          car: ride.listedDriver?.car || "Vehicle details unavailable",
          fare: ride.agreedFare,
          rating: ratedRide.rating,
        });
      }

      trackRide(null);
      setDestination("");
      setSearchText("");
      setPickupOverride(null);
      setResolvedDestination(null);
      setRequestError("");
      setPage("home");
    } catch {
      setTripError("Could not save the ride. Please try again.");
    }
  }

  if (ride?.status === "declined") {
    return (
        <RiderDriverList
            ride={ride}
            error={tripError}
            onChoose={(name) => updateRide(() => selectListedDriver(ride.id, name))}
            onCancel={() => updateRide(() => cancelRide(ride.id))}
        />
    );
  }

  if (ride) {
    return (
        <ActiveTrip
            key={ride.id}
            ride={ride}
            role="rider"
            error={tripError}
            onAnswer={(accept) => updateRide(() => respondToCounter(ride.id, accept))}
            onCancel={() => updateRide(() => cancelRide(ride.id))}
            onDone={finishRide}
        />
    );
  }

  return (
      <div className="page">
        <div className="header">
          <div className="logo">
            <h2>DriveFI<span className="green">.</span></h2>
          </div>

          <div className="steps">
            <div className={"step" + (page === "home" ? " active" : "")}>
              <span className="num">01</span> Your route
            </div>
            <div className={"step" + (page === "fare" ? " active" : "")}>
              <span className="num">02</span> Your fare
            </div>
          </div>
        </div>

        <div className="map">
          <LiveMap
              searchText={searchText}
              pickupOverride={pickupOverride}
              onLocationResolved={setRiderLocation}
              onDestinationResolved={setResolvedDestination}
              onPickupSelected={page === "fare" && !savingRide ? setPickupOverride : undefined}
          />
          <RiderAccount onLogout={onLogout} />

          {page === "home" ? (
              <div className="card">
                <h1>Where to?</h1>

                <input
                    type="text"
                    placeholder="Enter destination"
                    value={destination}
                    onChange={(event) => setDestination(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") setSearchText(destination.trim());
                    }}
                />

                <div className="place">
                  <span className="place-dot lime" />
                  <div>
                    <p className="label">Home</p>
                    <p className="address">karamalmi</p>
                  </div>
                </div>

                <button
                    type="button"
                    className="offer"
                    onClick={() => {
                      if (!destination.trim()) return;
                      setSearchText(destination.trim());
                      setPage("fare");
                    }}
                >
                  Offer your fare
                </button>
              </div>
          ) : (
              <div className="card">
                <h1>Offer your fare</h1>

                <div className="fare-box">
                  <span className="fare-dot fare-lime" />
                  <div>
                    <p className="fare-label">Pickup</p>
                    <p className="fare-value">{pickupOverride ? "Pinned pickup" : "Current location"}</p>
                    <p className="fare-label">Tap the map to change the pickup.</p>
                    {pickupOverride && riderLocation && (
                      <button type="button" className="pickup-reset" onClick={() => setPickupOverride(null)}>
                        Use my location
                      </button>
                    )}
                  </div>
                </div>

                <div className="fare-box">
                  <span className="fare-dot fare-black" />
                  <div>
                    <p className="fare-label">Destination</p>
                    <p className="fare-value">{destination}</p>
                  </div>
                </div>

                <div className="fare-box fare-money-box">
                  <button
                      type="button"
                      className="fare-round fare-minus"
                      aria-label="Lower fare by one euro"
                      onClick={() => setFare((current) => Math.max(1, current - 1))}
                  >
                    −
                  </button>

                  <div className="fare-middle">
                    <p className="fare-price">€ {fare.toFixed(2)}</p>
                  </div>

                  <button
                      type="button"
                      className="fare-round fare-plus"
                      aria-label="Raise fare by one euro"
                      onClick={() => setFare((current) => current + 1)}
                  >
                    +
                  </button>
                </div>

                <div className="fare-box">
                  <span className="fare-dot fare-grey" />
                  <div>
                    <p className="fare-label">Payment</p>
                    <p className="fare-value">Cash</p>
                  </div>
                </div>

                {requestError && <p role="alert">{requestError}</p>}
                <button
                    type="button"
                    className="fare-find"
                    onClick={requestRide}
                    disabled={savingRide}
                >
                  {savingRide ? "Saving ride…" : "Find a driver"}
                </button>

                <button
                    type="button"
                    className="offer"
                    style={{ marginTop: "10px", background: "#f2f2f5" }}
                    onClick={() => {
                      setRequestError("");
                      setSearchText("");
                      setResolvedDestination(null);
                      setPage("home");
                    }}
                >
                  Back
                </button>
              </div>
          )}
        </div>
      </div>
  );
}