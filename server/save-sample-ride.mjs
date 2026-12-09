import mongoose from "mongoose";
import { isCoordinates } from "../src/rideLocations.js";

const rideSchema = new mongoose.Schema(
    {
        rider: { type: String, required: true, trim: true },
        pickup: { type: String, required: true, trim: true },
        destination: { type: String, required: true, trim: true },
        fare: {
            type: Number,
            required: true,
            min: 0.01,
            validate: Number.isFinite,
        },
        pickupCoords: { type: [Number], default: undefined, validate: isCoordinates },
        dropoffCoords: { type: [Number], default: undefined, validate: isCoordinates },
        driverId: String,
        agreedFare: { type: Number, min: 0.01, validate: Number.isFinite },
        counterFare: { type: Number, min: 0.01, validate: Number.isFinite },
        completedAt: Number,
        rating: { type: Number, min: 1, max: 5, validate: (value) => value == null || Number.isInteger(value) },
        listedDriver: {
            type: new mongoose.Schema({
                letter: String,
                name: String,
                rating: String,
                car: String,
                time: Number,
                offset: Number,
            }, { _id: false }),
        },
        status: {
            type: String,
            enum: [
                "pending",
                "countered",
                "declined",
                "accepted",
                "inProgress",
                "completed",
                "cancelled",
            ],
            default: "pending",
        },
    },
    { collection: "rides", timestamps: true }
);

rideSchema.index({ driverId: 1, status: 1, updatedAt: -1 });

export const Ride = mongoose.model("Ride", rideSchema);

async function saveSampleRide() {
    const uri = process.env.MONGODB_URI?.trim();

    if (!uri) {
        console.error("Set MONGODB_URI in server/.env first.");
        process.exitCode = 1;
        return;
    }

    try {
        await mongoose.connect(uri, {
            dbName: "drivefi",
            serverSelectionTimeoutMS: 8000,
        });

        // Reuse the same ID so rerunning the script does not add another ride.
        const id = new mongoose.Types.ObjectId("000000000000000000000001");

        await Ride.updateOne(
            { _id: id },
            {
                $setOnInsert: {
                    rider: "Sample rider",
                    pickup: "Metropolia Karamalmi, Espoo",
                    destination: "Mall of Tripla, Helsinki",
                    fare: 12,
                    status: "pending",
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            },
            { upsert: true, runValidators: true, timestamps: false }
        );

        const ride = await Ride.findById(id).lean();
        if (!ride) throw new Error("Ride could not be read back.");

        console.log("Sample ride saved and read from MongoDB.");
        console.log(JSON.stringify(ride, null, 2));
    } catch (error) {
        console.error("MongoDB details:", {
            code: error.code,
            codeName: error.codeName,
            badLogin: /bad auth|authentication failed/i.test(error.message),
        });
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

if (import.meta.main) await saveSampleRide();