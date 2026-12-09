export const listedDrivers = [
    { letter: "D", name: "DR.DOOM", rating: "4.9", car: "Rolls-Royce Ghost", time: 2, offset: 0 },
    { letter: "T", name: "Tony", rating: "4.8", car: "Bentley Continental GT", time: 4, offset: 1 },
    { letter: "L", name: "Loki", rating: "4.7", car: "Jaguar F-Type", time: 6, offset: -0.5 },
];

export function listedFare(ride, driver) {
    return Math.max(0.5, ride.fare + driver.offset);
}

const driverIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function getRideChanges(ride, command) {
    const { action, driverId, fare, name, accept, currentStatus } = command ?? {};

    switch (action) {
        case "accept":
            if (
                ride.status !== "pending" ||
                typeof driverId !== "string" ||
                !driverIdPattern.test(driverId)
            ) return null;

            return { status: "accepted", driverId, agreedFare: ride.fare };

        case "decline":
            return ride.status === "pending" ? { status: "declined" } : null;

        case "selectListedDriver": {
            const driver = listedDrivers.find((item) => item.name === name);
            if (ride.status !== "declined" || !driver) return null;

            return {
                status: "accepted",
                driverId: "listed-driver",
                listedDriver: driver,
                agreedFare: listedFare(ride, driver),
            };
        }

        case "counter":
            if (
                ride.status !== "pending" ||
                typeof driverId !== "string" ||
                !driverIdPattern.test(driverId) ||
                !Number.isFinite(fare) ||
                fare <= 0 ||
                fare === ride.fare
            ) return null;

            return { status: "countered", driverId, counterFare: fare };

        case "respondToCounter":
            if (ride.status !== "countered" || typeof accept !== "boolean") return null;

            return accept
                ? { status: "accepted", agreedFare: ride.counterFare, counterFare: null }
                : { status: "pending", driverId: null, counterFare: null };

        case "advance":
            if (!driverId || ride.status !== currentStatus || ride.driverId !== driverId) {
                return null;
            }

            if (currentStatus === "accepted") return { status: "inProgress" };

            if (currentStatus === "inProgress") {
                return { status: "completed", completedAt: Date.now() };
            }

            return null;

        case "rate": {
            const rating = command.rating;
            if (ride.status !== "completed") return null;
            if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
                return null;
            }
            return { rating };
        }

        case "cancel":
            if (driverId !== undefined && (!driverId || ride.driverId !== driverId)) {
                return null;
            }

            if (!["pending", "countered", "accepted", "declined"].includes(ride.status)) {
                return null;
            }

            return { status: "cancelled" };

        default:
            return null;
    }
}