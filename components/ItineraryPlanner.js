"use client";

import { useEffect, useMemo, useState } from "react";

function uniqueStations(fares) {
  const seen = new Set();
  for (const fare of fares) {
    seen.add(fare.departure);
    seen.add(fare.arrival);
  }
  return Array.from(seen).filter(Boolean).sort((a, b) => a.localeCompare(b));
}

function normalize(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function makeFareKey(departure, arrival) {
  return `${normalize(departure)}::${normalize(arrival)}`;
}

function buildFareMap(fares) {
  const map = new Map();
  for (const fare of fares) {
    map.set(makeFareKey(fare.departure, fare.arrival), fare);
  }
  return map;
}

function createLeg() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    date: "",
    departure: "",
    arrival: ""
  };
}

function daysBetweenInclusive(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffMs = endDate.getTime() - startDate.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

const currencyFormatter = new Intl.NumberFormat("de-CH", {
  style: "currency",
  currency: "CHF",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function computeItinerarySummary(legs, fareMap) {
  const legDetails = [];
  const missingLegs = [];
  let totalSecondClass = 0;
  let totalFirstClass = 0;
  const travelDates = new Set();

  legs.forEach((leg, index) => {
    if (!leg.departure || !leg.arrival) {
      return;
    }

    const key = makeFareKey(leg.departure, leg.arrival);
    const fare = fareMap.get(key);

    if (fare) {
      totalSecondClass += Number(fare.second_class_price);
      totalFirstClass += Number(fare.first_class_price);
      legDetails.push({
        ...leg,
        fare
      });
    } else {
      missingLegs.push({ ...leg, index });
    }

    if (leg.date) {
      travelDates.add(leg.date);
    }
  });

  const sortedDates = Array.from(travelDates).sort();
  const travelDayCount = sortedDates.length;
  const coverageDays =
    travelDayCount > 0 ? daysBetweenInclusive(sortedDates[0], sortedDates.at(-1)) : 0;

  return {
    legDetails,
    missingLegs,
    totalSecondClass,
    totalFirstClass,
    travelDayCount,
    coverageDays,
    startDate: sortedDates[0] ?? null,
    endDate: sortedDates.at(-1) ?? null
  };
}

function coversItinerary(passType, price, summary) {
  if (summary.travelDayCount === 0) {
    return false;
  }

  if (passType === "consecutive") {
    if (!summary.coverageDays) {
      return false;
    }
    return price.duration >= summary.coverageDays;
  }

  if (passType === "flex") {
    const sufficientTravelDays = price.duration >= summary.travelDayCount;
    if (!sufficientTravelDays) {
      return false;
    }

    if (price.validity) {
      return summary.coverageDays <= price.validity;
    }
    return true;
  }

  return false;
}

function computePassRecommendations(summary, swissData, travelClass) {
  if (!swissData || !swissData.passes) {
    return { matches: [], best: null };
  }

  const matches = [];
  for (const pass of swissData.passes) {
    for (const price of pass.prices ?? []) {
      if (price.class !== travelClass) {
        continue;
      }

      if (coversItinerary(pass.type, price, summary)) {
        matches.push({
          passType: pass.type,
          passNameEn: pass.name_en,
          passNameKr: pass.name_kr,
          description: pass.description,
          price
        });
      }
    }
  }

  matches.sort((a, b) => a.price.adult - b.price.adult);
  return {
    matches,
    best: matches[0] ?? null
  };
}

function SummaryCard({ title, children }) {
  return (
    <div className="rounded-xl border border-nightBlue/10 bg-white px-5 py-4 shadow-sm">
      <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue/40">
        {title}
      </h3>
      <div className="mt-2 text-sm text-nightBlue">{children}</div>
    </div>
  );
}

function LegRow({ leg, onChange, onRemove, canRemove }) {
  return (
    <div className="grid grid-cols-1 gap-4 rounded-xl border border-nightBlue/10 bg-white px-4 py-4 shadow-sm md:grid-cols-[150px,1fr,1fr,auto]">
      <div>
        <label
          htmlFor={`date-${leg.id}`}
          className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.3em] text-nightBlue/50"
        >
          Date
        </label>
        <input
          id={`date-${leg.id}`}
          type="date"
          value={leg.date}
          onChange={(event) => onChange({ ...leg, date: event.target.value })}
          className="w-full rounded-lg border border-nightBlue/15 px-3 py-2 text-sm focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/30"
        />
      </div>
      <div>
        <label
          htmlFor={`departure-${leg.id}`}
          className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.3em] text-nightBlue/50"
        >
          Departure
        </label>
        <input
          id={`departure-${leg.id}`}
          list="stations"
          value={leg.departure}
          onChange={(event) => onChange({ ...leg, departure: event.target.value })}
          placeholder="Interlaken Ost"
          className="w-full rounded-lg border border-nightBlue/15 px-3 py-2 text-sm focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/30"
        />
      </div>
      <div>
        <label
          htmlFor={`arrival-${leg.id}`}
          className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.3em] text-nightBlue/50"
        >
          Arrival
        </label>
        <input
          id={`arrival-${leg.id}`}
          list="stations"
          value={leg.arrival}
          onChange={(event) => onChange({ ...leg, arrival: event.target.value })}
          placeholder="Zermatt"
          className="w-full rounded-lg border border-nightBlue/15 px-3 py-2 text-sm focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/30"
        />
      </div>
      <div className="flex items-end">
        <button
          type="button"
          disabled={!canRemove}
          onClick={() => onRemove(leg.id)}
          className="w-full rounded-lg border border-swissRed/30 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-swissRed transition hover:border-swissRed/50 disabled:pointer-events-none disabled:opacity-40"
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export default function ItineraryPlanner() {
  const [fares, setFares] = useState([]);
  const [swissData, setSwissData] = useState(null);
  const [legs, setLegs] = useState([createLeg()]);
  const [travelClass, setTravelClass] = useState("2nd");
  const [status, setStatus] = useState({ state: "loading", message: "Loading data..." });

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      setStatus({ state: "loading", message: "Loading fare and pass data..." });
      try {
        const [faresResponse, passesResponse] = await Promise.all([
          fetch("/api/fares"),
          fetch("/api/swiss-travel-pass")
        ]);

        if (!faresResponse.ok) {
          throw new Error("Failed to load fare dataset");
        }
        if (!passesResponse.ok) {
          throw new Error("Failed to load Swiss Travel Pass data");
        }

        const faresJson = await faresResponse.json();
        const passesJson = await passesResponse.json();

        if (!mounted) {
          return;
        }

        setFares(faresJson.fares ?? []);
        setSwissData(passesJson);
        setStatus({ state: "idle" });
      } catch (error) {
        if (!mounted) {
          return;
        }
        setStatus({
          state: "error",
          message: error?.message ?? "Unable to load fare data."
        });
      }
    }

    loadData();
    return () => {
      mounted = false;
    };
  }, []);

  const fareMap = useMemo(() => buildFareMap(fares), [fares]);
  const stations = useMemo(() => uniqueStations(fares), [fares]);
  const summary = useMemo(
    () => computeItinerarySummary(legs, fareMap),
    [legs, fareMap]
  );
  const { matches, best } = useMemo(
    () => computePassRecommendations(summary, swissData, travelClass === "1st" ? "1st" : "2nd"),
    [summary, swissData, travelClass]
  );

  const effectiveClass = travelClass === "1st" ? "1st" : "2nd";
  const totalPointToPoint =
    effectiveClass === "1st" ? summary.totalFirstClass : summary.totalSecondClass;

  function handleLegChange(updatedLeg) {
    setLegs((current) => current.map((leg) => (leg.id === updatedLeg.id ? updatedLeg : leg)));
  }

  function handleLegRemove(legId) {
    setLegs((current) => (current.length === 1 ? current : current.filter((leg) => leg.id !== legId)));
  }

  function handleAddLeg() {
    setLegs((current) => [...current, createLeg()]);
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 md:px-6">
      <header className="grid gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-swissRed">
          Plan Your Swiss Journey
        </p>
        <h1 className="text-3xl font-semibold text-nightBlue md:text-4xl">
          Build your itinerary and compare Swiss Travel Pass value instantly.
        </h1>
        <p className="text-sm text-nightBlue/70">
          Add each travel leg, pick your class, and we will total point-to-point fares while
          highlighting Swiss Travel Pass options that cover your schedule.
        </p>
      </header>

      <section className="grid gap-6 rounded-2xl border border-nightBlue/10 bg-alpineGray px-5 py-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-nightBlue">
            Travel Legs
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue/50">
              Class
            </span>
            <div className="flex gap-2">
              {["2nd", "1st"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTravelClass(option)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] transition ${
                    travelClass === option
                      ? "bg-swissRed text-white shadow"
                      : "border border-nightBlue/20 bg-white text-nightBlue hover:border-swissRed/40 hover:text-swissRed"
                  }`}
                >
                  {option} Class
                </button>
              ))}
            </div>
          </div>
        </div>

        {status.state === "loading" && (
          <div className="rounded-xl border border-nightBlue/10 bg-white px-5 py-4 text-sm text-nightBlue/70 shadow-inner">
            {status.message}
          </div>
        )}

        {status.state === "error" && (
          <div className="rounded-xl border border-swissRed/30 bg-white px-5 py-4 text-sm text-swissRed shadow-inner">
            {status.message}
          </div>
        )}

        <div className="grid gap-4">
          {legs.map((leg) => (
            <LegRow
              key={leg.id}
              leg={leg}
              onChange={handleLegChange}
              onRemove={handleLegRemove}
              canRemove={legs.length > 1}
            />
          ))}
        </div>
        <datalist id="stations">
          {stations.map((station) => (
            <option key={station} value={station} />
          ))}
        </datalist>

        <button
          type="button"
          onClick={handleAddLeg}
          className="self-start rounded-full border border-nightBlue/20 bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue transition hover:border-swissRed/40 hover:text-swissRed"
        >
          Add Another Leg
        </button>
      </section>

      <section className="grid gap-5 rounded-2xl border border-nightBlue/10 bg-white px-5 py-6 shadow-sm md:grid-cols-2">
        <SummaryCard title="Point-to-Point Total">
          {summary.legDetails.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-semibold text-nightBlue">
                {currencyFormatter.format(totalPointToPoint)}
              </span>
              <span className="text-xs uppercase tracking-[0.3em] text-nightBlue/50">
                {effectiveClass} class · {summary.legDetails.length} leg
                {summary.legDetails.length > 1 ? "s" : ""}
              </span>
            </div>
          ) : (
            <p className="text-nightBlue/70">
              Add departure and arrival stations to calculate totals.
            </p>
          )}
        </SummaryCard>

        <SummaryCard title="Travel Span">
          {summary.travelDayCount > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-semibold text-nightBlue">
                {summary.travelDayCount} travel day{summary.travelDayCount > 1 ? "s" : ""}
              </span>
              <span className="text-xs uppercase tracking-[0.3em] text-nightBlue/50">
                {summary.coverageDays} day coverage · {summary.startDate} → {summary.endDate}
              </span>
            </div>
          ) : (
            <p className="text-nightBlue/70">
              Assign dates to each leg to estimate Swiss Travel Pass coverage.
            </p>
          )}
        </SummaryCard>

        <div className="md:col-span-2">
          <SummaryCard title="Swiss Travel Pass Comparison">
            {summary.travelDayCount === 0 ? (
              <p className="text-nightBlue/70">
                Set travel dates to see Swiss Travel Pass recommendations.
              </p>
            ) : best ? (
              <div className="grid gap-3">
                <div>
                  <p className="text-base font-semibold text-nightBlue">
                    {best.passNameEn} ({best.price.duration}{" "}
                    {best.price.duration_unit})
                  </p>
                  <p className="text-xs uppercase tracking-[0.3em] text-nightBlue/40">
                    {best.passType === "consecutive" ? "Consecutive use" : "Flexible use"} ·{" "}
                    {currencyFormatter.format(best.price.adult)} · {effectiveClass} class
                  </p>
                </div>
                <div className="grid gap-2 rounded-lg border border-nightBlue/10 bg-alpineGray px-4 py-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-nightBlue/60">Swiss Travel Pass</span>
                    <span className="font-semibold text-nightBlue">
                      {currencyFormatter.format(best.price.adult)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-nightBlue/60">Point-to-point</span>
                    <span className="font-semibold text-nightBlue">
                      {currencyFormatter.format(totalPointToPoint)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-nightBlue/10 pt-2">
                    <span className="text-nightBlue/60">Difference</span>
                    <span
                      className={`font-semibold ${
                        totalPointToPoint > best.price.adult ? "text-swissRed" : "text-nightBlue"
                      }`}
                    >
                      {currencyFormatter.format(totalPointToPoint - best.price.adult)}
                    </span>
                  </div>
                </div>
                {matches.length > 1 && (
                  <details className="rounded-lg border border-nightBlue/10 bg-white px-4 py-3 text-sm text-nightBlue/80">
                    <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue/50">
                      View all matching passes
                    </summary>
                    <ul className="mt-3 grid gap-2 text-xs uppercase tracking-[0.2em] text-nightBlue/60">
                      {matches.map((match) => {
                        const typeLabel = match.passType === "consecutive" ? "CONS" : "FLEX";
                        return (
                          <li
                            key={`${match.passType}-${match.price.duration}-${match.price.class}`}
                          >
                            {typeLabel} · {match.price.duration} {match.price.duration_unit} ·{" "}
                            {currencyFormatter.format(match.price.adult)}
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </div>
            ) : (
              <p className="text-nightBlue/70">
                No Swiss Travel Pass covers the current itinerary. Adjust travel dates or select a
                different class to explore options.
              </p>
            )}
          </SummaryCard>
        </div>
      </section>

      {summary.missingLegs.length > 0 && (
        <section className="rounded-2xl border border-swissRed/30 bg-white px-5 py-5 text-sm text-swissRed shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-[0.3em]">
            Missing fares
          </h3>
          <p className="mt-2">
            We could not find fares for the following legs. Check spelling or try swapping departure
            and arrival.
          </p>
          <ul className="mt-3 grid gap-1 text-xs uppercase tracking-[0.3em]">
            {summary.missingLegs.map((leg) => (
              <li key={leg.id}>
                #{leg.index + 1}: {leg.departure || "—"} → {leg.arrival || "—"}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
