import { createServer } from "node:http";
import mongoose from "mongoose";
import { Ride } from "./save-sample-ride.mjs";
import { getRideChanges } from "../src/rideTransitions.js";
import { isCoordinates } from "../src/rideLocations.js";

function sendJson(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data, null, 2));
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(request) {
  if (request.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
    request.resume();
    throw new RequestError(415, "Send the request as application/json.");
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) {
      request.resume();
      throw new RequestError(413, "Request is too large.");
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "Send valid JSON.");
  }
}

async function createRide(rides, body) {
  const { rider, pickup, destination, fare, pickupCoords, dropoffCoords } = body ?? {};
  const hasPins = pickupCoords !== undefined || dropoffCoords !== undefined;
  if (hasPins && (!isCoordinates(pickupCoords) || !isCoordinates(dropoffCoords))) {
    throw new RequestError(400, "Pickup and drop-off must both have valid map coordinates.");
  }
  if (
    [rider, pickup, destination].some(
      (value) => typeof value !== "string" || !value.trim() || value.length > 200
    ) ||
    !Number.isFinite(fare) || fare < 0.01
  ) {
    throw new RequestError(400, "Enter a rider, pickup, destination, and positive fare.");
  }

  return rides.create({
    rider: rider.trim(),
    pickup: pickup.trim(),
    ...(hasPins ? { pickupCoords, dropoffCoords } : {}),
    destination: destination.trim(),
    fare,
    status: "pending",
  });
}

async function updateRide(rides, id, command) {
  const ride = await rides.findById(id).lean();
  if (!ride) throw new RequestError(404, "Ride not found.");

  const changes = getRideChanges(ride, command);
  if (!changes) throw new RequestError(409, "That action no longer matches the ride's status.");

  const updated = await rides.findOneAndUpdate(
    { _id: ride._id, __v: ride.__v, status: ride.status },
    { $set: changes, $inc: { __v: 1 } },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) throw new RequestError(409, "This ride was updated by someone else.");
  return updated;
}

async function driverRecords(rides, driverId) {
  const [results] = await rides.aggregate([
    { $match: { driverId, status: { $in: ["completed", "cancelled"] } } },
    { $facet: {
      totals: [
        { $match: { status: "completed" } },
        { $group: { _id: null, completedCount: { $sum: 1 },
          totalCents: { $sum: { $round: [{ $multiply: ["$agreedFare", 100] }, 0] } },
        } },
      ],
      rides: [
        { $sort: { updatedAt: -1, _id: -1 } },
        { $limit: 50 },
        { $project: { pickup: 1, destination: 1, status: 1, agreedFare: 1, rating: 1,
          completedAt: 1, updatedAt: 1, createdAt: 1 } },
      ],
    } },
  ]);
  const totals = results?.totals[0];
  return {
    completedCount: totals?.completedCount ?? 0,
    totalCents: totals?.totalCents ?? 0,
    rides: results?.rides ?? [],
  };
}

export function createRideServer(rides = Ride) {
  return createServer(async (request, response) => {
    try {
      if (request.url === "/api/rides") {
        if (request.method === "GET") {
          const list = await rides.find().sort({ createdAt: -1 }).limit(50).lean();
          return sendJson(response, 200, list);
        }
        if (request.method === "POST") {
          return sendJson(response, 201, await createRide(rides, await readJson(request)));
        }

        response.setHeader("Allow", "GET, POST");
        return sendJson(response, 405, { error: "Method not allowed." });
      }

      const driverMatch = /^\/api\/drivers\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/rides$/i.exec(request.url);
      if (driverMatch) {
        if (request.method !== "GET") {
          response.setHeader("Allow", "GET");
          return sendJson(response, 405, { error: "Method not allowed." });
        }
        return sendJson(response, 200, await driverRecords(rides, driverMatch[1]));
      }

      const match = /^\/api\/rides\/([a-f0-9]{24})$/i.exec(request.url);
      if (match) {
        if (request.method !== "PATCH") {
          response.setHeader("Allow", "PATCH");
          return sendJson(response, 405, { error: "Method not allowed." });
        }

        const command = await readJson(request);
        return sendJson(response, 200, await updateRide(rides, match[1], command));
      }

      return sendJson(response, 404, { error: "Route not found." });
    } catch (error) {
      if (error instanceof RequestError) {
        return sendJson(response, error.status, { error: error.message });
      }
      console.error("Ride API error:", error.name);
      return sendJson(response, 500, { error: "Could not process the ride." });
    }
  });
}

async function start() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("Set MONGODB_URI in server/.env first.");
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(uri, { dbName: "drivefi", serverSelectionTimeoutMS: 8000 });
  } catch (error) {
    console.error("Could not connect to MongoDB:", error.name);
    process.exitCode = 1;
    return;
  }

  const server = createRideServer();
  server.on("error", async (error) => {
    console.error("Could not start the API:", error.code || error.name);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
  server.listen(3001, "127.0.0.1", () => {
    console.log("DriveFI API running at http://127.0.0.1:3001/api/rides");
  });
}

if (import.meta.main) await start();
