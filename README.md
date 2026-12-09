# DriveFI

DriveFI is a ride-hailing prototype for Finland where the rider offers a fare and the driver can accept, decline, or suggest a different price. It was built as a full-stack course project to explore what happens from the first ride request to the final rating.

## What you can do

- **Rider:** Choose a destination, set a pickup on the map, and offer a fare in euros. Follow the trip, rate the driver, and review past rides.
- **Driver:** Go online, preview pickup and drop-off on the map, and respond to requests. Start or complete a trip, then check ride history and earnings from completed rides.

## Try a ride

Open the same local app URL in two tabs of the **same browser**. Sign in as **Rider** in one tab and **Driver** in the other. The local demo uses `demo@drivefi.test` and `drivefi123` for both roles.

1. In the Driver tab, select **Go online → View ride requests**.
2. In the Rider tab, enter a destination such as **Kamppi, Helsinki**, set your pickup, and select **Offer your fare → Find a driver**.
3. In the Driver tab, accept the ride or send a counter-offer. After agreeing on a fare, select **Start trip → Complete trip**.
4. Rate the driver in the Rider tab. Then open **Ride history** or **Earnings** in the Driver tab to see the completed trip.

## Run locally

> **Repository status:** GitHub currently contains the frontend source. To run the full app from a fresh clone, add the project’s `package.json`, `package-lock.json`, `vite.config.js`, `.gitignore`, and `server/` source files from the local project. Keep `server/.env` private. Also rename `src/Loginpage.jsx` to `src/LoginPage.jsx` so it matches the import in `src/main.jsx` on Linux and other case-sensitive systems.

With those files in place, use **Node.js 26** (the local project was tested with Node 26.10.0), npm, and a MongoDB Atlas cluster:

```bash
npm install
```

Create `server/.env` with your own Atlas connection string. The API uses the `drivefi` database.

```env
MONGODB_URI="mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/"
```

Start the API in one terminal:

```bash
node --env-file=server/.env server/api.mjs
```

Start the frontend in another:

```bash
npm run dev
```

Open the URL Vite prints. The API listens locally on port `3001`, and you can check saved rides at [http://127.0.0.1:3001/api/rides](http://127.0.0.1:3001/api/rides).

## How it works

The interface uses **React and Vite**. The **Node.js API** uses **Mongoose** to store rides, offers, trip status, coordinates, and ratings in **MongoDB Atlas**. Maps use **Leaflet**, with map data from **OpenStreetMap** and route estimates from **OSRM**.

The prototype uses browser storage to sync the two demo tabs and remember their current rides. Driver earnings are the agreed fares from completed trips. The app does not process payments or provide production account authentication.
