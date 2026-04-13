import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const localEnvPath = path.resolve(__dirname, "../..", ".env");
const backendEnvPath = path.resolve(__dirname, "../../..", "ArihantShop-Website/backend/.env");

const selectedEnvPath = fs.existsSync(localEnvPath) ? localEnvPath : backendEnvPath;
dotenv.config({ path: selectedEnvPath });

export const envPath = selectedEnvPath;

function parseBoolean(value, fallback) {
	if (value === undefined || value === null || value === "") {
		return fallback;
	}

	const normalized = String(value).trim().toLowerCase();
	return normalized === "1" || normalized === "true" || normalized === "yes";
}

function parseApiKeys() {
	const raw = process.env.MCP_API_KEYS || process.env.MCP_API_KEY || "";
	return raw
		.split(",")
		.map((value) => value.trim())
		.filter(Boolean);
}

export const mongoUri = process.env.MONGO_URI;
export const port = Number(process.env.MCP_PORT || 3000);
export const authRequired = parseBoolean(process.env.MCP_AUTH_REQUIRED, process.env.NODE_ENV === "production");
export const apiKeys = parseApiKeys();
