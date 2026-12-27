import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

/**
 * Load .env from the project root.
 * Must be the first import in the entry file, so every other module
 * sees the variables when it is loaded.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
