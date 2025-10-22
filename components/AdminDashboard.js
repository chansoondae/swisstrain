"use client";

import { useEffect, useMemo, useState } from "react";

const emptyFare = {
  id: null,
  departure: "",
  arrival: "",
  second_class_price: "",
  first_class_price: "",
  duration: "",
  transfer_counts: "",
  via: ""
};

function formatVia(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }
  return value ?? "";
}

function parseVia(value) {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function AdminDashboard() {
  const [fares, setFares] = useState([]);
  const [form, setForm] = useState(emptyFare);
  const [status, setStatus] = useState({ state: "idle" });

  useEffect(() => {
    async function loadFares() {
      setStatus({ state: "loading", message: "Syncing with Supabase..." });
      try {
        const res = await fetch("/api/fares");
        if (!res.ok) {
          throw new Error("Failed to load fares");
        }
        const json = await res.json();
        setFares(json.fares ?? []);
        setStatus({ state: "idle" });
      } catch (error) {
        setStatus({ state: "error", message: error.message });
      }
    }
    loadFares();
  }, []);

  const sortedFares = useMemo(() => {
    return [...fares].sort((a, b) => {
      if (a.departure === b.departure) {
        return a.arrival.localeCompare(b.arrival);
      }
      return a.departure.localeCompare(b.departure);
    });
  }, [fares]);

  function handleEdit(fare) {
    setForm({
      ...fare,
      via: formatVia(fare.via)
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(fare) {
    if (!confirm(`Delete fare ${fare.departure} → ${fare.arrival}?`)) {
      return;
    }

    setStatus({ state: "loading", message: "Removing fare..." });
    try {
      const response = await fetch(`/api/fares?id=${fare.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error?.error ?? "Failed to delete fare");
      }
      setFares((prev) => prev.filter((item) => item.id !== fare.id));
      setStatus({ state: "success", message: "Fare deleted." });
      if (form.id === fare.id) {
        setForm(emptyFare);
      }
    } catch (error) {
      setStatus({ state: "error", message: error.message });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      ...form,
      second_class_price: Number(form.second_class_price),
      first_class_price: Number(form.first_class_price),
      transfer_counts: Number(form.transfer_counts),
      via: parseVia(form.via)
    };

    const method = form.id ? "PUT" : "POST";
    const message = form.id ? "Updating fare..." : "Creating fare...";

    setStatus({ state: "loading", message });

    try {
      const response = await fetch("/api/fares", {
        method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json?.error ?? "Unable to save fare");
      }

      setFares((prev) => {
        if (method === "POST") {
          return [...prev, json];
        }
        return prev.map((fare) => (fare.id === json.id ? json : fare));
      });

      setForm(emptyFare);
      setStatus({ state: "success", message: "Fare saved successfully." });
    } catch (error) {
      setStatus({ state: "error", message: error.message });
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-xl border border-nightBlue/10 bg-alpineGray px-6 py-6 shadow-sm">
        <h2 className="text-xl font-semibold uppercase tracking-[0.2em] text-nightBlue">
          Fare Editor
        </h2>
        <p className="mt-2 text-sm text-nightBlue/70">
          Maintain pristine data quality for Switzerland&apos;s point-to-point
          network. Add new fares or fine-tune existing entries.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          <input
            type="hidden"
            value={form.id ?? ""}
            onChange={() => {}}
            aria-hidden="true"
          />
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              Departure
            </label>
            <input
              value={form.departure}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  departure: event.target.value
                }))
              }
              required
              placeholder="Bern"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              Arrival
            </label>
            <input
              value={form.arrival}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  arrival: event.target.value
                }))
              }
              required
              placeholder="Zürich HB"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              2nd Class Price (CHF)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.second_class_price}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  second_class_price: event.target.value
                }))
              }
              required
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              1st Class Price (CHF)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.first_class_price}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  first_class_price: event.target.value
                }))
              }
              required
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              Duration (HH:MM)
            </label>
            <input
              value={form.duration}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  duration: event.target.value
                }))
              }
              required
              placeholder="02:15"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              Transfer Counts
            </label>
            <input
              type="number"
              min="0"
              value={form.transfer_counts}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  transfer_counts: event.target.value
                }))
              }
              required
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70">
              Via (comma separated)
            </label>
            <input
              value={form.via}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  via: event.target.value
                }))
              }
              placeholder="Bern, Olten"
              className="w-full rounded-lg border border-nightBlue/20 bg-white px-4 py-3 text-sm shadow-inner focus:border-swissRed focus:outline-none focus:ring-2 focus:ring-swissRed/40"
            />
          </div>
          <div className="md:col-span-2 flex flex-wrap justify-between gap-4">
            <button
              type="submit"
              className="rounded-lg bg-swissRed px-6 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-white shadow-md transition hover:bg-nightBlue focus:outline-none focus:ring-4 focus:ring-swissRed/40"
            >
              {form.id ? "Update Fare" : "Add Fare"}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(emptyFare)}
                className="rounded-lg border border-nightBlue/20 px-5 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-nightBlue/70 transition hover:border-nightBlue/40 hover:text-nightBlue focus:outline-none focus:ring-4 focus:ring-nightBlue/20"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
        {status.state !== "idle" && (
          <p
            className={`mt-4 text-sm ${
              status.state === "error"
                ? "text-swissRed"
                : status.state === "success"
                  ? "text-emerald-600"
                  : "text-nightBlue/70"
            }`}
          >
            {status.message}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-nightBlue/10 bg-white shadow-sm">
        <div className="flex items-center justify-between px-6 py-4">
          <h3 className="text-base font-semibold uppercase tracking-[0.2em] text-nightBlue">
            Fare Inventory
          </h3>
          <span className="rounded-full bg-alpineGray px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/60">
            {sortedFares.length} entries
          </span>
        </div>
        <div className="max-h-[500px] overflow-auto border-t border-nightBlue/10">
          <table className="min-w-full divide-y divide-nightBlue/10 text-sm">
            <thead className="bg-alpineGray/80 uppercase tracking-[0.2em] text-nightBlue/60">
              <tr>
                <th className="px-4 py-3 text-left">From</th>
                <th className="px-4 py-3 text-left">To</th>
                <th className="px-4 py-3 text-right">2nd Class</th>
                <th className="px-4 py-3 text-right">1st Class</th>
                <th className="px-4 py-3 text-center">Duration</th>
                <th className="px-4 py-3 text-center">Transfers</th>
                <th className="px-4 py-3 text-left">Via</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nightBlue/10">
              {sortedFares.map((fare) => (
                <tr key={fare.id} className="hover:bg-alpineGray/40">
                  <td className="px-4 py-3 font-medium">{fare.departure}</td>
                  <td className="px-4 py-3 font-medium">{fare.arrival}</td>
                  <td className="px-4 py-3 text-right">
                    CHF {Number(fare.second_class_price).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right text-swissRed">
                    CHF {Number(fare.first_class_price).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-center font-mono">
                    {fare.duration}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {fare.transfer_counts}
                  </td>
                  <td className="px-4 py-3 text-xs uppercase tracking-[0.2em] text-nightBlue/60">
                    {Array.isArray(fare.via) && fare.via.length > 0
                      ? fare.via.join(" · ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(fare)}
                        className="rounded-md border border-nightBlue/30 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-nightBlue/70 transition hover:border-nightBlue/50 hover:text-nightBlue"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(fare)}
                        className="rounded-md border border-swissRed/40 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-swissRed transition hover:border-swissRed hover:text-white hover:bg-swissRed"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sortedFares.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-nightBlue/50"
                  >
                    No fares found. Add your first fare above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
