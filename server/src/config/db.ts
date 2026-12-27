import "./env.js";
import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;

/**
 * One-time migration for databases created before two user fields were renamed:
 * preferredLanguege -> preferredLanguage, isPayed -> isPaid.
 * Safe to run on every start: it only touches documents that still have the old names.
 */
const migrateRenamedUserFields = async () => {
  const users = mongoose.connection.collection("users");
  await users.updateMany(
    { preferredLanguege: { $exists: true } },
    { $rename: { preferredLanguege: "preferredLanguage" } }
  );
  await users.updateMany(
    { isPayed: { $exists: true } },
    { $rename: { isPayed: "isPaid" } }
  );
};

/**
 * Connect to MongoDB database
 * Exits process if connection fails or URI is missing
 */
export const connectDB = async () => {
  if (!MONGO_URI) {
    console.error("Mongo URI not defined in .env");
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB connected");
    await migrateRenamedUserFields();
  } catch (err) {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  }
};
