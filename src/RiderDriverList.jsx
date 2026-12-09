import React from "react";
import { listedDrivers, listedFare } from "./rideRequests.js";
import "./DriverHome.css";

export default function RiderDriverList({ ride, onChoose, onCancel, error }) {
    return (
        <main className="dr-page">
            <header className="dh-header">
                <div className="dh-brand">DriveFI<span>.</span></div>
                <span className="dh-role">Rider</span>
            </header>

            <section className="dr-card">
                <h1>Choose another driver</h1>
                <p className="ride-small">
                    To {ride.destination} · Your offer €{ride.fare.toFixed(2)}
                </p>

                {error && <p role="alert">{error}</p>}

                {listedDrivers.map((driver) => (
                    <div className="ride-driver" key={driver.name}>
                        <div className="ride-avatar" aria-hidden="true">{driver.letter}</div>

                        <div className="ride-info">
                            <p className="ride-name">{driver.name}</p>
                            <p className="ride-small">★ {driver.rating} · {driver.car}</p>
                            <p className="ride-time">{driver.time} min away</p>
                        </div>

                        <div className="ride-right">
                            <p className="ride-price">€{listedFare(ride, driver).toFixed(2)}</p>
                            <button
                                type="button"
                                className="ride-accept"
                                aria-label={`Accept ${driver.name}`}
                                onClick={() => onChoose(driver.name)}
                            >
                                Accept
                            </button>
                        </div>
                    </div>
                ))}

                <button type="button" className="dr-secondary" onClick={onCancel}>
                    Cancel request
                </button>
            </section>
        </main>
    );
}