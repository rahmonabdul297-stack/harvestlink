
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BiLeftArrowAlt,
  BiRightArrowAlt,
  BiCheck,
  BiCheckCircle,
  BiError,
  BiTimeFive,
  BiRefresh,
} from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

type ViewState =
  | "list"
  | "review"
  | "commit-form"
  | "confirmation"
  | "delivered-details";

type FilterTab = "ALL" | "NEEDS_RESPONSE" | "DELIVERED";

interface SupplyRequest {
  id: number | string;
  reference?: string;
  commodity?: string;
  grade?: string;
  spec?: string;
  proposed_quantity?: number | string;
  committed_quantity?: number | string;
  buyer_required_quantity?: number | string;
  quantity_unit?: string;
  guide_price?: number | string;
  required_delivery_date?: string;
  response_deadline?: string;
  aggregation_point?: string | {
    name?: string;
    address?: string;
  };
  status?: string;
  response_status?: string;
  supply_status?: string;
}

interface DeliveryDetails {
  reference?: string;
  commodity?: string;
  grade?: string;
  committed_quantity?: number | string;
  received_quantity?: number | string;
  verified_quantity?: number | string;
  quantity_unit?: string;
  required_delivery_date?: string;
  aggregation_point?: string | {
    name?: string;
    address?: string;
  };
  status?: string;
  [key: string]: unknown;
}

function getPayload(result: any): any {
  return result?.data?.data ?? result?.data ?? result;
}

function getRequests(result: any): SupplyRequest[] {
  const payload = getPayload(result);

  if (Array.isArray(payload)) return payload;

  if (Array.isArray(payload?.requests)) return payload.requests;

  if (Array.isArray(payload?.data)) return payload.data;

  return [];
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

function formatDate(value?: string) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getAggregationPoint(
  value?: SupplyRequest["aggregation_point"] | DeliveryDetails["aggregation_point"]
) {
  if (!value) return "Not specified";

  if (typeof value === "string") return value;

  return value.name || value.address || "Not specified";
}

function getReference(request: SupplyRequest) {
  return request.reference || `Request #${request.id}`;
}

function getRequestStatus(request: SupplyRequest) {
  return (
    request.response_status ||
    request.supply_status ||
    request.status ||
    ""
  ).toLowerCase().replace(/[\s-]+/g, "_");
}

function isDelivered(request: SupplyRequest) {
  const status = getRequestStatus(request);

  return [
    "delivered",
    "completed",
    "verified",
    "fully_delivered",
    "settled",
  ].includes(status);
}

function needsResponse(request: SupplyRequest) {
  const status = getRequestStatus(request);

  return [
    "pending",
    "awaiting_response",
    "needs_response",
    "proposed",
    "sent",
  ].includes(status);
}

async function apiRequest(
  endpoint: string,
  token: string,
  method = "GET",
  body?: Record<string, unknown>
) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });

  const result = await response.json().catch(() => ({}));

  if (response.status === 401 || response.status === 403) {
    localStorage.removeItem("harvestlink_token");
    localStorage.removeItem("harvestlink_user");
    window.location.replace("/auth/signin");

    throw new Error("Your session has expired. Please sign in again.");
  }

  if (!response.ok || result?.success === false) {
    const validationErrors = result?.errors
      ? Object.values(result.errors).flat().join(" ")
      : "";

    throw new Error(
      validationErrors ||
        result?.message ||
        "The request could not be completed."
    );
  }

  return result;
}

export default function FarmerSupplyRequestsPage() {
  const [view, setView] = useState<ViewState>("list");
  const [filterTab, setFilterTab] = useState<FilterTab>("NEEDS_RESPONSE");

  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [selectedRequest, setSelectedRequest] =
    useState<SupplyRequest | null>(null);

  const [deliveryDetails, setDeliveryDetails] =
    useState<DeliveryDetails | null>(null);

  const [commitmentQty, setCommitmentQty] = useState("");
  const [agreementAccepted, setAgreementAccepted] = useState(true);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [declineReason, setDeclineReason] = useState("");

  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("harvestlink_token")
      : null;

  // VERIFY FARMER ACCOUNT
  useEffect(() => {
    let cancelled = false;

    async function verifyAccount() {
      try {
        const savedToken = localStorage.getItem("harvestlink_token");

        if (!savedToken) {
          window.location.replace("/auth/signin");
          return;
        }

        const result = await apiRequest("/auth/me", savedToken);
        const user =
          result?.data?.user ??
          result?.user ??
          result?.data;

        if (!user) {
          throw new Error("Unable to retrieve your account.");
        }

        if (user.role?.toLowerCase() !== "farmer") {
          window.location.replace("/onboarding");
          return;
        }

        localStorage.setItem("harvestlink_user", JSON.stringify(user));

        if (!cancelled) {
          await loadRequests(savedToken, cancelled);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify your farmer account."
          );
          setLoading(false);
        }
      }
    }

    verifyAccount();

    return () => {
      cancelled = true;
    };
  }, []);

  // LOAD REQUESTS
  async function loadRequests(
    savedToken: string,
    cancelled = false
  ) {
    try {
      setError("");

      const result = await apiRequest(
        "/farmer/requests",
        savedToken
      );

      const records = getRequests(result);

      if (!cancelled) {
        setRequests(records);
      }
    } catch (err) {
      if (!cancelled) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your supply requests."
        );
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  const filteredRequests = useMemo(() => {
    if (filterTab === "NEEDS_RESPONSE") {
      return requests.filter(needsResponse);
    }

    if (filterTab === "DELIVERED") {
      return requests.filter(isDelivered);
    }

    return requests;
  }, [requests, filterTab]);

  const needsResponseCount = requests.filter(needsResponse).length;
  const deliveredCount = requests.filter(isDelivered).length;

  const guidePrice = Number(selectedRequest?.guide_price || 0);
  const estimatedValue = Number(commitmentQty || 0) * guidePrice;

  const quantityUnit = selectedRequest?.quantity_unit || "";

  // OPEN REQUEST DETAILS
  async function openRequest(request: SupplyRequest) {
    if (!token) {
      window.location.replace("/auth/signin");
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      setSelectedRequest(request);

      const result = await apiRequest(
        `/farmer/requests/${request.id}`,
        token
      );

      const payload = getPayload(result);

      const details =
        payload?.request ??
        payload?.data?.request ??
        payload;

      setSelectedRequest(details);
      setCommitmentQty(
        String(details?.proposed_quantity ?? "")
      );

      setAgreementAccepted(true);
      setView("review");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load request details."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // OPEN DELIVERY DETAILS
  async function openDelivery(request: SupplyRequest) {
    if (!token) {
      window.location.replace("/auth/signin");
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      setSelectedRequest(request);
      setDeliveryDetails(null);

      const result = await apiRequest(
        `/farmer/requests/${request.id}/delivery`,
        token
      );

      const payload = getPayload(result);

      setDeliveryDetails(
        payload?.delivery ??
        payload?.data?.delivery ??
        payload
      );

      setView("delivered-details");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load delivery details."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // ACCEPT REQUEST AND COMMIT SUPPLY
  async function confirmCommitment() {
    if (!token || !selectedRequest) return;

    const quantity = Number(commitmentQty);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setActionError("Enter a valid commitment quantity greater than zero.");
      return;
    }

    if (!agreementAccepted) {
      setActionError("You must accept the commitment agreement.");
      return;
    }

    if (
      selectedRequest.proposed_quantity !== undefined &&
      quantity > Number(selectedRequest.proposed_quantity)
    ) {
      setActionError(
        "Your commitment cannot exceed the proposed quantity."
      );
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");

      const result = await apiRequest(
        `/farmer/requests/${selectedRequest.id}/accept`,
        token,
        "POST",
        {
          committed_quantity: quantity,
          agreement_accepted: true,
        }
      );

      const payload = getPayload(result);

      setSelectedRequest((previous) =>
        previous
          ? {
              ...previous,
              committed_quantity:
                payload?.committed_quantity ??
                payload?.commitment?.committed_quantity ??
                quantity,
              response_status: "accepted",
            }
          : previous
      );

      setSuccessMessage(
        result?.message || "Your supply commitment was recorded successfully."
      );

      setView("confirmation");

      await loadRequests(token);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to record your commitment."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // DECLINE REQUEST
  async function declineRequest() {
    if (!token || !selectedRequest) return;

    const confirmed = window.confirm(
      "Are you sure you want to decline this supply request?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setActionError("");

      await apiRequest(
        `/farmer/requests/${selectedRequest.id}/decline`,
        token,
        "POST",
        {
          reason: declineReason.trim() || null,
        }
      );

      setView("list");
      setSelectedRequest(null);
      setDeclineReason("");

      await loadRequests(token);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to decline this request."
      );
    } finally {
      setActionLoading(false);
    }
  }

  const backToList = () => {
    setView("list");
    setActionError("");
    setSelectedRequest(null);
    setDeliveryDetails(null);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-4 border-emerald-200 border-t-[#0f4022] rounded-full animate-spin" />
        <p className="text-sm font-semibold text-gray-500">
          Loading your supply requests...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-10 bg-white border border-red-200 rounded-2xl p-6 text-center">
        <BiError className="w-10 h-10 text-red-500 mx-auto mb-3" />

        <h2 className="font-bold text-gray-900">
          Unable to load supply requests
        </h2>

        <p className="text-sm text-gray-500 mt-2">{error}</p>

        <button
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center gap-2 bg-[#0f4022] text-white px-5 py-2.5 rounded-xl text-sm font-bold"
        >
          <BiRefresh className="w-4 h-4" />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto font-sans text-gray-900 pb-12">

      {/* ACTION ERROR */}
      {actionError && (
        <div className="mb-5 bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-xs flex items-start gap-2">
          <BiError className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
          <button
            onClick={() => setActionError("")}
            className="ml-auto font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* LOADING ACTION */}
      {actionLoading && (
        <div className="mb-5 flex items-center gap-2 text-xs text-emerald-800 font-semibold">
          <div className="w-4 h-4 border-2 border-emerald-200 border-t-emerald-800 rounded-full animate-spin" />
          Processing...
        </div>
      )}

      {/* ==========================================
          VIEW 1: REQUEST LIST
         ========================================== */}
      {view === "list" && (
        <div className="space-y-6">

          <div className="space-y-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Your requests
            </h1>
            <p className="text-xs text-gray-500 font-medium">
              Supply requests from HarvestLink on behalf of buyers.
              Review and commit to the requests that work for you.
            </p>
          </div>

          {/* FILTER TABS */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {([
              ["ALL", "All", requests.length],
              ["NEEDS_RESPONSE", "Needs response", needsResponseCount],
              ["DELIVERED", "Delivered", deliveredCount],
            ] as const).map(([value, label, count]) => (
              <button
                key={value}
                onClick={() => setFilterTab(value)}
                className={`px-3.5 py-1.5 rounded-xl border transition-colors ${
                  filterTab === value
                    ? "bg-[#0f4022] text-white border-[#0f4022]"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {label} <span className="text-[10px] opacity-80">{count}</span>
              </button>
            ))}
          </div>

          {/* REQUEST CARDS */}
          {filteredRequests.length > 0 ? (
            <div className="space-y-4">
              {filteredRequests.map((request) => {
                const delivered = isDelivered(request);
                const pending = needsResponse(request);

                return (
                  <div
                    key={request.id}
                    className={`border rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs ${
                      pending
                        ? "border-amber-300 bg-[#fffdf5]"
                        : "border-gray-200/80 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                      <span className="font-mono font-bold text-gray-500 text-[11px]">
                        {getReference(request)}
                      </span>

                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-md self-start ${
                          delivered
                            ? "bg-emerald-100 text-emerald-900"
                            : pending
                              ? "bg-amber-100 text-amber-900"
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        • {delivered ? "Delivered" : request.response_status || request.supply_status || request.status || "In progress"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-extrabold text-base text-gray-900 capitalize">
                        {request.commodity || "Commodity"}
                      </h3>
                      <p className="text-xs text-gray-500 font-medium">
                        {request.grade || request.spec || "Grade not specified"}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-1">
                      <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">
                          Proposed quantity
                        </p>
                        <p className="text-base font-black text-gray-900 mt-0.5">
                          {formatNumber(request.proposed_quantity)} {request.quantity_unit || ""}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">
                          Your commitment
                        </p>
                        <p className="text-base font-black text-emerald-800 mt-0.5">
                          {formatNumber(request.committed_quantity)} {request.quantity_unit || ""}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">
                          Required by
                        </p>
                        <p className="text-xs font-bold text-gray-800 mt-1">
                          {formatDate(request.required_delivery_date)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">
                          Drop-off point
                        </p>
                        <p className="text-xs font-bold text-gray-800 mt-1">
                          {getAggregationPoint(request.aggregation_point)}
                        </p>
                      </div>
                    </div>

                    {pending && request.response_deadline && (
                      <div className="text-[11px] text-amber-800 flex items-center gap-1">
                        <BiTimeFive className="w-4 h-4" />
                        Respond by {formatDate(request.response_deadline)}
                      </div>
                    )}

                    <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <button
                        disabled={actionLoading}
                        onClick={() =>
                          delivered
                            ? openDelivery(request)
                            : openRequest(request)
                        }
                        className="bg-[#0f4022] hover:bg-emerald-800 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
                      >
                        {delivered ? "View delivery details" : "Review request"}
                        <BiRightArrowAlt className="w-4 h-4" />
                      </button>

                      <p className="text-[10px] text-gray-400">
                        {delivered
                          ? "View the recorded delivery and verification details."
                          : "Review the request before making your decision."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
              <BiBell className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <h3 className="font-bold text-sm text-gray-800">
                No requests found
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                There are no requests in this category at the moment.
              </p>
            </div>
          )}

          {/* EDUCATIONAL FOOTER */}
          <div className="bg-[#f8faf9] border border-gray-200/80 rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-gray-900">
              What is a supply request?
            </h4>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              HarvestLink sends you supply requests when a buyer's demand
              matches your supply record. You can accept and commit a quantity,
              or decline if you cannot supply. Your response is recorded only
              after you confirm it.
            </p>
          </div>
        </div>
      )}

      {/* ==========================================
          VIEW 2: REQUEST REVIEW
         ========================================== */}
      {view === "review" && selectedRequest && (
        <div className="space-y-6">
          <button
            onClick={backToList}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-semibold"
          >
            <BiLeftArrowAlt className="w-4 h-4" />
            Back to requests
          </button>

          <div className="space-y-1">
            <p className="text-[10px] font-mono font-bold text-gray-400">
              {getReference(selectedRequest)}
            </p>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight capitalize">
              Match request — {selectedRequest.commodity}
            </h1>
            <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold px-2 py-1 rounded-md mt-1">
              <BiTimeFive className="w-3 h-3" />
              {selectedRequest.response_deadline
                ? `Respond by ${formatDate(selectedRequest.response_deadline)}`
                : "Awaiting your response"}
            </span>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="bg-[#0f4022] text-white px-5 py-3 text-[10px] font-bold uppercase tracking-wider">
              Supply request details
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase block">
                  Commodity
                </span>
                <p className="font-extrabold text-lg text-gray-900 mt-1 capitalize">
                  {selectedRequest.commodity || "Not specified"}
                </p>
              </div>

              <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase block">
                  Grade / specification
                </span>
                <p className="font-extrabold text-gray-900 mt-1">
                  {selectedRequest.grade || selectedRequest.spec || "Not specified"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase block">
                    Proposed quantity
                  </span>
                  <p className="text-xl font-black text-gray-900 mt-1">
                    {formatNumber(selectedRequest.proposed_quantity)} {quantityUnit}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase block">
                    Buyer requirement
                  </span>
                  <p className="text-xl font-black text-gray-900 mt-1">
                    {formatNumber(selectedRequest.buyer_required_quantity)} {quantityUnit}
                  </p>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase block">
                  Required delivery date
                </span>
                <p className="font-extrabold text-gray-900 mt-1">
                  {formatDate(selectedRequest.required_delivery_date)}
                </p>
              </div>

              <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase block">
                  Aggregation hub
                </span>
                <p className="font-extrabold text-gray-900 mt-1">
                  {getAggregationPoint(selectedRequest.aggregation_point)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-2 text-xs">
            <h3 className="font-bold text-emerald-950">
              Your proposed contribution
            </h3>
            <p className="text-3xl font-black text-emerald-900">
              {formatNumber(selectedRequest.proposed_quantity)} {quantityUnit}
            </p>
            <p className="text-[11px] text-emerald-900/80">
              This is the quantity proposed for your supply contribution.
              You can review the amount before confirming your commitment.
            </p>
          </div>

          {selectedRequest.guide_price !== undefined &&
            selectedRequest.guide_price !== null && (
              <div className="bg-white border border-gray-200 rounded-2xl p-5 text-xs">
                <span className="text-[10px] text-gray-400 font-bold uppercase">
                  Indicative guide price
                </span>
                <p className="text-xl font-black text-gray-900 mt-1">
                  ₦{formatNumber(selectedRequest.guide_price)}
                  <span className="text-xs font-medium text-gray-500">
                    {" "}per {quantityUnit || "unit"}
                  </span>
                </p>
                <p className="text-[10px] text-gray-400 mt-1">
                  Subject to verification and commercial agreement.
                </p>
              </div>
            )}

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-[11px] text-gray-600">
            You are free to accept or decline this request based on your
            actual available supply. No commitment is recorded until you
            confirm it.
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-gray-700">
              Reason for declining (optional)
            </label>
            <textarea
              value={declineReason}
              onChange={(event) => setDeclineReason(event.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Tell us why you cannot fulfil this request..."
              className="w-full border border-gray-200 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-[#0f4022]"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              disabled={actionLoading}
              onClick={declineRequest}
              className="w-full sm:w-1/3 bg-white hover:bg-red-50 border border-red-300 text-red-700 font-bold py-3 px-4 rounded-xl text-xs disabled:opacity-50"
            >
              Decline request
            </button>

            <button
              disabled={actionLoading}
              onClick={() => setView("commit-form")}
              className="w-full sm:w-2/3 bg-[#0f4022] hover:bg-emerald-800 text-white font-bold py-3 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              Review my contribution
              <BiRightArrowAlt className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          VIEW 3: COMMITMENT FORM
         ========================================== */}
      {view === "commit-form" && selectedRequest && (
        <div className="space-y-6">
          <button
            onClick={() => setView("review")}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-semibold"
          >
            <BiLeftArrowAlt className="w-4 h-4" />
            Back to request details
          </button>

          <div className="space-y-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              How much can you commit?
            </h1>
            <p className="text-xs text-gray-500 font-medium">
              Enter the quantity of{" "}
              <strong className="text-gray-900 capitalize">
                {selectedRequest.commodity}
              </strong>{" "}
              you can deliver.
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[10px] text-gray-400 font-bold uppercase block">
                Proposed by HarvestLink
              </span>
              <p className="text-xl font-black text-gray-900 mt-1">
                {formatNumber(selectedRequest.proposed_quantity)} {quantityUnit}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 font-bold uppercase block">
                Aggregation hub
              </span>
              <p className="font-extrabold text-gray-900 mt-1">
                {getAggregationPoint(selectedRequest.aggregation_point)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <label className="block text-xs font-bold text-gray-900">
              Your commitment ({quantityUnit || "quantity"})
            </label>

            <div className="flex items-center gap-3">
              <input
                type="number"
                min="0.01"
                step="any"
                max={
                  selectedRequest.proposed_quantity !== undefined
                    ? Number(selectedRequest.proposed_quantity)
                    : undefined
                }
                value={commitmentQty}
                onChange={(event) => setCommitmentQty(event.target.value)}
                className="w-40 p-3 text-center text-lg font-extrabold border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f4022]"
              />
              <span className="text-xs font-bold text-gray-600">
                {quantityUnit}
              </span>
            </div>

            {selectedRequest.proposed_quantity !== undefined && (
              <p className="text-[10px] text-gray-400">
                Maximum proposed quantity:{" "}
                {formatNumber(selectedRequest.proposed_quantity)} {quantityUnit}
              </p>
            )}
          </div>

          {guidePrice > 0 && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-1 text-xs">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                Estimated value at guide price
              </span>
              <p className="text-2xl font-black text-emerald-900">
                ₦{formatNumber(estimatedValue)}
              </p>
              <p className="text-[10px] text-gray-500 pt-1">
                Indicative estimate only. Final commercial terms may differ.
              </p>
            </div>
          )}

          <div className="bg-[#fffdf0] border border-amber-300/80 rounded-2xl p-4 text-xs">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={agreementAccepted}
                onChange={(event) =>
                  setAgreementAccepted(event.target.checked)
                }
                className="accent-[#0f4022] w-4 h-4 mt-0.5 rounded-md"
              />
              <span className="text-amber-950 font-medium leading-relaxed">
                I understand that by confirming, I am committing to deliver{" "}
                <strong className="font-extrabold">
                  {commitmentQty || "0"} {quantityUnit}
                </strong>{" "}
                of{" "}
                <strong className="font-extrabold capitalize">
                  {selectedRequest.commodity}
                </strong>{" "}
                to{" "}
                <strong className="font-extrabold">
                  {getAggregationPoint(selectedRequest.aggregation_point)}
                </strong>{" "}
                by{" "}
                <strong className="font-extrabold">
                  {formatDate(selectedRequest.required_delivery_date)}
                </strong>
                .
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              onClick={() => setView("review")}
              className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold px-5 py-3 rounded-xl text-xs"
            >
              Cancel
            </button>

            <button
              disabled={
                actionLoading ||
                !agreementAccepted ||
                !commitmentQty ||
                Number(commitmentQty) <= 0
              }
              onClick={confirmCommitment}
              className="bg-[#0f4022] hover:bg-emerald-800 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl text-xs transition-colors"
            >
              {actionLoading
                ? "Submitting..."
                : `Confirm — commit ${commitmentQty || 0} ${quantityUnit}`}
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          VIEW 4: CONFIRMATION
         ========================================== */}
      {view === "confirmation" && selectedRequest && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-2xl font-bold">
              <BiCheck />
            </div>

            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Commitment confirmed
            </h1>

            <p className="text-xs text-gray-500 leading-relaxed">
              {successMessage}
            </p>
          </div>

          <div className="border border-emerald-800/30 rounded-2xl overflow-hidden shadow-xs">
            <div className="bg-[#0f4022] text-white p-4">
              <span className="text-[9px] text-emerald-200 font-bold uppercase block">
                SUPPLY COMMITMENT RECORDED
              </span>
              <p className="text-base font-black font-mono">
                {getReference(selectedRequest)}
              </p>
            </div>

            <div className="p-5 space-y-4 bg-white text-xs">
              <div>
                <span className="bg-emerald-100 text-emerald-900 text-[10px] font-extrabold px-2.5 py-1 rounded-md">
                  • SUPPLY COMMITTED
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-400">Commodity</span>
                <span className="font-extrabold text-gray-900 capitalize">
                  {selectedRequest.commodity}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-400">Grade</span>
                <span className="font-extrabold text-gray-900 text-right">
                  {selectedRequest.grade || selectedRequest.spec || "Not specified"}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-400">Committed quantity</span>
                <span className="font-black text-emerald-800 text-sm">
                  {formatNumber(selectedRequest.committed_quantity ?? commitmentQty)} {quantityUnit}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-400">Required delivery date</span>
                <span className="font-extrabold text-gray-900 text-right">
                  {formatDate(selectedRequest.required_delivery_date)}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-400">Aggregation point</span>
                <span className="font-extrabold text-gray-900 text-right">
                  {getAggregationPoint(selectedRequest.aggregation_point)}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#fffdf0] border border-amber-300/80 rounded-2xl p-4 space-y-1 text-xs">
            <h4 className="font-bold text-amber-900 flex items-center gap-1.5">
              <BiTimeFive />
              Awaiting physical delivery and verification
            </h4>
            <p className="text-[11px] text-amber-900/80 leading-relaxed">
              Your commitment has been recorded. Your supply must still be
              received and verified at the aggregation point.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={backToList}
              className="bg-[#0f4022] hover:bg-emerald-800 text-white font-bold px-5 py-2.5 rounded-xl text-xs"
            >
              View all requests
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          VIEW 5: DELIVERY DETAILS
         ========================================== */}
      {view === "delivered-details" && selectedRequest && (
        <div className="space-y-6">
          <button
            onClick={backToList}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-semibold"
          >
            <BiLeftArrowAlt className="w-4 h-4" />
            Back to requests
          </button>

          <div className="space-y-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Delivery details
            </h1>
            <p className="text-xs font-mono font-bold text-gray-400">
              {getReference(selectedRequest)}
            </p>
          </div>

          {deliveryDetails && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-emerald-50 p-4 border-b border-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2">
                <BiCheckCircle className="w-5 h-5 text-emerald-700" />
                <span>
                  {deliveryDetails.status || "Delivery information retrieved"}
                </span>
              </div>

              <div className="p-6 space-y-4 text-xs">
                {[
                  ["Commodity", deliveryDetails.commodity],
                  ["Grade", deliveryDetails.grade],
                  [
                    "Committed quantity",
                    deliveryDetails.committed_quantity,
                  ],
                  [
                    "Received quantity",
                    deliveryDetails.received_quantity,
                  ],
                  [
                    "Verified quantity",
                    deliveryDetails.verified_quantity,
                  ],
                  [
                    "Quantity unit",
                    deliveryDetails.quantity_unit,
                  ],
                  [
                    "Required delivery date",
                    deliveryDetails.required_delivery_date
                      ? formatDate(deliveryDetails.required_delivery_date)
                      : undefined,
                  ],
                  [
                    "Aggregation point",
                    getAggregationPoint(deliveryDetails.aggregation_point),
                  ],
                ]
                  .filter(([, value]) => value !== undefined && value !== null && value !== "")
                  .map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="flex justify-between gap-4 border-b border-gray-100 pb-3"
                    >
                      <span className="text-gray-400">{label}</span>
                      <span className="font-extrabold text-gray-900 text-right">
                        {String(value)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <button
            onClick={backToList}
            className="bg-[#0f4022] hover:bg-emerald-800 text-white font-bold px-5 py-3 rounded-xl text-xs"
          >
            Back to requests
          </button>
        </div>
      )}
    </div>
  );
}
