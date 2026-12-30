"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BiLeftArrowAlt,
  BiCheck,
  BiErrorCircle,
  BiTimeFive,
  BiSolidTruck,
} from "react-icons/bi";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

type Demand = {
  id?: number | string;
  reference?: string;
  demand_reference?: string;
  commodity?: string;
  quantity?: number | string;
  required_quantity?: number | string;
  quantity_unit?: string;
  grade?: string;
  additional_specification?: string;
  origin_state?: string;
  locality?: string;
  aggregation_hub?: string;
  destination?: string;
  delivery_date?: string;
  status?: string;
  committed_quantity?: number | string;
  created_at?: string;
  [key: string]: unknown;
};

function getDemands(response: any): Demand[] {
  const candidates = [
    response?.data?.demands,
    response?.data?.data,
    response?.demands,
    response?.data,
  ];

  return candidates.find(Array.isArray) || [];
}

function getDemandReference(demand: Demand) {
  return (
    demand.reference ||
    demand.demand_reference ||
    (demand.id ? `Demand #${demand.id}` : "Demand")
  );
}

function formatDate(value?: string) {
  if (!value) return "Not provided";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatQuantity(value: unknown, unit?: string) {
  if (value === undefined || value === null || value === "") {
    return "Not available";
  }

  return `${value} ${unit || ""}`.trim();
}

export default function DemandPassportPage() {
  const [demands, setDemands] = useState<Demand[]>([]);
  const [selectedDemandId, setSelectedDemandId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDemands() {
      try {
        const token = localStorage.getItem("harvestlink_token");

        if (!token) {
          window.location.replace("/auth/signin");
          return;
        }

        // Verify the logged-in user.
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (meResponse.status === 401 || meResponse.status === 403) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!meResponse.ok) {
          throw new Error("Unable to verify your account.");
        }

        const meResult = await meResponse.json();
        const user = meResult?.data?.user;

        if (!user) {
          throw new Error(
            "The authenticated user information was not returned.",
          );
        }

        if (user.role?.toLowerCase() !== "buyer") {
          window.location.replace("/onboarding");
          return;
        }

        localStorage.setItem("harvestlink_user", JSON.stringify(user));

        // Retrieve demands belonging to the authenticated buyer.
        const demandsResponse = await fetch(`${API_URL}/buyer/demands`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (demandsResponse.status === 401 || demandsResponse.status === 403) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        const demandsResult = await demandsResponse.json();

        if (!demandsResponse.ok) {
          throw new Error(
            demandsResult?.message ||
              JSON.stringify(demandsResult?.errors || demandsResult),
          );
        }

        const records = getDemands(demandsResult);

        if (cancelled) return;

        setDemands(records);

        // Select a demand passed through the URL, if one exists.
        const params = new URLSearchParams(window.location.search);
        const requestedId = params.get("id");
        const requestedReference = params.get("reference");

        const selected = records.find((demand) => {
          return (
            (requestedId && String(demand.id) === requestedId) ||
            (requestedReference &&
              getDemandReference(demand) === requestedReference)
          );
        });

        if (selected) {
          setSelectedDemandId(
            String(selected.id ?? getDemandReference(selected)),
          );
        } else if (records.length > 0) {
          setSelectedDemandId(
            String(records[0].id ?? getDemandReference(records[0])),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Something went wrong.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDemands();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedDemand = useMemo(() => {
    return demands.find(
      (demand) =>
        String(demand.id ?? getDemandReference(demand)) === selectedDemandId,
    );
  }, [demands, selectedDemandId]);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-emerald-100 border-t-[#14532d] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-gray-500 mt-3">
            Loading your demand passport...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto bg-red-50 border border-red-200 rounded-2xl p-6">
        <h2 className="font-bold text-red-900">
          Unable to load demand passport
        </h2>
        <p className="text-sm text-red-700 mt-2 break-words">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 bg-[#14532d] text-white rounded-xl px-4 py-2 text-sm font-bold"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!demands.length) {
    return (
      <div className="max-w-5xl mx-auto space-y-5">
        <Link
          href="/dashboard/buyer/orders"
          className="inline-flex items-center gap-1 text-xs text-gray-500"
        >
          <BiLeftArrowAlt className="w-4 h-4" />
          Back to demands
        </Link>

        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <h2 className="font-black text-lg text-gray-900">No demands found</h2>
          <p className="text-sm text-gray-500 mt-2">
            You have not created any demands yet.
          </p>
          <Link
            href="/dashboard/buyer/create-demand"
            className="inline-block mt-5 bg-[#14532d] text-white px-5 py-2.5 rounded-xl text-sm font-bold"
          >
            Create a demand
          </Link>
        </div>
      </div>
    );
  }

  if (!selectedDemand) {
    return (
      <p className="text-sm text-gray-500">Select a demand to continue.</p>
    );
  }

  const demand = selectedDemand;
  const unit = demand.quantity_unit || "";
  const required = Number(demand.quantity ?? demand.required_quantity ?? 0);
  const committed = Number(demand.committed_quantity ?? 0);
  const committedPercentage =
    required > 0 ? Math.min((committed / required) * 100, 100) : 0;

  const status = String(demand.status || "Pending").replaceAll("_", " ");

  const details = [
    ["Commodity", demand.commodity],
    ["Grade / specification", demand.grade],
    ["Additional specification", demand.additional_specification],
    ["Origin state", demand.origin_state],
    ["Locality", demand.locality],
    ["Aggregation point", demand.aggregation_hub],
    ["Destination", demand.destination],
    ["Required delivery date", formatDate(demand.delivery_date)],
    ["Demand created", formatDate(demand.created_at)],
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6 font-sans text-gray-900 pb-12">
      <Link
        href="/dashboard/buyer/orders"
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-semibold"
      >
        <BiLeftArrowAlt className="w-4 h-4" />
        Back to demands
      </Link>

      {/* Demand selector */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <label className="text-xs font-bold text-gray-500">
          SELECT A DEMAND
        </label>

        <select
          value={selectedDemandId}
          onChange={(event) => setSelectedDemandId(event.target.value)}
          className="w-full border border-gray-200 rounded-xl p-3 text-sm font-semibold outline-none focus:border-emerald-700"
        >
          {demands.map((item, index) => (
            <option
              key={String(item.id ?? index)}
              value={String(item.id ?? getDemandReference(item))}
            >
              {getDemandReference(item)} — {item.commodity || "Commodity"}
            </option>
          ))}
        </select>
      </div>

      {/* Demand header */}
      <div className="bg-[#14532d] text-white rounded-2xl p-6 sm:p-8 space-y-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:justify-between gap-4 border-b border-emerald-700 pb-5">
          <div>
            <span className="bg-emerald-800 text-emerald-100 text-[10px] font-bold px-2 py-1 rounded-md">
              DEMAND PASSPORT
            </span>

            <h1 className="text-xl sm:text-2xl font-black mt-3">
              {getDemandReference(demand)}
            </h1>

            <p className="text-sm text-emerald-100 mt-1 capitalize">
              {demand.commodity || "Commodity"} ·{" "}
              {demand.grade || "Specification not provided"}
            </p>

            <p className="text-xs text-emerald-200 mt-1">
              {demand.origin_state || "Origin not provided"} →{" "}
              {demand.destination || "Destination not provided"}
            </p>
          </div>

          <div>
            <span className="text-[10px] text-emerald-200 font-bold uppercase">
              Current status
            </span>
            <p className="inline-block mt-2 bg-emerald-100 text-emerald-950 rounded-full px-3 py-1 text-xs font-black capitalize">
              {status}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
          <div>
            <p className="text-[10px] text-emerald-200 font-bold uppercase">
              Required quantity
            </p>
            <p className="text-2xl font-black">
              {formatQuantity(required, unit)}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-emerald-200 font-bold uppercase">
              Committed quantity
            </p>
            <p className="text-2xl font-black">
              {formatQuantity(demand.committed_quantity, unit)}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-emerald-200 font-bold uppercase">
              Commitment progress
            </p>
            <p className="text-2xl font-black">
              {demand.committed_quantity !== undefined
                ? `${committedPercentage.toFixed(1)}%`
                : "Not available"}
            </p>
          </div>
        </div>
      </div>

      {/* Demand summary */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <h2 className="font-extrabold text-sm">Demand summary</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {details.map(([label, value]) => (
            <div key={label}>
              <p className="text-[10px] text-gray-400 font-bold uppercase">
                {label}
              </p>
              <p className="text-sm font-semibold text-gray-900 mt-1 break-words">
                {value === undefined || value === null || value === ""
                  ? "Not provided"
                  : String(value)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Quantity progress */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-extrabold text-sm">Supply commitment</h2>

        {demand.committed_quantity !== undefined ? (
          <>
            <div className="flex justify-between text-xs font-bold text-gray-600">
              <span>Committed quantity</span>
              <span>
                {committed} / {required} {unit}
              </span>
            </div>

            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full"
                style={{ width: `${committedPercentage}%` }}
              />
            </div>
          </>
        ) : (
          <p className="text-xs text-gray-500">
            Commitment information has not been provided by the API.
          </p>
        )}

        <p className="text-xs text-gray-500">
          This progress reflects the commitment information returned by the
          backend. It does not represent physically received or verified stock.
        </p>
      </div>

      {/* Records not yet connected */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-extrabold text-sm flex items-center gap-2">
          <BiTimeFive className="w-5 h-5 text-emerald-800" />
          Demand activity and fulfilment
        </h2>

        <div className="space-y-3">
          <div className="flex gap-3 items-start">
            <BiCheck className="text-emerald-700 w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Demand record retrieved</p>
              <p className="text-xs text-gray-500">
                This demand was retrieved from your authenticated buyer account.
              </p>
            </div>
          </div>

          <div className="flex gap-3 items-start">
            <BiSolidTruck className="text-gray-400 w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Supplier and delivery records</p>
              <p className="text-xs text-gray-500">
                These details will appear here when the backend provides
                supplier, batch, verification and logistics records.
              </p>
            </div>
          </div>

          <div className="flex gap-3 items-start">
            <BiErrorCircle className="text-gray-400 w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Settlement and exceptions</p>
              <p className="text-xs text-gray-500">
                Payment and exception information is not currently displayed
                because it has not been connected to this demand response.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
