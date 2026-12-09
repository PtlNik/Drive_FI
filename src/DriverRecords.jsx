import React, { useEffect, useState } from "react";

const euro = new Intl.NumberFormat("en-FI", { style: "currency", currency: "EUR" });
const dateFormat = new Intl.DateTimeFormat("en-FI", { dateStyle: "medium", timeStyle: "short" });

export default function DriverRecords({ mode, driverId, onBack, onSwitch }) {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const earnings = mode === "earnings";

  useEffect(() => {
    const controller = new AbortController();
    setError("");

    async function load() {
      try {
        const response = await fetch("/api/drivers/" + encodeURIComponent(driverId) + "/rides", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load driver records.");
        const payload = await response.json();
        if (!controller.signal.aborted) setRecords(payload);
      } catch {
        if (!controller.signal.aborted) {
          setError("Could not load your rides. Check that the API terminal is running.");
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [driverId, reload]);

  return (
    <main className="dr-page">
      <header className="dh-header">
        <div className="dh-brand">DriveFI<span>.</span></div>
        <span className="dh-role">Driver</span>
        <button type="button" className="dh-logout" onClick={onBack}>Back to map</button>
      </header>

      <section className="dr-card driver-records">
        <h1>{earnings ? "Earnings" : "Ride history"}</h1>
        {error && (
          <>
            <p role="alert">{error}</p>
            <button type="button" className="dr-secondary" onClick={() => setReload((n) => n + 1)}>
              Try again
            </button>
          </>
        )}

        {!records && !error && <p role="status">Loading your rides…</p>}

        {records && (earnings ? (
          <div className="driver-earnings-total">
            <p>Total agreed fares</p>
            <strong>{euro.format(records.totalCents / 100)}</strong>
            <p>{records.completedCount} {records.completedCount === 1 ? "completed trip" : "completed trips"}</p>
          </div>
        ) : (
          <>
            {records.rides.length === 0 && <p>No completed or cancelled trips yet.</p>}
            {records.rides.map((ride) => {
              const date = new Date(ride.completedAt ?? ride.updatedAt ?? ride.createdAt);
              const completed = ride.status === "completed";
              return (
                <article className="driver-record" key={ride._id}>
                  <div className="driver-record-heading">
                    <strong>{ride.destination}</strong>
                    <span>{completed ? "Completed" : "Cancelled"}</span>
                  </div>
                  <p>Pickup: {ride.pickup}</p>
                  <p>{dateFormat.format(date)}{completed && Number.isFinite(ride.agreedFare)
                    ? " · " + euro.format(ride.agreedFare)
                    : ""}</p>
                  {ride.rating && <p>Rider rating: {ride.rating}/5</p>}
                </article>
              );
            })}
          </>
        ))}

        <button type="button" className="dr-secondary" onClick={onSwitch}>
          {earnings ? "View ride history" : "View earnings"}
        </button>
      </section>
    </main>
  );
}
