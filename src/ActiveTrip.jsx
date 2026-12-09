import React, { useCallback, useEffect, useState } from "react";
import LiveMap from "./LiveMap.jsx";
import DriverRideMap from "./DriverRideMap.jsx";
import { readRide, REQUEST_PREFIX } from "./rideRequests.js";
import "./DriverHome.css";

const titles = {
    pending: { rider: "Looking for a driver" },
    countered: { rider: "Driver sent a counter offer", driver: "Waiting for the rider" },
    accepted: { rider: "Driver accepted your ride", driver: "Head to the pickup" },
    inProgress: { rider: "Trip in progress", driver: "Trip in progress" },
    completed: { rider: "Trip completed", driver: "Trip completed" },
    cancelled: { rider: "Trip cancelled", driver: "Trip cancelled" },
};

export function useSharedRide(role) {
    const selectionKey = "drivefi.current-ride." + role;

    const [ride, setRide] = useState(() => {
        try {
            const saved = readRide(sessionStorage.getItem(selectionKey));
            return role === "driver" && saved?.status === "pending" ? null : saved;
        } catch {
            return null;
        }
    });

    const id = ride?.id;

    useEffect(() => {
        if (!id) return;

        function syncRide(event) {
            if (event && event.key !== null && event.key !== REQUEST_PREFIX + id) {
                return;
            }

            const latest = readRide(id);

            if (role === "driver" && latest?.status === "pending") {
                sessionStorage.removeItem(selectionKey);
                setRide(null);
                return;
            }

            setRide(latest);
        }

        window.addEventListener("storage", syncRide);
        syncRide();
        return () => window.removeEventListener("storage", syncRide);
    }, [id, role, selectionKey]);

    const trackRide = useCallback((nextRide) => {
        if (nextRide) {
            sessionStorage.setItem(selectionKey, nextRide.id);
        } else {
            sessionStorage.removeItem(selectionKey);
        }

        setRide(nextRide);
    }, [selectionKey]);

    return [ride, trackRide];
}

export default function ActiveTrip({
                                       ride,
                                       role,
                                       onAdvance,
                                       onCancel,
                                       onAnswer,
                                       onDone,
                                       error,
                                   }) {
    const [stars, setStars] = useState(ride.rating ?? 0);
    const [savingRating, setSavingRating] = useState(false);
    const isDriver = role === "driver";
    const status = ride.status;
    const isActive = status === "accepted" || status === "inProgress";
    const isFinished = status === "completed" || status === "cancelled";
    const canCancel = ["pending", "countered", "accepted"].includes(status);
    const price = ride.agreedFare ?? ride.fare;

    const isRiderReview = status === "completed" && !isDriver;

    async function finishRating(rating) {
        if (savingRating) return;

        setSavingRating(true);
        try {
            await onDone(rating);
        } finally {
            setSavingRating(false);
        }
    }


    return (
        <main
            className="dh-page"
            style={{
                height: "auto",
                minHeight: "100dvh",
                gridTemplateRows: "auto minmax(180px, 1fr) auto",
            }}
        >
            <header className="dh-header">
                <div className="dh-brand">DriveFI<span>.</span></div>
                <span className="dh-role">{isDriver ? "Driver" : "Rider"}</span>
            </header>

            <section className="dh-map" aria-label="Trip map">
                {isDriver ? <DriverRideMap ride={ride} />
                    : <LiveMap searchText={ride.destination} pickupOverride={ride.pickupCoords} />}
            </section>

            <section className="dh-panel" aria-label="Ride details">
                <h1>{isActive ? "Active trip" : titles[status][role]}</h1>

                {ride.listedDriver && (
                    <p>{ride.listedDriver.name} · {ride.listedDriver.car}</p>
                )}

                {isActive && (
                    <p role="status">
                        {status === "accepted" && ride.listedDriver
                            ? "Your selected driver is on the way"
                            : titles[status][role]}
                    </p>
                )}

                <dl className={isRiderReview ? "dr-details trip-summary" : "dr-details"}>
                    <div>
                        <dt>Pickup</dt>
                        <dd>{ride.pickup}</dd>
                    </div>
                    <div>
                        <dt>Destination</dt>
                        <dd>{ride.destination}</dd>
                    </div>
                    <div>
                        <dt>{ride.agreedFare == null ? "Offered fare" : "Agreed fare"}</dt>
                        <dd>€{price.toFixed(2)} · Cash</dd>
                    </div>
                </dl>

                {error && <p role="alert">{error}</p>}

                {status === "countered" && (
                    <>
                        <p>Counter offer: <strong>€{ride.counterFare.toFixed(2)}</strong></p>

                        {!isDriver && (
                            <>
                                <button type="button" className="dh-toggle" onClick={() => onAnswer(true)}>
                                    Accept counter offer
                                </button>
                                <button type="button" className="dr-secondary" onClick={() => onAnswer(false)}>
                                    Decline counter offer
                                </button>
                            </>
                        )}
                    </>
                )}

                {isDriver && isActive && (
                    <button type="button" className="dh-toggle" onClick={() => onAdvance(status)}>
                        {status === "accepted" ? "Start trip" : "Complete trip"}
                    </button>
                )}

                {canCancel && (
                    <button type="button" className="dr-secondary" onClick={onCancel}>
                        {status === "accepted" ? "Cancel trip" : "Cancel request"}
                    </button>
                )}

                {isRiderReview ? (
                    <form
                        className="trip-rating"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (stars) void finishRating(stars);
                        }}
                    >
                        <fieldset disabled={savingRating}>
                            <legend>Rate your driver</legend>
                            <div className="trip-rating-stars">
                                {[1, 2, 3, 4, 5].map((rating) => (
                                    <label key={rating}>
                                        <input
                                            type="radio"
                                            name="trip-rating"
                                            value={rating}
                                            checked={stars === rating}
                                            onChange={() => setStars(rating)}
                                            aria-label={rating === 1 ? "1 star" : rating + " stars"}
                                        />
                                        <span aria-hidden="true">{rating <= stars ? "★" : "☆"}</span>
                                    </label>
                                ))}
                            </div>
                            <p className="trip-rating-count" aria-live="polite">
                                {stars ? stars + " out of 5 stars" : "Choose 1 to 5 stars"}
                            </p>
                        </fieldset>
                        <button type="submit" className="dh-toggle" disabled={!stars || savingRating}>
                            {savingRating ? "Saving…" : "Submit rating"}
                        </button>
                        <button
                            type="button"
                            className="trip-rating-skip"
                            disabled={savingRating}
                            onClick={() => void finishRating(null)}
                        >
                            Skip rating
                        </button>
                    </form>
                ) : isFinished && (
                    <button type="button" className="dh-toggle" onClick={() => onDone()}>
                        Back to map
                    </button>
                )}
            </section>
        </main>
    );
}