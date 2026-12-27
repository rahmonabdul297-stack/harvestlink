
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BiPlus, BiErrorAlt } from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

interface Buyer {
  id: number;
  full_name?: string;
  name?: string;
  company_name?: string;
  email?: string;
  role?: string;
}

interface DashboardStats {
  total_orders: number;
  active_orders: number;
  completed_orders: number;
}

interface BuyerOrder {
  id: number;
  reference?: string;
  order_reference?: string;
  commodity?: string;
  specification?: string;
  grade?: string;
  required_quantity?: number | string;
  committed_quantity?: number | string;
  quantity_unit?: string;
  status?: string;
  required_by?: string;
  created_at?: string;
}

interface BuyerDemand {
  id: number;
  demand_reference?: string;
  commodity?: string;
  quantity?: number | string;
  quantity_unit?: string;
  grade?: string;
  additional_specification?: string;
  origin_state?: string;
  locality?: string;
  aggregation_hub?: string;
  destination?: string;
  delivery_date?: string;
  status?: string;
  created_at?: string;
}

interface MeResponse {
  success: boolean;
  message?: string;
  data?: {
    user?: Buyer;
  };
}

interface DashboardResponse {
  success: boolean;
  message?: string;
  data?: {
    buyer?: Buyer;
    stats?: DashboardStats;
    active_orders?: BuyerOrder[];
  };
}

interface DemandsResponse {
  success: boolean;
  message?: string;
  data?: {
    data?: BuyerDemand[];
    current_page?: number;
    last_page?: number;
    total?: number;
  };
}

export default function BuyerDashboardPage() {
  const [buyer, setBuyer] = useState<Buyer | null>(null);

  const [stats, setStats] = useState<DashboardStats>({
    total_orders: 0,
    active_orders: 0,
    completed_orders: 0,
  });

  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [demands, setDemands] = useState<BuyerDemand[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("harvestlink_token");

        if (!token) {
          window.location.replace("/auth/signin");
          return;
        }

        const headers = {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        };

        // 1. Verify authentication.
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers,
          cache: "no-store",
        });

        const meResult: MeResponse = await meResponse.json();

        if (meResponse.status === 401 || meResponse.status === 403) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!meResponse.ok || !meResult.success || !meResult.data?.user) {
          throw new Error(
            meResult.message || "Unable to retrieve your account information."
          );
        }

        const authenticatedBuyer = meResult.data.user;

        if (authenticatedBuyer.role !== "buyer") {
          window.location.replace("/onboarding");
          return;
        }

        // 2. Load buyer dashboard statistics and orders.
        const dashboardResponse = await fetch(
          `${API_URL}/buyer/dashboard`,
          {
            method: "GET",
            headers,
            cache: "no-store",
          }
        );

        const dashboardResult: DashboardResponse =
          await dashboardResponse.json();

        if (dashboardResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!dashboardResponse.ok || !dashboardResult.success) {
          throw new Error(
            dashboardResult.message || "Unable to load dashboard statistics."
          );
        }

        // 3. Load actual sourcing demands.
        const demandsResponse = await fetch(
          `${API_URL}/buyer/demands`,
          {
            method: "GET",
            headers,
            cache: "no-store",
          }
        );

        const demandsResult: DemandsResponse =
          await demandsResponse.json();

        if (demandsResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!demandsResponse.ok || !demandsResult.success) {
          throw new Error(
            demandsResult.message || "Unable to retrieve your sourcing demands."
          );
        }

        if (!cancelled) {
          const dashboardBuyer =
            dashboardResult.data?.buyer || authenticatedBuyer;

          setBuyer(dashboardBuyer);

          setStats({
            total_orders: Number(
              dashboardResult.data?.stats?.total_orders ?? 0
            ),
            active_orders: Number(
              dashboardResult.data?.stats?.active_orders ?? 0
            ),
            completed_orders: Number(
              dashboardResult.data?.stats?.completed_orders ?? 0
            ),
          });

          setOrders(dashboardResult.data?.active_orders || []);

          // Laravel paginate() returns the records inside data.data.
          setDemands(demandsResult.data?.data || []);

          localStorage.setItem(
            "harvestlink_user",
            JSON.stringify(dashboardBuyer)
          );
        }
      } catch (err) {
        console.error("Buyer Dashboard Error:", err);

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
    };

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const formatQuantity = (value?: number | string) => {
    const number = Number(value ?? 0);

    return new Intl.NumberFormat("en-NG", {
      maximumFractionDigits: 2,
    }).format(Number.isFinite(number) ? number : 0);
  };

  const formatDate = (date?: string) => {
    if (!date) return "Not specified";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusStyle = (status?: string) => {
    switch ((status || "").toLowerCase()) {
      case "active":
      case "matching":
      case "partially_fulfilled":
        return "bg-emerald-100 text-emerald-900 border-emerald-200";

      case "pending":
        return "bg-amber-100 text-amber-900 border-amber-200";

      case "completed":
      case "delivered":
        return "bg-blue-100 text-blue-900 border-blue-200";

      case "cancelled":
        return "bg-red-100 text-red-900 border-red-200";

      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  const getStatusLabel = (status?: string) => {
    if (!status) return "Unknown";

    return status
      .replaceAll("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const buyerName =
    buyer?.company_name ||
    buyer?.full_name ||
    buyer?.name ||
    "Buyer";

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-4 border-emerald-100 border-t-[#14532d] rounded-full animate-spin" />
        <p className="text-sm font-semibold text-gray-500">
          Loading your HarvestLink dashboard...
        </p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="max-w-6xl mx-auto py-12 px-4">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6">
          <div className="flex items-center gap-2 text-red-700 font-bold">
            <BiErrorAlt className="w-6 h-6" />
            Unable to load dashboard
          </div>

          <p className="text-sm text-red-600 mt-2">{error}</p>

          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 rounded-xl bg-[#14532d] text-white text-xs font-bold"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 font-sans text-gray-900">

      {/* Welcome header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Dashboard
          </h1>

          <p className="text-xs text-gray-500 font-medium mt-1">
            {buyerName} — Buyer account
          </p>

          {buyer?.email && (
            <p className="text-[11px] text-gray-400 mt-1">
              {buyer.email}
            </p>
          )}
        </div>

        <Link
          href="/dashboard/buyer/create-demand"
          className="bg-[#14532d] hover:bg-emerald-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 transition-colors shadow-sm self-start sm:self-auto"
        >
          <BiPlus className="w-4 h-4" />
          <span>Create demand</span>
        </Link>
      </div>

      {/* Dashboard statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-gray-500">
            Total orders
          </p>

          <p className="text-3xl font-black text-gray-900">
            {stats.total_orders}
          </p>

          <p className="text-[10px] text-gray-400">
            All your recorded orders
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-gray-500">
            Active orders
          </p>

          <p className="text-3xl font-black text-emerald-700">
            {stats.active_orders}
          </p>

          <p className="text-[10px] text-gray-400">
            Orders currently being processed
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-gray-500">
            Completed orders
          </p>

          <p className="text-3xl font-black text-blue-700">
            {stats.completed_orders}
          </p>

          <p className="text-[10px] text-gray-400">
            Successfully completed orders
          </p>
        </div>
      </div>

      {/* Sourcing demands */}
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xs overflow-hidden">

        <div className="p-5 flex items-center justify-between border-b border-gray-100">
          <div>
            <h3 className="font-extrabold text-sm text-gray-900">
              Your sourcing demands
            </h3>

            <p className="text-[10px] text-gray-400 mt-1">
              Your actual demands retrieved from HarvestLink
            </p>
          </div>

          <Link
            href="/dashboard/buyer/create-demand"
            className="text-xs font-bold text-[#14532d] hover:underline"
          >
            Create demand
          </Link>
        </div>

        {demands.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 text-xl">
              <BiPlus />
            </div>

            <h4 className="font-bold text-sm text-gray-800 mt-4">
              No sourcing demands yet
            </h4>

            <p className="text-xs text-gray-500 mt-2">
              Your demands will appear here after you create one.
            </p>

            <Link
              href="/dashboard/buyer/create-demand"
              className="inline-flex mt-5 bg-[#14532d] text-white font-bold px-4 py-2.5 rounded-xl text-xs"
            >
              Create your first demand
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[750px]">

              <thead>
                <tr className="border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50/50">
                  <th className="py-3 px-5">Demand reference</th>
                  <th className="py-3 px-5">Commodity</th>
                  <th className="py-3 px-5">Quantity</th>
                  <th className="py-3 px-5">Grade</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Delivery date</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-xs">
                {demands.map((demand) => (
                  <tr
                    key={demand.id}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="py-4 px-5 font-black text-gray-900 whitespace-nowrap">
                      {demand.demand_reference || `HL-DEMAND-${demand.id}`}
                    </td>

                    <td className="py-4 px-5">
                      <p className="font-extrabold text-gray-900 capitalize">
                        {demand.commodity || "Not specified"}
                      </p>

                      <p className="text-[10px] text-gray-400">
                        {demand.origin_state || ""}
                        {demand.locality ? ` — ${demand.locality}` : ""}
                      </p>
                    </td>

                    <td className="py-4 px-5 font-bold text-gray-900 whitespace-nowrap">
                      {formatQuantity(demand.quantity)}{" "}
                      {demand.quantity_unit || ""}
                    </td>

                    <td className="py-4 px-5 text-gray-600">
                      {demand.grade || "Not specified"}
                    </td>

                    <td className="py-4 px-5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${getStatusStyle(demand.status)}`}
                      >
                        <span>•</span>
                        {getStatusLabel(demand.status)}
                      </span>
                    </td>

                    <td className="py-4 px-5 text-gray-500 text-[11px] whitespace-nowrap">
                      {formatDate(demand.delivery_date)}
                    </td>

                    <td className="py-4 px-5 text-right">
                      <Link
                        href="/dashboard/buyer/orders"
                        className="inline-block bg-white hover:bg-gray-100 border border-gray-200 text-gray-800 font-bold px-3 py-1.5 rounded-xl text-[11px] shadow-xs transition-colors whitespace-nowrap"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}
      </div>

      {/* Existing active orders, if available */}
      {orders.length > 0 && (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs">
          <h3 className="font-extrabold text-sm text-gray-900">
            Active orders overview
          </h3>

          <p className="text-xs text-gray-500 mt-1">
            {orders.length} active order records retrieved from your dashboard.
          </p>

          <Link
            href="/dashboard/buyer/orders"
            className="inline-flex mt-4 text-xs font-bold text-[#14532d] hover:underline"
          >
            View all orders
          </Link>
        </div>
      )}

    </div>
  );
}
