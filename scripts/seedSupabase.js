import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, "..");

function applyEnv(content) {
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex === -1) {
      continue;
    }
    const key = trimmed.slice(0, equalsIndex).trim();
    let value = trimmed.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function loadEnvFile(relativePath) {
  const fullPath = path.join(ROOT_DIR, relativePath);
  try {
    const content = await fs.readFile(fullPath, "utf-8");
    applyEnv(content);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

async function loadEnv() {
  // Prioritize .env.local, then fallback to .env
  await loadEnvFile(".env.local");
  await loadEnvFile(".env");
}

function toFareRow(row) {
  return {
    departure: row.Departure,
    arrival: row.Arrival,
    second_class_price: Number(row["2nd Class Price"]),
    first_class_price: Number(row["1st Class Price"]),
    duration: row.Duration,
    transfer_counts: Number(row["Transfer Counts"]),
    via: Array.isArray(row.Via) ? row.Via : []
  };
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const roleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !roleKey) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running the seeder."
    );
  }

  const client = createClient(url, roleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const dataPath = path.join(__dirname, "..", "data", "Point_to_Point_Fare.json");
  const raw = await fs.readFile(dataPath, "utf-8");
  const fares = JSON.parse(raw).map(toFareRow);
  const uniqueMap = new Map();
  for (const fare of fares) {
    const key = `${fare.departure}::${fare.arrival}`.toLowerCase();
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, fare);
    }
  }
  const dedupedFares = Array.from(uniqueMap.values());

  console.log(
    `Importing ${dedupedFares.length} fares to Supabase${
      dedupedFares.length !== fares.length
        ? ` (deduplicated from ${fares.length})`
        : ""
    }...`
  );

  const batchSize = 500;
  for (let index = 0; index < dedupedFares.length; index += batchSize) {
    const chunk = dedupedFares.slice(index, index + batchSize);
    const { error } = await client
      .from("point_to_point_fares")
      .upsert(chunk, { onConflict: "departure,arrival" });

    if (error) {
      throw error;
    }
    console.log(`Inserted fares ${index + 1}-${index + chunk.length}`);
  }

  console.log("Done.");
}

async function bootstrap() {
  await loadEnv();
  await main();
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
