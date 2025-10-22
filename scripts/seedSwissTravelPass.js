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
  await loadEnvFile(".env.local");
  await loadEnvFile(".env");
}

function toPriceRows(passEntry, currency, year) {
  const rows = [];
  const common = {
    pass_type: passEntry.type,
    pass_name_en: passEntry.name_en,
    pass_name_kr: passEntry.name_kr,
    description: passEntry.description,
    currency: currency ?? "CHF",
    year
  };

  for (const price of passEntry.prices ?? []) {
    rows.push({
      ...common,
      duration: Number(price.duration),
      duration_unit: price.duration_unit ?? "days",
      validity_days:
        price.validity !== undefined && price.validity !== null
          ? Number(price.validity)
          : 0,
      validity_unit: price.validity_unit ?? null,
      class: price.class,
      adult: Number(price.adult),
      youth: Number(price.youth)
    });
  }

  return rows;
}

function splitDataset(dataset) {
  const passes = [];
  let metadata = null;

  for (const entry of dataset) {
    if (entry.type === "metadata") {
      metadata = entry;
    } else {
      passes.push(entry);
    }
  }

  return { passes, metadata };
}

async function seedSwissTravelPasses() {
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

  const dataPath = path.join(ROOT_DIR, "data", "SwissTravelPass.json");
  const raw = await fs.readFile(dataPath, "utf-8");
  const dataset = JSON.parse(raw);
  const { passes, metadata } = splitDataset(dataset);

  const currency = metadata?.currency ?? "CHF";
  const year = metadata?.year ?? 0;

  const priceRows = passes.flatMap((passEntry) =>
    toPriceRows(passEntry, currency, year)
  );

  if (priceRows.length === 0) {
    throw new Error("No Swiss Travel Pass price rows found in the dataset.");
  }

  const { error: priceError } = await client
    .from("swiss_travel_pass_prices")
    .upsert(priceRows, {
      onConflict: "pass_type,class,duration,validity_days,year"
    });

  if (priceError) {
    throw priceError;
  }

  if (metadata) {
    const metadataRow = {
      year: metadata.year ?? 0,
      currency: metadata.currency ?? "CHF",
      notes: metadata.notes ?? null,
      last_updated: metadata.last_updated ?? null,
      features: Array.isArray(metadata.features) ? metadata.features : [],
      excluded_routes: Array.isArray(metadata.excluded_routes)
        ? metadata.excluded_routes
        : []
    };

    const { error: metadataError } = await client
      .from("swiss_travel_pass_metadata")
      .upsert(metadataRow, { onConflict: "year" });

    if (metadataError) {
      throw metadataError;
    }
  }
}

async function main() {
  await loadEnv();
  await seedSwissTravelPasses();
  console.log("Swiss Travel Pass data imported into Supabase.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
