import React, { useState } from "react";
import DriverRideMap from "./DriverRideMap.jsx";

const euro = new Intl.NumberFormat("en-FI", {
    style: "currency",
    currency: "EUR",
});

export default function DriverRequests({
                                           request,
                                           onAccept,
                                           onCounter,
                                           onDecline,
                                           onBack,
                                           error,
                                       }) {
    return (
        <main className="dr-page">
            <header className="dh-header">
                <div className="dh-brand">DriveFI<span>.</span></div>
                <span className="dh-role">Driver</span>
                <button type="button" className="dh-logout" onClick={onBack}>
                    Back to map
                </button>
            </header>

            {request && (
                <section className="dh-map driver-request-map" aria-label="Pickup and drop-off map">
                    <DriverRideMap key={request.id} ride={request} />
                </section>
            )}

            <section className={request ? "dr-card driver-request-card" : "dr-card"}>
                {error && <p role="alert">{error}</p>}

                {request ? (
                    <RequestCard
                        key={request.id}
                        request={request}
                        onAccept={onAccept}
                        onCounter={onCounter}
                        onDecline={onDecline}
                    />
                ) : (
                    <>
                        <h1>No ride requests</h1>
                        <button type="button" className="dh-toggle" onClick={onBack}>
                            Return to map
                        </button>
                    </>
                )}
            </section>
        </main>
    );
}

function RequestCard({ request, onAccept, onCounter, onDecline }) {
    const [editing, setEditing] = useState(false);
    const [amount, setAmount] = useState(request.fare.toFixed(2));
    const [message, setMessage] = useState("");

    function sendCounterOffer(event) {
        event.preventDefault();

        const text = amount.trim().replace(",", ".");
        const fare = Number(text);

        if (!/^\d+(?:\.\d{1,2})?$/.test(text) || !Number.isFinite(fare) || fare <= 0) {
            setMessage("Enter a positive fare with up to two decimal places.");
        } else if (fare === request.fare) {
            setMessage("Enter a different fare to make a counter offer.");
        } else {
            setMessage("");
            onCounter(request, fare);
        }
    }

    return (
        <>
            <h1>Incoming ride request</h1>

            <dl className="dr-details">
                <div><dt>Pickup</dt><dd>{request.pickup}</dd></div>
                <div><dt>Destination</dt><dd>{request.destination}</dd></div>
                <div>
                    <dt>Rider’s offer · Cash</dt>
                    <dd className="dr-fare">{euro.format(request.fare)}</dd>
                </div>
            </dl>

            {editing ? (
                <form onSubmit={sendCounterOffer}>
                    <label className="dr-counter-field">
                        Your proposed fare (€)
                        <input
                            type="text"
                            inputMode="decimal"
                            value={amount}
                            onChange={(event) => {
                                setAmount(event.target.value);
                                setMessage("");
                            }}
                            required
                        />
                    </label>

                    {message && <p role="alert">{message}</p>}

                    <button type="submit" className="dh-toggle">Send counter offer</button>
                    <button type="button" className="dr-secondary" onClick={() => setEditing(false)}>
                        Back
                    </button>
                </form>
            ) : (
                <>
                    <button type="button" className="dh-toggle" onClick={() => onAccept(request)}>
                        Accept ride · {euro.format(request.fare)}
                    </button>

                    <button type="button" className="dr-secondary" onClick={() => setEditing(true)}>
                        Counter offer
                    </button>

                    <button type="button" className="dr-secondary" onClick={() => onDecline(request)}>
                        Decline ride
                    </button>
                </>
            )}
        </>
    );
}