import { getRideChanges } from "./rideTransitions.js";
export { listedDrivers, listedFare } from "./rideTransitions.js";

export const REQUEST_PREFIX = "drivefi.request.";

export function readRide(id) {
    if (!id) return null;

    const raw = localStorage.getItem(REQUEST_PREFIX + id);
    if (!raw) return null;

    try {
        const ride = JSON.parse(raw);

        if (
            ride?.id !== id ||
            typeof ride.rider !== "string" ||
            typeof ride.pickup !== "string" ||
            typeof ride.destination !== "string" ||
            !Number.isFinite(ride.fare) ||
            ride.fare <= 0 ||
            !Number.isFinite(ride.createdAt)
        ) {
            return null;
        }

        return { ...ride, status: ride.status || "pending" };
    } catch {
        return null;
    }
}

export function readRideRequests() {
    return Object.keys(localStorage)
        .filter((key) => key.startsWith(REQUEST_PREFIX))
        .map((key) => readRide(key.slice(REQUEST_PREFIX.length)))
        .filter((ride) => ride?.status === "pending")
        .sort((a, b) => a.createdAt - b.createdAt);
}

function saveRide(ride) {
    localStorage.setItem(REQUEST_PREFIX + ride.id, JSON.stringify(ride));
    return ride;
}

export function publishRideRequest({ destination, fare, id = crypto.randomUUID(),
    pickup = "Current location", pickupCoords, dropoffCoords }) {
    return saveRide({
        id,
        rider: "A rider",
        pickup,
        pickupCoords,
        dropoffCoords,
        destination,
        fare,
        createdAt: Date.now(),
        status: "pending",
    });
}

function changeRide(id, command) {
    async function update() {
        const ride = readRide(id);

        if (!ride) {
            throw new Error("This ride is no longer available.");
        }

        // MongoDB rides use 24-character IDs. Older local rides use UUIDs.
        if (/^[a-f0-9]{24}$/i.test(id)) {
            let response;
            let body;

            try {
                response = await fetch(`/api/rides/${id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(command),
                });

                body = await response.json();
            } catch {
                throw new Error("Could not reach the rides API. Check the API terminal and try again.");
            }

            if (!response.ok) {
                throw new Error(body.error || "Could not update the ride.");
            }

            return saveRide({
                ...body,
                id: body._id,
                createdAt: new Date(body.createdAt).getTime(),
            });
        }

        const changes = getRideChanges(ride, command);

        if (!changes) {
            throw new Error("This ride has changed. Check the latest status.");
        }

        return saveRide({ ...ride, ...changes });
    }

    if (navigator.locks) {
        return navigator.locks.request(REQUEST_PREFIX + id, update);
    }

    return update();
}

export function acceptRide(id, driverId) {
    return changeRide(id, { action: "accept", driverId });
}

export function declineRide(id) {
    return changeRide(id, { action: "decline" });
}

export function selectListedDriver(id, name) {
    return changeRide(id, { action: "selectListedDriver", name });
}

export function counterRide(id, driverId, fare) {
    return changeRide(id, { action: "counter", driverId, fare });
}

export function respondToCounter(id, accept) {
    return changeRide(id, { action: "respondToCounter", accept });
}

export function advanceTrip(id, driverId, currentStatus) {
    return changeRide(id, { action: "advance", driverId, currentStatus });
}

export function cancelRide(id, driverId) {
    return changeRide(id, { action: "cancel", driverId });
}

export function rateRide(id, rating) {
    return changeRide(id, { action: "rate", rating });
}
