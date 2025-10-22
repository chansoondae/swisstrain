let fareMap = null;
let lastLoaded = 0;
const CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes

function normalize(value) {
  return value?.trim().toLowerCase() ?? "";
}

function makeKey(departure, arrival) {
  return `${normalize(departure)}::${normalize(arrival)}`;
}

async function ensureCache(supabase) {
  const cacheStale = !fareMap || Date.now() - lastLoaded > CACHE_TTL_MS;

  if (cacheStale) {
    const { data, error } = await supabase
      .from("point_to_point_fares")
      .select("*")
      .order("departure", { ascending: true })
      .order("arrival", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    fareMap = new Map();
    for (const fare of data) {
      fareMap.set(makeKey(fare.departure, fare.arrival), fare);
    }
    lastLoaded = Date.now();
  }
}

export async function getFare(departure, arrival, supabase) {
  await ensureCache(supabase);
  return fareMap.get(makeKey(departure, arrival)) ?? null;
}

export async function getAllFares(supabase) {
  await ensureCache(supabase);
  return Array.from(fareMap.values());
}

export function upsertFare(fare) {
  if (!fareMap) {
    fareMap = new Map();
  }
  fareMap.set(makeKey(fare.departure, fare.arrival), fare);
}

export function removeFare(departure, arrival) {
  if (!fareMap) {
    return;
  }
  fareMap.delete(makeKey(departure, arrival));
}

export function invalidateCache() {
  fareMap = null;
  lastLoaded = 0;
}
