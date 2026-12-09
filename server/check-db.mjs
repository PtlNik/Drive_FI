const uri = process.env.MONGODB_URI?.trim();

if (!uri) {
  console.error("Set MONGODB_URI in server/.env first.");
  process.exitCode = 1;
} else {
  let mongoose;

  try {
    ({ default: mongoose } = await import("mongoose"));

    await mongoose.connect(uri, {
      dbName: "drivefi",
      serverSelectionTimeoutMS: 8000,
    });
    await mongoose.connection.db.command({ ping: 1 });

    console.log("Connected to MongoDB (drivefi).");
  } catch (error) {
    if (error.code === "ERR_MODULE_NOT_FOUND") {
      console.error("Mongoose is missing. Run npm install mongoose in the project folder.");
    } else {
      console.error("MongoDB connection failed (" + error.name + ").");
      console.error("Check the connection string, database user, and Atlas IP access list.");
    }
    process.exitCode = 1;
  } finally {
    if (mongoose) await mongoose.disconnect();
  }
}
