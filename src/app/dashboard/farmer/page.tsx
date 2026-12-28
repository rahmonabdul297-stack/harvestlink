
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BiRightArrowAlt, BiRefresh, BiErrorCircle } from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

interface Farmer {
  id?: number;
  name?: string;
  farm_name?: string;
  location?: string;
  main_commodity?: string;
  profile_image?: string | null;
}

interface FarmerSummary {
  open_requests?: number;
  active_commitments?: number;
  completed_deliveries?: number;
  declared_quantity?: number | string;
  declared_quantity_unit?: string;
  quantity_unit?: string;
  total_delivered?: number | string;
  total_delivered_unit?: string;
}

interface UrgentRequest {
  id: number | string;
  reference?: string;
  commodity?: string;
  grade?: string;
  proposed_quantity?: number | string;
  quantity_unit?: string;
  required_delivery_date?: string;
  response_deadline?: string;
  status?: string;
}

interface PastDelivery {
  batch_id?: number | string;
  order_reference?: string;
  commodity?: string;
  delivered_quantity?: number | string;
  quantity_unit?: string;
  status?: string;
  delivery_date?: string;
}

interface DashboardData {
  farmer: Farmer;
  summary: FarmerSummary;
  urgent_request: UrgentRequest | null;
  past_deliveries: PastDelivery[];
}

function formatDate(date?: string) {
  if (!date) return "Not specified";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatNumber(value?: number | string) {
  if (value === undefined || value === null || value === "") return "0";

  const number = Number(value);

  return Number.isNaN(number)
    ? String(value)
    : number.toLocaleString("en-NG", {
        maximumFractionDigits: 2,
      });
}

function getDashboardPayload(result: any): DashboardData {
  // Supports Laravel responses wrapped in data, as well as
  // responses that return the dashboard fields directly.
  const payload =
    result?.data?.farmer
      ? result.data
      : result?.data?.data?.farmer
        ? result.data.data
        : result?.data?.data
          ? result.data.data
          : result?.data ?? result;

  return {
    farmer: payload?.farmer ?? {},
    summary: payload?.summary ?? {},
    urgent_request: payload?.urgent_request ?? null,
    past_deliveries: Array.isArray(payload?.past_deliveries)
      ? payload.past_deliveries
      : [],
  };
}

export default function FarmerHomePage() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("harvestlink_token");

        if (!token) {
          window.location.replace("/auth/signin");
          return;
        }

        // STEP 1: Verify the authenticated user.
        const authResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (authResponse.status === 401 || authResponse.status === 403) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!authResponse.ok) {
          throw new Error("Unable to verify your account. Please try again.");
        }

        const authResult = await authResponse.json();

        const user =
          authResult?.data?.user ??
          authResult?.user ??
          authResult?.data;

        if (!user) {
          throw new Error("Unable to retrieve your account information.");
        }

        // STEP 2: Only farmers can access this dashboard.
        if (user.role?.toLowerCase() !== "farmer") {
          window.location.replace("/onboarding");
          return;
        }

        localStorage.setItem("harvestlink_user", JSON.stringify(user));

        // STEP 3: Retrieve the authenticated farmer's dashboard.
        const dashboardResponse = await fetch(
          `${API_URL}/farmer/dashboard`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        if (
          dashboardResponse.status === 401 ||
          dashboardResponse.status === 403
        ) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        const dashboardResult = await dashboardResponse.json();

        if (!dashboardResponse.ok) {
          throw new Error(
            dashboardResult?.message ||
              "Unable to load your farmer dashboard."
          );
        }

        if (dashboardResult?.success === false) {
          throw new Error(
            dashboardResult?.message ||
              "The dashboard could not be retrieved."
          );
        }

        const dashboardData = getDashboardPayload(dashboardResult);

        if (!cancelled) {
          setDashboard(dashboardData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading your dashboard."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-gray-500">
        <div className="w-9 h-9 border-4 border-emerald-200 border-t-[#0f4022] rounded-full animate-spin" />
        <p className="text-sm font-semibold">Loading your farmer dashboard...</p>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="max-w-xl mx-auto mt-10 bg-white border border-red-200 rounded-2xl p-6 text-center">
        <BiErrorCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />

        <h2 className="font-bold text-gray-900">
          Unable to load dashboard
        </h2>

        <p className="text-sm text-gray-500 mt-2">
          {error || "Your dashboard information is unavailable."}
        </p>

        <button
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center gap-2 bg-[#0f4022] text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-800"
        >
          <BiRefresh className="w-4 h-4" />
          Try again
        </button>
      </div>
    );
  }

  const { farmer, summary, urgent_request, past_deliveries } = dashboard;

  const firstName =
    farmer.name?.trim().split(/\s+/)[0] || "Farmer";

  const declaredUnit =
    summary.declared_quantity_unit || summary.quantity_unit || "MT";

  const deliveredUnit =
    summary.total_delivered_unit || summary.quantity_unit || "MT";

  const hasUrgentRequest = Boolean(urgent_request);

  return (
    <div className="max-w-4xl mx-auto space-y-6 font-sans text-gray-900 pb-10">

      {/* SECTION 1: FARMER GREETING */}
      <div className="bg-[#0f4022] text-white rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              FARMER ACCOUNT
            </span>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Welcome, {firstName}
            </h1>

            <p className="text-xs text-emerald-200/80 font-medium">
              {[farmer.farm_name, farmer.location, farmer.main_commodity]
                .filter(Boolean)
                .join(" · ") || "Welcome to your HarvestLink farmer account"}
            </p>
          </div>

          {farmer.profile_image ? (
            <img
              src={farmer.profile_image}
              alt="Farmer profile"
              className="w-12 h-12 rounded-xl object-cover border border-emerald-600/50 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-emerald-700 border border-emerald-600 flex items-center justify-center text-xl font-black shrink-0">
              {firstName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* SUMMARY METRICS */}
        <div className="grid grid-cols-3 gap-4 border-t border-emerald-800/80 pt-4 text-xs">
          <div>
            <p className="text-[10px] text-emerald-300/70 font-bold uppercase">
              Open requests
            </p>
            <p className="text-2xl font-black text-amber-400 mt-0.5">
              {formatNumber(summary.open_requests)}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-emerald-300/70 font-bold uppercase">
              Active commitments
            </p>
            <p className="text-2xl font-black text-white mt-0.5">
              {formatNumber(summary.active_commitments)}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-emerald-300/70 font-bold uppercase">
              Deliveries done
            </p>
            <p className="text-2xl font-black text-white mt-0.5">
              {formatNumber(summary.completed_deliveries)}
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 2: URGENT REQUEST */}
      {hasUrgentRequest && urgent_request && (
        <div className="border-2 border-amber-500 rounded-2xl overflow-hidden bg-[#fffdf5] shadow-xs">
          <div className="bg-[#d97706] text-white px-4 py-2 text-xs font-bold flex items-center gap-2">
            <span>⚠️</span>
            <span>Response needed — review this request</span>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <span className="text-[10px] font-mono font-bold text-amber-900/60 block">
                {urgent_request.reference || `Request #${urgent_request.id}`}
              </span>

              <h2 className="text-xl font-black text-gray-900 mt-0.5 capitalize">
                {urgent_request.commodity || "Commodity request"}
              </h2>

              <p className="text-xs text-gray-500 font-medium">
                {urgent_request.grade || "Grade not specified"}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs border-y border-amber-200/60 py-3">
              <div>
                <p className="text-[10px] text-gray-400 font-bold uppercase">
                  Proposed contribution
                </p>
                <p className="text-xl font-black text-emerald-800 mt-0.5">
                  {formatNumber(urgent_request.proposed_quantity)}{" "}
                  {urgent_request.quantity_unit || ""}
                </p>
              </div>

              <div>
                <p className="text-[10px] text-gray-400 font-bold uppercase">
                  Required by
                </p>
                <p className="text-xs font-extrabold text-gray-900 mt-1">
                  {formatDate(urgent_request.required_delivery_date)}
                </p>
              </div>

              <div>
                <p className="text-[10px] text-gray-400 font-bold uppercase">
                  Response deadline
                </p>
                <p className="text-xs font-black text-amber-700 mt-1">
                  {formatDate(urgent_request.response_deadline)}
                </p>
              </div>
            </div>

            <Link
              href="/farmer/requests"
              className="w-full bg-[#0f4022] hover:bg-emerald-800 text-white font-bold py-3 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <span>Review this request</span>
              <BiRightArrowAlt className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {!hasUrgentRequest && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-start gap-3">
          <span className="text-xl">✓</span>
          <div>
            <h3 className="text-sm font-bold text-emerald-950">
              No urgent requests
            </h3>
            <p className="text-xs text-emerald-800 mt-1">
              You currently have no outstanding request requiring your response.
              Check your requests page for updates.
            </p>
            <Link
              href="/farmer/requests"
              className="inline-flex items-center gap-1 mt-3 text-xs font-bold text-emerald-900 hover:underline"
            >
              View all requests <BiRightArrowAlt />
            </Link>
          </div>
        </div>
      )}

      {/* SECTION 3: SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-1">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Declared this season
          </p>

          <p className="text-2xl font-black text-gray-900">
            {formatNumber(summary.declared_quantity)} {declaredUnit}
          </p>

          <p className="text-[10px] text-gray-400">
            Total quantity declared
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-1">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Deliveries completed
          </p>

          <p className="text-2xl font-black text-gray-900">
            {formatNumber(summary.completed_deliveries)}
          </p>

          <p className="text-[10px] text-gray-400">
            {formatNumber(summary.total_delivered)} {deliveredUnit} total delivered
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-1">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Open requests
          </p>

          <p className="text-2xl font-black text-amber-600">
            {formatNumber(summary.open_requests)}
          </p>

          <p className="text-[10px] text-gray-400">
            Requests awaiting your response
          </p>
        </div>
      </div>

      {/* SECTION 4: PAST DELIVERIES */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-extrabold text-sm text-gray-900">
            Past deliveries
          </h3>

          <span className="text-[10px] font-bold text-gray-400">
            {past_deliveries.length} records
          </span>
        </div>

        {past_deliveries.length > 0 ? (
          <div className="space-y-2">
            {past_deliveries.map((delivery, index) => (
              <div
                key={
                  delivery.batch_id ??
                  `${delivery.order_reference ?? "delivery"}-${index}`
                }
                className="bg-white border border-gray-200/80 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs shadow-2xs hover:border-gray-300 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-mono text-gray-400">
                    {delivery.order_reference || "Delivery record"}
                  </p>

                  <p className="font-bold text-gray-900 mt-0.5 capitalize">
                    {delivery.commodity || "Commodity"} ·{" "}
                    {formatNumber(delivery.delivered_quantity)}{" "}
                    {delivery.quantity_unit || ""}
                  </p>

                  {delivery.delivery_date && (
                    <p className="text-[10px] text-gray-400 mt-1">
                      {formatDate(delivery.delivery_date)}
                    </p>
                  )}
                </div>

                <span className="bg-emerald-100/80 text-emerald-950 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-emerald-200 whitespace-nowrap">
                  • {delivery.status || "Delivered"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
            <p className="text-sm font-bold text-gray-700">
              No past deliveries yet
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Your completed deliveries will appear here.
            </p>
          </div>
        )}
      </div>

      {/* SECTION 5: HOW HARVESTLINK WORKS */}
      <div className="bg-[#eaf4ee] border border-emerald-200/70 rounded-2xl p-6 space-y-4 text-xs">
        <h4 className="font-bold text-gray-900 text-xs">
          How HarvestLink works
        </h4>

        <div className="space-y-2.5 text-emerald-950 font-medium">
          {[
            "A buyer creates a demand for a commodity.",
            "HarvestLink identifies eligible supply records and sends requests to farmers.",
            "You review the request and commit how much you can supply.",
            "You deliver your supply to the aggregation hub, where it is received and verified.",
            "Once verified, your supply is included in the buyer's consolidated order.",
          ].map((step, index) => (
            <div key={index} className="flex items-start gap-3">
              <span className="w-4 h-4 rounded-full bg-[#0f4022] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                {index + 1}
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <Link
            href="/farmer/requests"
            className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 border border-emerald-300 text-emerald-900 font-bold px-4 py-2 rounded-xl text-xs transition-colors"
          >
            View all requests
            <BiRightArrowAlt className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
