
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BiLeftArrowAlt,
  BiCheckCircle,
  BiErrorAlt,
  BiRefresh,
  BiPackage,
  BiMapPin,
  BiCalendar,
  BiTimeFive,
  BiBell,
} from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

type FilterTab = "ALL" | "NEEDS_RESPONSE" | "DELIVERED";

interface SupplyRequest {
  id: number;
  reference: string | null;
  commodity: string;
  spec?: string | null;
  requested_quantity: number;
  committed_quantity: number;
  quantity_unit: string;
  required_by?: string | null;
  aggregation_point?: string | null;
  image?: string | null;
  status: string;
}

interface RequestDetails {
  id: number;
  reference?: string | null;
  commodity: string;
  grade?: string | null;
  proposed_quantity?: number;
  committed_quantity?: number;
  quantity_unit?: string;
  buyer_required_quantity?: number;
  guide_price?: number;
  estimated_value?: number;
  required_delivery_date?: string | null;
  response_deadline?: string | null;
  aggregation_point?: {
    name?: string | null;
    location?: string | null;
    state?: string | null;
  } | string | null;
  status: string;
}

interface DeliveryDetails {
  reference?: string | null;
  commodity?: string | null;
  grade?: string | null;
  committed_quantity?: number;
  received_quantity?: number;
  verified_quantity?: number;
  quantity_unit?: string;
  required_delivery_date?: string | null;
  aggregation_point?: string | null;
  status?: string;
  batch_reference?: string | null;
}

interface RequestCounts {
  all: number;
  needs_response: number;
  delivered: number;
}

const EMPTY_COUNTS: RequestCounts = {
  all: 0,
  needs_response: 0,
  delivered: 0,
};

function getStatus(status?: string) {
  return String(status ?? "").toLowerCase().replaceAll(" ", "_");
}

function isDelivered(status?: string) {
  return ["delivered", "verified"].includes(getStatus(status));
}

function needsResponse(status?: string) {
  return ["proposed", "pending", "awaiting_response"].includes(
    getStatus(status)
  );
}

function getStatusLabel(status?: string) {
  const value = getStatus(status);

  const labels: Record<string, string> = {
    proposed: "Awaiting response",
    pending: "Awaiting response",
    awaiting_response: "Awaiting response",
    committed: "Committed",
    declined: "Declined",
    delivered: "Delivered",
    verified: "Verified",
  };

  return (
    labels[value] ||
    value.replaceAll("_", " ").replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    ) ||
    "Unknown"
  );
}

function formatDate(value?: string | null) {
  if (!value) return "Not specified";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(value?: number | null) {
  return new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

function getAggregationPoint(
  value?: RequestDetails["aggregation_point"]
) {
  if (!value) return "Not specified";

  if (typeof value === "string") return value;

  return [value.name, value.location, value.state]
    .filter(Boolean)
    .join(", ") || "Not specified";
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function FarmerDeliveredRequestsPage() {
  const [activeFilter, setActiveFilter] = useState<FilterTab>("DELIVERED");

  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [counts, setCounts] = useState<RequestCounts>(EMPTY_COUNTS);

  const [selectedDetail, setSelectedDetail] =
    useState<SupplyRequest | null>(null);

  const [requestDetails, setRequestDetails] =
    useState<RequestDetails | null>(null);

  const [deliveryDetails, setDeliveryDetails] =
    useState<DeliveryDetails | null>(null);

  const [farmerName, setFarmerName] = useState("Farmer");

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");

  /**
   * Authenticated API helper.
   */
  const apiRequest = useCallback(
    async (endpoint: string) => {
      const token = localStorage.getItem("harvestlink_token");

      if (!token) {
        window.location.href = "/auth/signin";
        throw new Error("Please sign in to continue.");
      }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        localStorage.removeItem("harvestlink_token");
        localStorage.removeItem("harvestlink_user");

        window.location.href = "/auth/signin";

        throw new Error("Your session has expired. Please sign in again.");
      }

      if (response.status === 403) {
        window.location.href = "/onboarding";

        throw new Error("This account does not have farmer access.");
      }

      if (!response.ok) {
        throw new Error(
          result?.message || "Unable to retrieve the requested information."
        );
      }

      return result;
    },
    []
  );

  /**
   * Load the farmer's requests and the counts supplied by Laravel.
   */
  const loadRequests = useCallback(async () => {
    setError("");

    try {
      const result = await apiRequest("/farmer/requests");

      const payload = result?.data ?? result;

      const records: SupplyRequest[] = Array.isArray(payload?.requests)
        ? payload.requests
        : [];

      setRequests(records);

      setCounts({
        all: Number(payload?.counts?.all ?? records.length),
        needs_response: Number(
          payload?.counts?.needs_response ??
            records.filter((item) => needsResponse(item.status)).length
        ),
        delivered: Number(
          payload?.counts?.delivered ??
            records.filter((item) => isDelivered(item.status)).length
        ),
      });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [apiRequest]);

  /**
   * Verify the current user using /api/auth/me.
   */
  useEffect(() => {
    let mounted = true;

    async function initialize() {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("harvestlink_token");

      if (!token) {
        window.location.href = "/auth/signin";
        return;
      }

      try {
        const result = await apiRequest("/auth/me");

        if (!mounted) return;

        const user = result?.data?.user;

        if (!user) {
          throw new Error("Unable to retrieve your account information.");
        }

        if (String(user.role ?? "").toLowerCase() !== "farmer") {
          window.location.href = "/onboarding";
          return;
        }

        setFarmerName(
          user.full_name ||
            user.name ||
            user.business_name ||
            "Farmer"
        );

        localStorage.setItem("harvestlink_user", JSON.stringify(user));

        await loadRequests();
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [apiRequest, loadRequests]);

  /**
   * Filter the requests using the actual Laravel status values.
   */
  const filteredRequests = useMemo(() => {
    if (activeFilter === "NEEDS_RESPONSE") {
      return requests.filter((item) => needsResponse(item.status));
    }

    if (activeFilter === "DELIVERED") {
      return requests.filter((item) => isDelivered(item.status));
    }

    return requests;
  }, [requests, activeFilter]);

  /**
   * Load request information and delivery information
   * when the user opens a request.
   */
  const openDetails = async (item: SupplyRequest) => {
    setError("");
    setDetailsLoading(true);

    setSelectedDetail(item);
    setRequestDetails(null);
    setDeliveryDetails(null);

    try {
      const [requestResult, deliveryResult] = await Promise.all([
        apiRequest(`/farmer/requests/${item.id}`),
        apiRequest(`/farmer/requests/${item.id}/delivery`),
      ]);

      const requestPayload =
        requestResult?.data?.data ?? requestResult?.data;

      const deliveryPayload =
        deliveryResult?.data?.data ?? deliveryResult?.data;

      setRequestDetails(requestPayload ?? null);
      setDeliveryDetails(deliveryPayload ?? null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setSelectedDetail(null);
    setRequestDetails(null);
    setDeliveryDetails(null);
    setError("");
  };

  const refreshRequests = async () => {
    setLoading(true);
    await loadRequests();
    setLoading(false);
  };

  /**
   * Loading state.
   */
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 rounded-full border-4 border-green-100 border-t-green-800 animate-spin" />
        <p className="text-sm font-medium text-gray-500">
          Loading your requests...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 font-sans text-gray-900 pb-12">

      {/* Error message */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <BiErrorAlt className="mt-0.5 shrink-0 text-lg" />
          <p className="flex-1">{error}</p>

          <button
            type="button"
            onClick={() => setError("")}
            className="font-bold"
          >
            ×
          </button>
        </div>
      )}

      {!selectedDetail ? (
        <>
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-gray-400">
                Welcome back, {farmerName}
              </p>

              <h1 className="text-2xl font-black text-gray-900 tracking-tight">
                Delivered requests
              </h1>

              <p className="text-xs text-gray-500 font-medium">
                Review your assigned supply requests, check delivery records
                and monitor completed deliveries.
              </p>
            </div>

            <button
              type="button"
              onClick={refreshRequests}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <BiRefresh className="text-lg" />
              Refresh
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <FilterButton
              active={activeFilter === "ALL"}
              onClick={() => setActiveFilter("ALL")}
              label="All"
              count={counts.all}
            />

            <FilterButton
              active={activeFilter === "NEEDS_RESPONSE"}
              onClick={() => setActiveFilter("NEEDS_RESPONSE")}
              label="Needs response"
              count={counts.needs_response}
            />

            <FilterButton
              active={activeFilter === "DELIVERED"}
              onClick={() => setActiveFilter("DELIVERED")}
              label="Delivered"
              count={counts.delivered}
            />
          </div>

          {/* Requests list */}
          <div className="space-y-4">
            {filteredRequests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                  <BiBell className="text-2xl" />
                </div>

                <h3 className="mt-4 font-bold text-gray-900">
                  No requests found
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-gray-500">
                  {activeFilter === "DELIVERED"
                    ? "You do not have any delivered or verified requests yet."
                    : activeFilter === "NEEDS_RESPONSE"
                    ? "You do not have any requests waiting for your response."
                    : "There are currently no requests assigned to your account."}
                </p>

                {activeFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter("ALL")}
                    className="mt-4 text-xs font-bold text-green-800 hover:underline"
                  >
                    View all requests
                  </button>
                )}
              </div>
            ) : (
              filteredRequests.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                >
                  {/* Top Reference & Badge */}
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3 text-xs">
                    <span className="font-mono font-bold text-gray-400 text-[11px]">
                      {item.reference || `REQ-${item.id}`}
                    </span>

                    <StatusBadge status={item.status} />
                  </div>

                  {/* Commodity Info */}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl border border-gray-100 bg-green-50 text-green-800 flex items-center justify-center shrink-0">
                      <BiPackage className="text-xl" />
                    </div>

                    <div>
                      <h3 className="font-extrabold text-sm text-gray-900">
                        {item.commodity}
                      </h3>

                      <p className="text-xs text-gray-400 font-medium">
                        {item.spec || "Grade not specified"}
                      </p>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-1">
                    <Metric
                      label="Requested qty"
                      value={`${formatNumber(item.requested_quantity)} ${
                        item.quantity_unit || "MT"
                      }`}
                    />

                    <Metric
                      label="Your commitment"
                      value={`${formatNumber(item.committed_quantity)} ${
                        item.quantity_unit || "MT"
                      }`}
                      highlight
                    />

                    <Metric
                      label="Required by"
                      value={formatDate(item.required_by)}
                    />

                    <Metric
                      label="Drop-off point"
                      value={item.aggregation_point || "Not specified"}
                    />
                  </div>

                  {/* Details CTA & Bottom Note */}
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => openDetails(item)}
                      disabled={detailsLoading}
                      className="bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 font-bold px-4 py-2 rounded-xl text-xs transition-colors disabled:opacity-50"
                    >
                      {detailsLoading && selectedDetail?.id === item.id
                        ? "Loading..."
                        : "View details"}
                    </button>

                    <p className="text-[11px] text-gray-400">
                      {isDelivered(item.status)
                        ? "This delivery is marked as delivered or verified."
                        : `Current status: ${getStatusLabel(item.status)}.`}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Educational Footer */}
          <div className="bg-[#f8faf9] border border-gray-200/80 rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-gray-900">
              Understanding your supply requests
            </h4>

            <p className="text-[11px] text-gray-500 leading-relaxed">
              HarvestLink sends you supply requests when a buyer's demand
              matches your supply record. You can accept and commit a
              quantity, or decline if you cannot supply. Your response is
              recorded when you confirm it. Delivered and verified statuses
              indicate the delivery progress recorded for your request.
            </p>
          </div>
        </>
      ) : (
        /* DETAILS VIEW */
        <div className="space-y-6">

          <button
            type="button"
            onClick={closeDetails}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-semibold"
          >
            <BiLeftArrowAlt className="w-4 h-4" />
            <span>Back to requests</span>
          </button>

          <div className="space-y-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Request details
            </h1>

            <p className="text-xs font-mono font-bold text-gray-400">
              {selectedDetail.reference || `REQ-${selectedDetail.id}`}
            </p>
          </div>

          {detailsLoading ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 flex flex-col items-center gap-3">
              <div className="h-8 w-8 rounded-full border-4 border-green-100 border-t-green-800 animate-spin" />

              <p className="text-xs font-medium text-gray-500">
                Retrieving delivery information...
              </p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200/80 rounded-2xl overflow-hidden shadow-sm">

              {/* Status banner */}
              <div className="bg-emerald-50/80 p-4 border-b border-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2">
                <BiCheckCircle className="w-5 h-5 text-emerald-700" />

                <span>
                  {isDelivered(
                    deliveryDetails?.status || selectedDetail.status
                  )
                    ? "Delivery completed"
                    : `Request status: ${getStatusLabel(
                        deliveryDetails?.status || selectedDetail.status
                      )}`}
                </span>
              </div>

              <div className="p-6 space-y-4 text-xs divide-y divide-gray-100">

                <DetailRow
                  label="COMMODITY"
                  value={
                    requestDetails?.commodity ||
                    deliveryDetails?.commodity ||
                    selectedDetail.commodity
                  }
                />

                <DetailRow
                  label="GRADE"
                  value={
                    requestDetails?.grade ||
                    deliveryDetails?.grade ||
                    selectedDetail.spec ||
                    "Not specified"
                  }
                />

                <DetailRow
                  label="BUYER REQUIRED QUANTITY"
                  value={`${formatNumber(
                    requestDetails?.buyer_required_quantity ??
                      selectedDetail.requested_quantity
                  )} ${requestDetails?.quantity_unit ||
                    deliveryDetails?.quantity_unit ||
                    selectedDetail.quantity_unit ||
                    "MT"}`}
                />

                <DetailRow
                  label="COMMITTED QUANTITY"
                  value={`${formatNumber(
                    deliveryDetails?.committed_quantity ??
                      requestDetails?.committed_quantity ??
                      selectedDetail.committed_quantity
                  )} ${deliveryDetails?.quantity_unit ||
                    requestDetails?.quantity_unit ||
                    selectedDetail.quantity_unit ||
                    "MT"}`}
                  large
                />

                <DetailRow
                  label="RECEIVED QUANTITY"
                  value={`${formatNumber(
                    deliveryDetails?.received_quantity
                  )} ${deliveryDetails?.quantity_unit ||
                    requestDetails?.quantity_unit ||
                    selectedDetail.quantity_unit ||
                    "MT"}`}
                />

                <DetailRow
                  label="VERIFIED QUANTITY"
                  value={`${formatNumber(
                    deliveryDetails?.verified_quantity
                  )} ${deliveryDetails?.quantity_unit ||
                    requestDetails?.quantity_unit ||
                    selectedDetail.quantity_unit ||
                    "MT"}`}
                />

                <DetailRow
                  label="REQUIRED BY"
                  value={formatDate(
                    deliveryDetails?.required_delivery_date ||
                      requestDetails?.required_delivery_date ||
                      selectedDetail.required_by
                  )}
                />

                <DetailRow
                  label="AGGREGATION POINT"
                  value={
                    deliveryDetails?.aggregation_point ||
                    getAggregationPoint(requestDetails?.aggregation_point) ||
                    selectedDetail.aggregation_point ||
                    "Not specified"
                  }
                />

                <DetailRow
                  label="BATCH REFERENCE"
                  value={deliveryDetails?.batch_reference || "Not specified"}
                />

                <div className="pt-4">
                  <div className="bg-emerald-50/60 border border-emerald-200/60 rounded-xl p-3.5 text-xs text-emerald-950">
                    {isDelivered(
                      deliveryDetails?.status || selectedDetail.status
                    )
                      ? "Your supply is recorded as delivered or verified. The quantities above reflect the delivery information currently recorded for this request."
                      : "The delivery endpoint has returned the current information for this request. Its status has not yet been marked as delivered or verified."}
                  </div>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={closeDetails}
            className="bg-white border border-gray-200 text-gray-800 font-bold px-4 py-2 rounded-xl text-xs hover:bg-gray-50 transition-colors"
          >
            Back to requests
          </button>
        </div>
      )}
    </div>
  );
}

/* Reusable filter tab */
function FilterButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3.5 py-1.5 rounded-xl border transition-colors ${
        active
          ? "bg-[#0f4022] text-white border-[#0f4022]"
          : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
      }`}
    >
      {label} <span className="text-[10px] opacity-80">{count}</span>
    </button>
  );
}

/* Status badge */
function StatusBadge({ status }: { status?: string }) {
  const value = getStatus(status);

  const styles: Record<string, string> = {
    proposed: "bg-amber-100 text-amber-900",
    pending: "bg-amber-100 text-amber-900",
    awaiting_response: "bg-amber-100 text-amber-900",
    committed: "bg-blue-100 text-blue-900",
    declined: "bg-red-100 text-red-900",
    delivered: "bg-emerald-100 text-emerald-900",
    verified: "bg-emerald-100 text-emerald-900",
  };

  return (
    <span
      className={`text-[10px] font-extrabold px-2 py-1 rounded-md ${
        styles[value] || "bg-gray-100 text-gray-700"
      }`}
    >
      • {getStatusLabel(status)}
    </span>
  );
}

/* Request list metric */
function Metric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] text-gray-400 font-bold uppercase">
        {label}
      </p>

      <p
        className={`text-sm font-black mt-1 break-words ${
          highlight ? "text-emerald-800" : "text-gray-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

/* Detail row */
function DetailRow({
  label,
  value,
  large = false,
}: {
  label: string;
  value: string;
  large?: boolean;
}) {
  return (
    <div className="py-3">
      <span className="text-[10px] text-gray-400 font-bold uppercase block">
        {label}
      </span>

      <p
        className={`font-extrabold text-gray-900 mt-0.5 break-words ${
          large ? "text-xl" : "text-sm"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
