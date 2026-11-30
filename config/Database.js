import "dotenv/config";
import mongoose from "mongoose";

let connecting = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connecting) return connecting;

  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is not set");
    process.exit(1);
  }

  console.log("Connecting to MongoDB Atlas...");

  connecting = mongoose
    .connect(uri, {
      useNewUrlParser: true,      // fixes the URL string parser warning
      useUnifiedTopology: true,   // fixes the Server Discovery warning
      useCreateIndex: true,       // fixes the ensureIndex warning
      serverSelectionTimeoutMS: 10000, // fail fast instead of hanging
      socketTimeoutMS: 45000,
      poolSize: 10,               // Mongoose 5 uses poolSize, not maxPoolSize
    })
    .then(() => {
      console.log("MongoDB Atlas connected");
      return mongoose.connection;
    })
    .catch((err) => {
      connecting = null;
      console.error("MongoDB Connection Failed:", err.message);
      process.exit(1);
    });

  return connecting;
}

// Kapag naputol ang connection (hal. matagal na idle), i-reset para makapag-reconnect
mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected. Mongoose will try to reconnect...");
  connecting = null;
});

mongoose.connection.on("reconnected", () => {
  console.log("MongoDB reconnected");
});

mongoose.connection.on("error", (err) => {
  console.error("MongoDB error:", err.message);
});

export default connectDB;