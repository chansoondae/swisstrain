let passCache = null;
let priceMap = null;
let metadataCache = null;
let lastLoaded = 0;
let latestYear = null;

const CACHE_TTL_MS = 1000 * 60 * 5;

function normalize(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function makeKey(passType, duration, passClass, validityDays, year) {
  return [
    normalize(passType),
    toNumber(duration),
    normalize(passClass),
    toNumber(validityDays),
    toNumber(year)
  ].join("::");
}

function formatPriceRow(row, currencyFallback, yearFallback) {
  const validity = toNumber(row.validity_days ?? 0);
  const price = {
    duration: toNumber(row.duration),
    duration_unit: row.duration_unit ?? "days",
    class: row.class,
    adult: Number(row.adult),
    youth: Number(row.youth)
  };

  if (validity > 0) {
    price.validity = validity;
    if (row.validity_unit) {
      price.validity_unit = row.validity_unit;
    }
  }

  if (row.currency ?? currencyFallback) {
    price.currency = row.currency ?? currencyFallback;
  }

  const year = row.year ?? yearFallback;
  if (year) {
    price.year = year;
  }

  return price;
}

function cloneMetadata(metadata) {
  if (!metadata) {
    return null;
  }
  return {
    year: metadata.year ?? null,
    currency: metadata.currency ?? null,
    notes: metadata.notes ?? null,
    last_updated: metadata.last_updated ?? null,
    features: Array.isArray(metadata.features) ? [...metadata.features] : [],
    excluded_routes: Array.isArray(metadata.excluded_routes)
      ? [...metadata.excluded_routes]
      : []
  };
}

async function ensureCache(supabase) {
  const cacheStale = !passCache || Date.now() - lastLoaded > CACHE_TTL_MS;

  if (!cacheStale) {
    return;
  }

  const { data: priceRows, error: priceError } = await supabase
    .from("swiss_travel_pass_prices")
    .select("*")
    .order("pass_type", { ascending: true })
    .order("duration", { ascending: true })
    .order("class", { ascending: true });

  if (priceError) {
    throw new Error(priceError.message);
  }

  const { data: metadataRows, error: metadataError } = await supabase
    .from("swiss_travel_pass_metadata")
    .select("*")
    .order("year", { ascending: false })
    .limit(1);

  if (metadataError) {
    throw new Error(metadataError.message);
  }

  metadataCache = metadataRows?.[0] ?? null;
  latestYear =
    priceRows.reduce((acc, row) => {
      const yearValue = toNumber(row.year, null);
      if (yearValue && yearValue > acc) {
        return yearValue;
      }
      return acc;
    }, metadataCache?.year ?? 0) || null;

  const passesByType = new Map();
  priceMap = new Map();

  for (const row of priceRows) {
    const currency = row.currency ?? metadataCache?.currency ?? "CHF";
    const year = row.year ?? metadataCache?.year ?? latestYear;
    const passType = row.pass_type;

    if (!passesByType.has(passType)) {
      passesByType.set(passType, {
        type: passType,
        name_en: row.pass_name_en,
        name_kr: row.pass_name_kr,
        description: row.description,
        prices: []
      });
    }

    const passEntry = passesByType.get(passType);
    const price = formatPriceRow(row, currency, year);
    passEntry.prices.push(price);

    priceMap.set(
      makeKey(passType, row.duration, row.class, row.validity_days, row.year ?? latestYear ?? 0),
      {
        type: passType,
        name_en: row.pass_name_en,
        name_kr: row.pass_name_kr,
        description: row.description,
        duration: price.duration,
        duration_unit: price.duration_unit,
        class: price.class,
        adult: price.adult,
        youth: price.youth,
        validity: price.validity ?? null,
        validity_unit: price.validity_unit ?? null,
        currency: price.currency,
        year: price.year ?? null
      }
    );
  }

  passCache = Array.from(passesByType.values()).map((pass) => ({
    ...pass,
    prices: pass.prices.sort((a, b) => {
      const durationDiff = a.duration - b.duration;
      if (durationDiff !== 0) {
        return durationDiff;
      }
      if (a.class && b.class) {
        return a.class.localeCompare(b.class);
      }
      return 0;
    })
  }));

  lastLoaded = Date.now();
}

export async function getAllSwissTravelPassData(supabase) {
  await ensureCache(supabase);
  return {
    passes: passCache
      ? passCache.map((pass) => ({
          type: pass.type,
          name_en: pass.name_en,
          name_kr: pass.name_kr,
          description: pass.description,
          prices: pass.prices.map((price) => ({
            duration: price.duration,
            duration_unit: price.duration_unit,
            class: price.class,
            adult: price.adult,
            youth: price.youth,
            currency: price.currency,
            year: price.year ?? null,
            ...(price.validity
              ? { validity: price.validity, validity_unit: price.validity_unit ?? null }
              : {})
          }))
        }))
      : [],
    metadata: cloneMetadata(metadataCache)
  };
}

export async function getSwissTravelPassPrice(criteria, supabase) {
  await ensureCache(supabase);

  const {
    type,
    duration,
    class: passClass,
    validity,
    year = latestYear ?? metadataCache?.year ?? null
  } = criteria;

  const durationValue = toNumber(duration, NaN);
  const validityValue = toNumber(validity ?? 0);
  const yearValue = toNumber(year ?? 0);

  const key = makeKey(type, durationValue, passClass, validityValue, yearValue);
  let entry = priceMap.get(key);

  if (
    !entry &&
    criteria.year === undefined &&
    yearValue !== (latestYear ?? 0) &&
    latestYear !== null
  ) {
    entry = priceMap.get(
      makeKey(type, durationValue, passClass, validityValue, latestYear)
    );
  }

  if (!entry) {
    return null;
  }

  return {
    type: entry.type,
    name_en: entry.name_en,
    name_kr: entry.name_kr,
    description: entry.description,
    duration: entry.duration,
    duration_unit: entry.duration_unit,
    class: entry.class,
    adult: entry.adult,
    youth: entry.youth,
    ...(entry.validity
      ? { validity: entry.validity, validity_unit: entry.validity_unit ?? null }
      : {}),
    currency: entry.currency ?? metadataCache?.currency ?? "CHF",
    year: entry.year ?? latestYear ?? metadataCache?.year ?? null,
    metadata: cloneMetadata(metadataCache)
  };
}

export function invalidateSwissTravelPassCache() {
  passCache = null;
  priceMap = null;
  metadataCache = null;
  latestYear = null;
  lastLoaded = 0;
}
