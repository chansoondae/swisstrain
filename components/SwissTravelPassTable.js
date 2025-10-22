"use client";

import { useEffect, useMemo, useState } from "react";

function formatDuration(duration, unit) {
  return `${duration} ${unit}`;
}

function formatValidity(price) {
  if (!price.validity) {
    return "—";
  }
  return `${price.validity} ${price.validity_unit ?? "days"}`;
}

function PassCard({ pass, formatter }) {
  return (
    <section className="grid gap-4 rounded-2xl border border-nightBlue/10 bg-white px-6 py-6 shadow-sm">
      <header className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-swissRed/80">
          {pass.type === "consecutive" ? "Consecutive" : "Flex"} pass
        </p>
        <h2 className="text-2xl font-semibold text-nightBlue">{pass.name_en}</h2>
        <p className="text-sm text-nightBlue/70">{pass.description}</p>
      </header>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="bg-alpineGray text-[10px] uppercase tracking-[0.35em] text-nightBlue/60">
              <th className="border border-nightBlue/10 px-3 py-2 text-left">Duration</th>
              <th className="border border-nightBlue/10 px-3 py-2 text-left">
                Validity
              </th>
              <th className="border border-nightBlue/10 px-3 py-2 text-left">Class</th>
              <th className="border border-nightBlue/10 px-3 py-2 text-right">Adult</th>
              <th className="border border-nightBlue/10 px-3 py-2 text-right">Youth</th>
            </tr>
          </thead>
          <tbody>
            {pass.prices.map((price) => (
              <tr key={`${price.class}-${price.duration}-${price.validity ?? 0}`}>
                <td className="border border-nightBlue/10 px-3 py-2 text-nightBlue">
                  {formatDuration(price.duration, price.duration_unit)}
                </td>
                <td className="border border-nightBlue/10 px-3 py-2 text-nightBlue/80">
                  {formatValidity(price)}
                </td>
                <td className="border border-nightBlue/10 px-3 py-2 uppercase tracking-[0.3em] text-nightBlue/70">
                  {price.class}
                </td>
                <td className="border border-nightBlue/10 px-3 py-2 text-right font-semibold text-nightBlue">
                  {formatter(price.currency).format(price.adult)}
                </td>
                <td className="border border-nightBlue/10 px-3 py-2 text-right text-nightBlue/80">
                  {formatter(price.currency).format(price.youth)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function SwissTravelPassTable() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState({ state: "loading", message: "Loading Swiss Travel Pass data..." });

  useEffect(() => {
    let mounted = true;
    async function load() {
      setStatus({ state: "loading", message: "Loading Swiss Travel Pass data..." });
      try {
        const response = await fetch("/api/swiss-travel-pass");
        if (!response.ok) {
          throw new Error("Failed to fetch Swiss Travel Pass data.");
        }
        const json = await response.json();
        if (!mounted) {
          return;
        }
        setData(json);
        setStatus({ state: "idle" });
      } catch (error) {
        if (!mounted) {
          return;
        }
        setStatus({
          state: "error",
          message: error?.message ?? "Unable to load Swiss Travel Pass data."
        });
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const metadata = data?.metadata;
  const formatterCache = useMemo(() => {
    const cache = new Map();
    return (currency) => {
      const key = currency || metadata?.currency || "CHF";
      if (!cache.has(key)) {
        cache.set(
          key,
          new Intl.NumberFormat("de-CH", {
            style: "currency",
            currency: key,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          })
        );
      }
      return cache.get(key);
    };
  }, [metadata]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 md:px-6">
      <header className="grid gap-3 text-nightBlue">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-swissRed">
          Swiss Travel Pass
        </p>
        <h1 className="text-3xl font-semibold md:text-4xl">
          Compare Swiss Travel Pass options at a glance.
        </h1>
        <p className="text-sm text-nightBlue/70">
          Review consecutive and flex Swiss Travel Pass prices for adults and youth. Use this
          overview alongside the itinerary planner to choose the best value for your trip.
        </p>
      </header>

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

      {metadata && (
        <section className="grid gap-4 rounded-2xl border border-nightBlue/10 bg-white px-6 py-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-4 text-sm text-nightBlue/70">
            <span className="rounded-full border border-nightBlue/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-nightBlue/60">
              {metadata.year ? `Year ${metadata.year}` : "Latest"}
            </span>
            <span className="rounded-full border border-nightBlue/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-nightBlue/60">
              Currency {metadata.currency}
            </span>
            {metadata.last_updated && (
              <span className="rounded-full border border-nightBlue/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-nightBlue/60">
                Updated {metadata.last_updated}
              </span>
            )}
          </div>
          {metadata.notes && (
            <p className="text-sm text-nightBlue/80">{metadata.notes}</p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {Array.isArray(metadata.features) && metadata.features.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue/50">
                  Key features
                </h3>
                <ul className="mt-2 grid gap-2 text-sm text-nightBlue/70">
                  {metadata.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span className="mt-1 h-2 w-2 rounded-full bg-swissRed" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(metadata.excluded_routes) && metadata.excluded_routes.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-nightBlue/50">
                  Not fully covered
                </h3>
                <ul className="mt-2 grid gap-2 text-sm text-nightBlue/70">
                  {metadata.excluded_routes.map((route) => (
                    <li key={route} className="flex items-start gap-2">
                      <span className="mt-1 h-2 w-2 rounded-full bg-nightBlue/40" />
                      <span>{route}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="grid gap-6">
        {data?.passes?.map((pass) => (
          <PassCard key={pass.type} pass={pass} formatter={formatterCache} />
        ))}
      </div>
    </div>
  );
}
