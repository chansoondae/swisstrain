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

export default function FareSearchClient() {
  const [fares, setFares] = useState([]);
  const [departure, setDeparture] = useState("");
  const [arrival, setArrival] = useState("");
  const [status, setStatus] = useState({ state: "idle" });
  const [result, setResult] = useState(null);

  useEffect(() => {
    async function loadFares() {
      setStatus({ state: "loading", message: "Loading fares..." });
      try {
        const response = await fetch("/api/fares");
        if (!response.ok) {
          throw new Error("Failed to load fares");
        }
        const json = await response.json();
        setFares(json.fares ?? []);
        setStatus({ state: "idle" });
      } catch (error) {
        setStatus({ state: "error", message: error.message });
      }
    }
    loadFares();
  }, []);

  const stations = useMemo(() => uniqueStations(fares), [fares]);

  async function handleSearch(event) {
    event.preventDefault();

    if (!departure || !arrival) {
      setStatus({
        state: "error",
        message: "Please choose both departure and arrival stations."
      });
      return;
    }

    setStatus({ state: "loading", message: "Finding the best fare..." });

    try {
      const params = new URLSearchParams({
        departure,
        arrival
      });
      const response = await fetch(`/api/fares?${params.toString()}`);

      if (response.status === 404) {
        setResult(null);
        setStatus({
          state: "error",
          message: "No fare found for the selected stations."
        });
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load fare");
      }

      const json = await response.json();
      setResult(json);
      setStatus({ state: "success", message: "Fare found." });
    } catch (error) {
      setStatus({ state: "error", message: error.message });
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-6 rounded-xl border border-nightBlue/15 bg-alpineGray px-6 py-8 shadow-sm">
        <div>
          <h2 className="text-2xl font-semibold text-nightBlue">
            Point-to-Point Fare Finder
          </h2>
          <p className="mt-1 text-sm text-nightBlue/70">
            Select your stations to reveal precise Swiss Federal Railways fares.
          </p>
        </div>

        <form
          className="grid grid-cols-1 gap-6 md:grid-cols-3"
          onSubmit={handleSearch}
        >
          <div className="col-span-1 md:col-span-1">
            <label
              htmlFor="departure"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70"
            >
              Departure
            </label>
            <input
              list="stations"
              id="departure"
              value={departure}
              onChange={(event) => setDeparture(event.target.value)}
              placeholder="Interlaken Ost"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>

          <div className="col-span-1 md:col-span-1">
            <label
              htmlFor="arrival"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70"
            >
              Arrival
            </label>
            <input
              list="stations"
              id="arrival"
              value={arrival}
              onChange={(event) => setArrival(event.target.value)}
              placeholder="Luzern"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>

          <div className="col-span-1 flex items-end md:col-span-1">
            <button
              type="submit"
              className="w-full rounded-lg bg-swissRed px-5 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-white shadow-md transition hover:bg-nightBlue focus:outline-none focus:ring-4 focus:ring-swissRed/40"
            >
              Calculate
            </button>
          </div>
        </form>

        <datalist id="stations">
          {stations.map((station) => (
            <option key={station} value={station} />
          ))}
        </datalist>

        <div className="rounded-lg border border-nightBlue/10 bg-white px-6 py-5 text-sm shadow-inner">
          {status.state === "loading" && (
            <p className="text-nightBlue/70">{status.message}</p>
          )}
          {status.state === "error" && (
            <p className="text-swissRed">{status.message}</p>
          )}
          {status.state === "idle" && !result && (
            <p className="text-nightBlue/70">
              Switzerland&apos;s network awaits. Choose your route to begin.
            </p>
          )}
          {result && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold text-nightBlue">
                    {result.departure} &rarr; {result.arrival}
                  </h3>
                  <p className="text-xs uppercase tracking-[0.4em] text-nightBlue/40">
                    Duration {result.duration} · Transfers {result.transfer_counts}
                  </p>
                </div>
                <div className="flex gap-4">
                  <div className="rounded-lg border border-nightBlue/10 bg-alpineGray px-4 py-2 text-right">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-nightBlue/40">
                      2nd Class
                    </p>
                    <p className="text-lg font-semibold text-nightBlue">
                      CHF {Number(result.second_class_price).toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-swissRed/20 bg-white px-4 py-2 text-right shadow">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-swissRed/70">
                      1st Class
                    </p>
                    <p className="text-lg font-semibold text-swissRed">
                      CHF {Number(result.first_class_price).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
              {Array.isArray(result.via) && result.via.length > 0 && (
                <div className="rounded-md border border-nightBlue/10 bg-alpineGray px-3 py-2 text-xs uppercase tracking-[0.3em] text-nightBlue/60">
                  Via {result.via.join(" · ")}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      <section className="grid gap-3 rounded-xl border border-nightBlue/10 bg-white px-6 py-6 text-sm shadow-sm">
        <h3 className="text-base font-semibold uppercase tracking-[0.2em] text-nightBlue">
          Need to manage fares?
        </h3>
        <p className="text-nightBlue/70">
          Visit the{" "}
          <a href="/admin" className="font-semibold">
            admin console
          </a>{" "}
          to curate fares, keeping the network precise and up to date.
        </p>
      </section>
    </div>
  );
}
