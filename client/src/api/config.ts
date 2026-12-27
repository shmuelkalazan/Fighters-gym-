/**
 * Centralized API configuration
 * Uses VITE_API_URL from environment, falls back to localhost for development.
 * An empty VITE_API_URL means "same server as the page" (used when the
 * server serves the built client in production).
 */
export const API_URL =
  import.meta.env.VITE_API_URL ?? "http://localhost:3000";
