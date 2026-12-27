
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

interface DashboardResponse {
  success: boolean;
  message?: string;
  data?: {
    buyer?: Buyer;
    stats?: DashboardStats;
    active_orders?: BuyerOrder[];
  };
}

interface MeResponse {
  success: boolean;
  message?: string;
  data?: {
    user?: Buyer;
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
          window.location.href = "/auth/signin";
          return;
        }

        const headers = {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        };

        // Retrieve the authenticated user.
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers,
          cache: "no-store",
        });

        const meResult: MeResponse = await meResponse.json();

        if (meResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.href = "/auth/signin";
          return;
        }

        if (!meResponse.ok || !meResult.success || !meResult.data?.user) {
          throw new Error(
            meResult.message || "Unable to retrieve your account information."
          );
        }

        const authenticatedBuyer = meResult.data.user;

        if (authenticatedBuyer.role !== "buyer") {
          throw new Error("This dashboard is only available to buyer accounts.");
        }

        // Retrieve the buyer's actual dashboard data.
        const dashboardResponse = await fetch(`${API_URL}/buyer/dashboard`, {
          method: "GET",
          headers,
          cache: "no-store",
        });

        const dashboardResult: DashboardResponse =
          await dashboardResponse.json();

        if (dashboardResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.href = "/auth/signin";
          return;
        }

        if (!dashboardResponse.ok || !dashboardResult.success) {
          throw new Error(
            dashboardResult.message || "Unable to load your dashboard."
          );
        }

        if (!cancelled) {
          const dashboardBuyer = dashboardResult.data?.buyer;

          setBuyer(dashboardBuyer || authenticatedBuyer);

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

          // Keep the latest user information locally.
          localStorage.setItem(
            "harvestlink_user",
            JSON.stringify(dashboardBuyer || authenticatedBuyer)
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

  const formatQuantity = (value: number | string | undefined) => {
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

  const getOrderReference = (order: BuyerOrder) => {
    return (
      order.reference ||
      order.order_reference ||
      `HL-ORDER-${order.id}`
    );
  };

  const getProgress = (order: BuyerOrder) => {
    const required = Number(order.required_quantity || 0);
    const committed = Number(order.committed_quantity || 0);

    if (required <= 0) return 0;

    return Math.min(100, Math.max(0, (committed / required) * 100));
  };

  const getStatusStyle = (status?: string) => {
    switch ((status || "").toLowerCase()) {
      case "active":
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

  // LOADING STATE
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

  // ERROR STATE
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

      {/* WELCOME HEADER */}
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

      {/* REAL DATABASE STATISTICS */}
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

      {/* ACTIVE ORDERS */}
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xs overflow-hidden">

        <div className="p-5 flex items-center justify-between border-b border-gray-100">
          <div>
            <h3 className="font-extrabold text-sm text-gray-900">
              Your active orders
            </h3>

            <p className="text-[10px] text-gray-400 mt-1">
              Live records retrieved from your HarvestLink account
            </p>
          </div>

          <Link
            href="/dashboard/buyer/orders"
            className="text-xs font-bold text-[#14532d] hover:underline"
          >
            View all
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 text-xl">
              <BiPlus />
            </div>

            <h4 className="font-bold text-sm text-gray-800 mt-4">
              No active orders yet
            </h4>

            <p className="text-xs text-gray-500 mt-2">
              Your active orders will appear here when you create an order.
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
                  <th className="py-3 px-5">Order reference</th>
                  <th className="py-3 px-5">Commodity</th>
                  <th className="py-3 px-5">Required</th>
                  <th className="py-3 px-5">Committed</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Required by</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-xs">

                {orders.map((order) => {
                  const progress = getProgress(order);

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-gray-50/60 transition-colors"
                    >

                      <td className="py-4 px-5 font-black text-gray-900 whitespace-nowrap">
                        {getOrderReference(order)}
                      </td>

                      <td className="py-4 px-5">
                        <div>
                          <p className="font-extrabold text-gray-900 capitalize">
                            {order.commodity || "Not specified"}
                          </p>

                          <p className="text-[10px] text-gray-400">
                            {order.specification || order.grade || ""}
                          </p>
                        </div>
                      </td>

                      <td className="py-4 px-5 font-bold text-gray-900 whitespace-nowrap">
                        {formatQuantity(order.required_quantity)}{" "}
                        {order.quantity_unit || "MT"}
                      </td>

                      <td className="py-4 px-5">
                        <div className="space-y-1 max-w-[110px]">

                          <div className="flex items-center justify-between text-[11px] gap-2">
                            <span className="font-bold text-gray-900 whitespace-nowrap">
                              {formatQuantity(order.committed_quantity)}{" "}
                              {order.quantity_unit || "MT"}
                            </span>

                            <span className="text-[10px] text-gray-400 font-mono">
                              {Math.round(progress)}%
                            </span>
                          </div>

                          <div className="w-full h-1 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-700 rounded-full"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${getStatusStyle(order.status)}`}
                        >
                          <span>•</span>
                          {getStatusLabel(order.status)}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-gray-500 text-[11px] whitespace-nowrap">
                        {formatDate(order.required_by)}
                      </td>

                      <td className="py-4 px-5 text-right">
                        <Link
                          href="/dashboard/buyer/orders"
                          className="inline-block bg-white hover:bg-gray-100 border border-gray-200 text-gray-800 font-bold px-3 py-1.5 rounded-xl text-[11px] shadow-xs transition-colors whitespace-nowrap"
                        >
                          View orders
                        </Link>
                      </td>

                    </tr>
                  );
                })}

              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}
