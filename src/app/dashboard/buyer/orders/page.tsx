"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BiPlus, BiErrorAlt } from "react-icons/bi";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface Buyer {
  id: number;
  full_name?: string;
  name?: string;
  company_name?: string;
  email?: string;
  role?: string;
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
  destination?: string;
  notes?: string;
  created_at?: string;
}

interface MeResponse {
  success: boolean;
  message?: string;
  data?: {
    user?: Buyer;
  };
}

interface OrdersResponse {
  success: boolean;
  message?: string;
  data?:
    | BuyerOrder[]
    | {
        data?: BuyerOrder[];
        orders?: BuyerOrder[];
        current_page?: number;
        last_page?: number;
        total?: number;
      };
}

const filters = [
  "All Orders",
  "Open",
  "Matching",
  "Committed",
  "In Transit",
  "Delivered",
  "Settled",
];

const commodityImages: Record<string, string> = {
  cocoa:
    "https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=200&auto=format&fit=crop",
  cashew:
    "https://images.unsplash.com/photo-1505576633757-0ac1084af824?q=80&w=200&auto=format&fit=crop",
  sesame:
    "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=200&auto=format&fit=crop",
};

export default function BuyerOrdersPage() {
  const [activeFilter, setActiveFilter] = useState("All Orders");
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadOrders = async () => {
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

        // 1. Verify the authenticated user.
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers,
          cache: "no-store",
        });

        const meResult: MeResponse = await meResponse.json();

        if (meResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!meResponse.ok || !meResult.success || !meResult.data?.user) {
          throw new Error(meResult.message || "Unable to verify your account.");
        }

        const authenticatedBuyer = meResult.data.user;

        if (authenticatedBuyer.role !== "buyer") {
          window.location.replace("/onboarding");
          return;
        }

        // 2. Retrieve the buyer's actual orders.
        const ordersResponse = await fetch(`${API_URL}/buyer/demands`, {
          method: "GET",
          headers,
          cache: "no-store",
        });

        const ordersResult: OrdersResponse = await ordersResponse.json();

        if (ordersResponse.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          window.location.replace("/auth/signin");
          return;
        }

        if (!ordersResponse.ok || !ordersResult.success) {
          throw new Error(
            ordersResult.message || "Unable to retrieve your orders.",
          );
        }

        // Support both regular arrays and Laravel pagination responses.
        const responseData = ordersResult.data;

        let actualOrders: BuyerOrder[] = [];

        if (Array.isArray(responseData)) {
          actualOrders = responseData;
        } else if (responseData) {
          actualOrders = responseData.data || responseData.orders || [];
        }

        if (!cancelled) {
          setBuyer(authenticatedBuyer);
          setOrders(actualOrders);

          localStorage.setItem(
            "harvestlink_user",
            JSON.stringify(authenticatedBuyer),
          );
        }
      } catch (err) {
        console.error("Buyer Orders Error:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while retrieving your orders.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadOrders();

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

  const getReference = (order: BuyerOrder) =>
    order.reference || order.order_reference || `HL-ORDER-${order.id}`;

  const getProgress = (order: BuyerOrder) => {
    const required = Number(order.required_quantity || 0);
    const committed = Number(order.committed_quantity || 0);

    if (required <= 0) return 0;

    return Math.min(100, Math.max(0, (committed / required) * 100));
  };

  const normalizeStatus = (status?: string) =>
    (status || "").toLowerCase().replaceAll("_", " ").trim();

  const getStatusLabel = (status?: string) => {
    if (!status) return "Unknown";

    return status
      .replaceAll("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const getStatusStyle = (status?: string) => {
    switch (normalizeStatus(status)) {
      case "active":
      case "open":
      case "partially fulfilled":
        return "bg-emerald-100 text-emerald-900 border-emerald-200";

      case "pending":
      case "matching":
        return "bg-purple-100 text-purple-900 border-purple-200";

      case "committed":
        return "bg-amber-100 text-amber-900 border-amber-200";

      case "in transit":
        return "bg-blue-100 text-blue-900 border-blue-200";

      case "delivered":
      case "completed":
      case "settled":
        return "bg-emerald-100 text-emerald-900 border-emerald-200";

      case "cancelled":
        return "bg-red-100 text-red-900 border-red-200";

      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  const matchesFilter = (order: BuyerOrder, filter: string) => {
    if (filter === "All Orders") return true;

    const status = normalizeStatus(order.status);

    switch (filter) {
      case "Open":
        return ["open", "active", "pending"].includes(status);

      case "Matching":
        return status === "matching";

      case "Committed":
        return status === "committed";

      case "In Transit":
        return status === "in transit";

      case "Delivered":
        return status === "delivered";

      case "Settled":
        return status === "settled";

      default:
        return true;
    }
  };

  const filteredOrders = useMemo(
    () => orders.filter((order) => matchesFilter(order, activeFilter)),
    [orders, activeFilter],
  );

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-4 border-emerald-100 border-t-[#14532d] rounded-full animate-spin" />

        <p className="text-sm font-semibold text-gray-500">
          Loading your HarvestLink orders...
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
            Unable to load orders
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
    <div className="max-w-5xl mx-auto space-y-6 font-sans text-gray-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Orders
          </h1>

          <p className="text-xs text-gray-500 font-medium mt-0.5">
            {buyer?.company_name || buyer?.full_name || buyer?.name || "Buyer"}{" "}
            — All your sourcing orders.
          </p>
        </div>

        <Link
          href="/dashboard/buyer/create-demand"
          className="bg-[#14532d] hover:bg-emerald-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 transition-colors shadow-xs self-start sm:self-auto"
        >
          <BiPlus className="w-4 h-4" />
          <span>Create demand</span>
        </Link>
      </div>

      {/* Order summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-4">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Total orders
          </p>
          <p className="text-2xl font-black text-gray-900 mt-1">
            {orders.length}
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-4">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Active orders
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {
              orders.filter((order) =>
                [
                  "active",
                  "open",
                  "pending",
                  "matching",
                  "committed",
                  "partially fulfilled",
                  "in transit",
                ].includes(normalizeStatus(order.status)),
              ).length
            }
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-4 col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold text-gray-400 uppercase">
            Completed orders
          </p>
          <p className="text-2xl font-black text-blue-700 mt-1">
            {
              orders.filter((order) =>
                ["completed", "delivered", "settled"].includes(
                  normalizeStatus(order.status),
                ),
              ).length
            }
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
        {filters.map((filter) => {
          const isSelected = activeFilter === filter;

          return (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-3.5 py-1.5 rounded-xl transition-all ${
                isSelected
                  ? "bg-emerald-100/80 text-emerald-950 font-bold border border-emerald-300/80 shadow-2xs"
                  : "bg-white border border-gray-200/80 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {filter}
            </button>
          );
        })}
      </div>

      {/* Orders list */}
      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-gray-200/80 rounded-2xl p-10 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 text-xl">
              <BiPlus />
            </div>

            <h3 className="font-bold text-sm text-gray-800 mt-4">
              {orders.length === 0
                ? "You haven't created any orders yet"
                : "No orders found for this filter"}
            </h3>

            <p className="text-xs text-gray-500 mt-2">
              {orders.length === 0
                ? "Your orders will appear here when they are created."
                : "Try selecting another order status."}
            </p>

            {orders.length === 0 && (
              <Link
                href="/dashboard/buyer/create-demand"
                className="inline-flex mt-5 bg-[#14532d] text-white font-bold px-4 py-2.5 rounded-xl text-xs"
              >
                Create your first demand
              </Link>
            )}
          </div>
        ) : (
          filteredOrders.map((order) => {
            const progress = getProgress(order);
            const commodity = (order.commodity || "").toLowerCase();

            const image =
              commodityImages[commodity] ||
              "https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=200&auto=format&fit=crop";

            const isMatching = normalizeStatus(order.status) === "matching";

            return (
              <div
                key={order.id}
                className="bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-sm transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                {/* Left: Order information */}
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={image}
                    alt={order.commodity || "Commodity"}
                    className="w-12 h-12 rounded-xl object-cover border border-gray-100 shrink-0 mt-0.5"
                  />

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-xs text-gray-900">
                        {getReference(order)}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusStyle(order.status)}`}
                      >
                        <span>•</span>
                        {getStatusLabel(order.status)}
                      </span>
                    </div>

                    <p className="font-extrabold text-sm text-gray-900 capitalize">
                      {order.commodity || "Not specified"}
                    </p>

                    <p className="text-xs text-gray-400 font-medium">
                      {order.specification || order.grade || ""}
                    </p>

                    <p className="text-[11px] text-gray-400 pt-1">
                      Destination:{" "}
                      <span className="text-gray-600 font-medium">
                        {order.destination || "Not specified"}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Right: Metrics */}
                <div className="flex flex-wrap items-center justify-between md:justify-end gap-6 border-t md:border-t-0 pt-4 md:pt-0 border-gray-100">
                  <div className="text-left space-y-0.5">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                      Required
                    </p>

                    <p className="text-base font-black text-gray-900">
                      {formatQuantity(order.required_quantity)}{" "}
                      {order.quantity_unit || "MT"}
                    </p>
                  </div>

                  <div className="text-left space-y-0.5 min-w-[85px]">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                      Committed
                    </p>

                    <p className="text-base font-black text-emerald-700">
                      {formatQuantity(order.committed_quantity)}{" "}
                      {order.quantity_unit || "MT"}
                    </p>

                    <div className="w-full h-1 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <p className="text-[9px] text-gray-400">
                      {Math.round(progress)}% fulfilled
                    </p>
                  </div>

                  <div className="text-left space-y-0.5">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                      Required by
                    </p>

                    <p className="text-xs font-bold text-gray-700">
                      {formatDate(order.required_by)}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-center gap-2 shrink-0">
                    {isMatching && (
                      <Link
                        href="/dashboard/buyer/order-passport"
                        className="w-full sm:w-auto bg-[#14532d] hover:bg-emerald-800 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs text-center transition-colors shadow-xs"
                      >
                        Review match
                      </Link>
                    )}

                    <Link
                      href="/dashboard/buyer/order-passport"
                      className="w-full sm:w-auto bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl text-xs text-center transition-colors"
                    >
                      View passport
                    </Link>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
