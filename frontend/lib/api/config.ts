/**
 * Base URL of the FastAPI backend. NEXT_PUBLIC_ variables are inlined at build time,
 * so set it in `.env.local` (dev) or the Vercel project settings (prod) before building.
 */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");
