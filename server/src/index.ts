import "./config/env.js"; // must stay first: loads .env before other modules read it
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import userRouter from "./routes/userRouter.js";
import lessonRouter from "./routes/lessonsRouter.js";
import branchRouter from "./routes/branchRouter.js";
import adminRouter from "./routes/adminRouter.js";
import { connectDB } from "./config/db.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
connectDB();

// CORS: allowed client origins come from CLIENT_URL in .env (comma-separated)
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

app.use(express.json());

// Serve the built React client (client/dist) when it exists, e.g. after `npm run build`.
// Some page URLs (/lessons, /admin) are also API paths, so a browser page load
// (which asks for text/html) gets the React app, while fetch() calls reach the API.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");
const clientIndex = path.join(clientDist, "index.html");

if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientDist, { index: false }));
  app.use((req, res, next) => {
    if (req.method === "GET" && req.headers.accept?.includes("text/html")) {
      return res.sendFile(clientIndex);
    }
    next();
  });
}

// API routes
app.use("/users", userRouter);
app.use("/lessons", lessonRouter);
app.use("/branches", branchRouter);
app.use("/admin", adminRouter);

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
