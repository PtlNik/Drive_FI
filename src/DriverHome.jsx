import React, { useEffect, useState } from "react";
import LiveMap from "./LiveMap.jsx";
import DriverRequests from "./DriverRequests.jsx";
import DriverRecords from "./DriverRecords.jsx";
import ActiveTrip, { useSharedRide } from "./ActiveTrip.jsx";
import {
    acceptRide,
    advanceTrip,
    cancelRide,
    counterRide,
    declineRide,
    readRideRequests,
    REQUEST_PREFIX,
} from "./rideRequests.js";
import "./DriverHome.css";

export default function DriverHome({ onLogout }) {
    const [ride, trackRide] = useSharedRide("driver");
    const [driverId] = useState(() =>
        localStorage.getItem("drivefi.driver.id") || ride?.driverId || crypto.randomUUID()
    );
    const [recordsPage, setRecordsPage] = useState(null);

    useEffect(() => {
        localStorage.setItem("drivefi.driver.id", driverId);
    }, [driverId]);
    const [online, setOnline] = useState(Boolean(ride));
    const [showRequests, setShowRequests] = useState(false);
    const [requests, setRequests] = useState([]);
    const [error, setError] = useState("");

    useEffect(() => {
        function refresh(event) {
            if (event && event.key !== null && !event.key.startsWith(REQUEST_PREFIX)) {
                return;
            }

            try {
                setRequests(readRideRequests());
            } catch {
                setError("Could not load ride requests.");
            }
        }

        window.addEventListener("storage", refresh);
        refresh();
        return () => window.removeEventListener("storage", refresh);
    }, []);

    async function updateRide(action) {
        setError("");

        try {
            trackRide(await action());
            setRequests(readRideRequests());
        } catch (failure) {
            setError(failure.message);
        }
    }

    async function declineRequest(request) {
        setError("");

        try {
            await declineRide(request.id);
            setRequests(readRideRequests());
        } catch (failure) {
            setError(failure.message);
        }
    }

    if (ride?.driverId === driverId && ride.status !== "pending") {
        return (
            <ActiveTrip
                key={ride.id}
                ride={ride}
                role="driver"
                error={error}
                onAdvance={(status) => updateRide(() => advanceTrip(ride.id, driverId, status))}
                onCancel={() => updateRide(() => cancelRide(ride.id, driverId))}
                onDone={() => {
                    trackRide(null);
                    setShowRequests(false);
                }}
            />
        );
    }

    if (recordsPage) {
        return <DriverRecords
            mode={recordsPage}
            driverId={driverId}
            onBack={() => setRecordsPage(null)}
            onSwitch={() => setRecordsPage(recordsPage === "earnings" ? "history" : "earnings")}
        />;
    }

    if (showRequests) {
        return (
            <DriverRequests
                request={requests[0]}
                error={error}
                onAccept={(request) => updateRide(() => acceptRide(request.id, driverId))}
                onCounter={(request, fare) => updateRide(() => counterRide(request.id, driverId, fare))}
                onDecline={declineRequest}
                onBack={() => setShowRequests(false)}
            />
        );
    }

    return (
        <main className="dh-page">
            <header className="dh-header">
                <div className="dh-brand">DriveFI<span>.</span></div>
                <span className="dh-role">Driver</span>
                <button type="button" className="dh-logout" onClick={onLogout}>
                    Log out
                </button>
            </header>

            <section className="dh-map" aria-label="Driver location map">
                <LiveMap searchText="" />
            </section>

            <section className="dh-panel">
                <h1>{online ? "You’re online" : "You’re offline"}</h1>

                {online && (
                    <button type="button" className="dh-toggle" onClick={() => setShowRequests(true)}>
                        View ride requests
                    </button>
                )}

                <button
                    type="button"
                    className={online ? "dr-secondary" : "dh-toggle"}
                    onClick={() => setOnline((current) => !current)}
                >
                    {online ? "Go offline" : "Go online"}
                </button>
                <nav className="driver-record-links" aria-label="Driver records">
                    <button type="button" className="dr-secondary" onClick={() => setRecordsPage("earnings")}>
                        Earnings
                    </button>
                    <button type="button" className="dr-secondary" onClick={() => setRecordsPage("history")}>
                        Ride history
                    </button>
                </nav>
            </section>
        </main>
    );
}