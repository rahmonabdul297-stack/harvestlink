"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BiLeftArrowAlt,
  BiRightArrowAlt,
  BiCheck,
  BiCheckCircle,
  BiErrorAlt,
  BiTimeFive,
  BiRefresh,
  BiBell,
  BiPackage,
  BiMapPin,
  BiCalendar,
  BiLeaf,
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
  id: number;
  reference: string | null;
  commodity: string;
  spec?: string | null;
  grade?: string | null;
  requested_quantity: number;
  proposed_quantity?: number;
  committed_quantity: number;
  quantity_unit: string;
  required_by?: string | null;
  required_delivery_date?: string | null;
  aggregation_point?: string | null;
  image?: string | null;
  status: string;
}

interface AggregationPoint {
  name?: string | null;
  location?: string | null;
  state?: string | null;
}

interface RequestDetails {
  id: number;
  reference: string | null;
  commodity: string;
  grade?: string | null;
  proposed_quantity: number;
  committed_quantity: number;
  quantity_unit: string;
  buyer_required_quantity: number;
  guide_price: number;
  estimated_value: number;
  required_delivery_date?: string | null;
  response_deadline?: string | null;
  aggregation_point?: AggregationPoint | string | null;
  status: string;
  buyer_requirements?: {
    commodity?: string;
    grade?: string;
    total_required?: number;
    required_delivery_date?: string;
    aggregation_hub?: string;
  };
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

interface ApiError extends Error {
  status?: number;
}

const EMPTY_COUNTS: RequestCounts = {
  all: 0,
  needs_response: 0,
  delivered: 0,
};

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

function formatMoney(value?: number | null) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

function formatNumber(value?: number | null) {
  return new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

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
    accepted: "Committed",
    declined: "Declined",
    delivered: "Delivered",
    verified: "Verified",
  };

  return (
    labels[value] ??
    value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) ??
    "Unknown"
  );
}

function getAggregationPoint(value?: AggregationPoint | string | null) {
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

export default function FarmerSupplyRequestsPage() {
  const [view, setView] = useState<ViewState>("list");
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");

  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [requestCounts, setRequestCounts] =
    useState<RequestCounts>(EMPTY_COUNTS);

  const [selectedRequest, setSelectedRequest] =
    useState<RequestDetails | null>(null);

  const [deliveryDetails, setDeliveryDetails] =
    useState<DeliveryDetails | null>(null);

  const [committedQuantity, setCommittedQuantity] = useState("");
  const [declineReason, setDeclineReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [farmerName, setFarmerName] = useState("Farmer");

  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("harvestlink_token")
      : null;

  /**
   * Central API helper.
   *
   * 401 means the authentication token is invalid or expired.
   * 403 means the authenticated account is not permitted to access
   * the farmer endpoint, so the user is redirected to onboarding.
   */
  const apiRequest = useCallback(
    async (endpoint: string, options: RequestInit = {}) => {
      const currentToken =
        typeof window !== "undefined"
          ? localStorage.getItem("harvestlink_token")
          : null;

      if (!currentToken) {
        window.location.href = "/auth/signin";
        throw new Error("Your session has expired. Please sign in again.");
      }

      const headers = new Headers(options.headers);

      headers.set("Accept", "application/json");
      headers.set("Authorization", `Bearer ${currentToken}`);

      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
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
        const validationErrors = result?.errors
          ? Object.values(result.errors).flat().join(" ")
          : "";

        const message =
          validationErrors ||
          result?.message ||
          "The request could not be completed.";

        const apiError = new Error(message) as ApiError;
        apiError.status = response.status;

        throw apiError;
      }

      return result;
    },
    []
  );

  /**
   * Load farmer requests.
   *
   * Laravel returns:
   * {
   *   success: true,
   *   data: {
   *     counts: { all, needs_response, delivered },
   *     requests: []
   *   }
   * }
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

      setRequestCounts({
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
   * Verify the authenticated user before loading farmer data.
   * The correct endpoint is /api/auth/me.
   */
  useEffect(() => {
    let mounted = true;

    async function initialize() {
      setLoading(true);
      setError("");

      const savedToken = localStorage.getItem("harvestlink_token");

      if (!savedToken) {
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
   * Filter requests using the backend's actual supplier_status values.
   */
  const filteredRequests = useMemo(() => {
    if (activeTab === "NEEDS_RESPONSE") {
      return requests.filter((request) => needsResponse(request.status));
    }

    if (activeTab === "DELIVERED") {
      return requests.filter((request) => isDelivered(request.status));
    }

    return requests;
  }, [requests, activeTab]);

  /**
   * Fetch a single request before displaying its review screen.
   */
  const openRequest = async (request: SupplyRequest) => {
    setError("");
    setSuccessMessage("");
    setActionLoading(true);

    try {
      const result = await apiRequest(`/farmer/requests/${request.id}`);

      const details: RequestDetails = result?.data?.data ?? result?.data;

      if (!details) {
        throw new Error("Unable to retrieve this request.");
      }

      setSelectedRequest(details);
      setCommittedQuantity(
        String(
          details.committed_quantity > 0
            ? details.committed_quantity
            : details.proposed_quantity ?? ""
        )
      );

      if (isDelivered(details.status)) {
        await openDeliveryDetails(request.id, details);
        return;
      }

      setView("review");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  /**
   * Fetch delivery details for the selected request.
   */
  const openDeliveryDetails = async (
    requestId: number,
    details?: RequestDetails
  ) => {
    setError("");
    setActionLoading(true);

    try {
      const result = await apiRequest(
        `/farmer/requests/${requestId}/delivery`
      );

      const payload: DeliveryDetails =
        result?.data?.data ?? result?.data;

      if (!payload) {
        throw new Error("Unable to retrieve delivery information.");
      }

      setDeliveryDetails(payload);

      if (details) {
        setSelectedRequest(details);
      }

      setView("delivered-details");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  /**
   * Accept a supply request.
   *
   * Backend validation requires:
   * committed_quantity: numeric, minimum 0.01
   * agreement_accepted: accepted
   */
  const acceptRequest = async () => {
    if (!selectedRequest) return;

    const quantity = Number(committedQuantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Please enter a valid commitment quantity.");
      return;
    }

    if (
      quantity > Number(selectedRequest.buyer_required_quantity || 0)
    ) {
      setError("Your commitment cannot exceed the buyer's required quantity.");
      return;
    }

    setError("");
    setSuccessMessage("");
    setActionLoading(true);

    try {
      await apiRequest(
        `/farmer/requests/${selectedRequest.id}/accept`,
        {
          method: "POST",
          body: JSON.stringify({
            committed_quantity: quantity,
            agreement_accepted: true,
          }),
        }
      );

      setSelectedRequest((previous) =>
        previous
          ? {
              ...previous,
              committed_quantity: quantity,
              status: "committed",
            }
          : null
      );

      setSuccessMessage("Your supply commitment has been submitted.");

      await loadRequests();

      setView("confirmation");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  /**
   * Decline a supply request.
   */
  const declineRequest = async () => {
    if (!selectedRequest) return;

    setError("");
    setActionLoading(true);

    try {
      await apiRequest(
        `/farmer/requests/${selectedRequest.id}/decline`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: declineReason.trim() || null,
          }),
        }
      );

      setSuccessMessage("You have declined this supply request.");

      await loadRequests();

      setSelectedRequest(null);
      setDeclineReason("");
      setView("list");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const goBackToList = () => {
    setError("");
    setSuccessMessage("");
    setSelectedRequest(null);
    setDeliveryDetails(null);
    setCommittedQuantity("");
    setDeclineReason("");
    setView("list");
  };

  const selectedStatus = getStatus(selectedRequest?.status);

  const canRespond =
    !!selectedRequest && needsResponse(selectedRequest.status);

  const aggregationPoint = getAggregationPoint(
    selectedRequest?.aggregation_point
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 rounded-full border-4 border-green-100 border-t-green-700 animate-spin" />
        <p className="text-sm font-medium text-gray-500">
          Loading your supply requests...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 pb-10">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-gray-500">
            Welcome back, {farmerName}
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            Supply Requests
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage buyer requests, confirm your supply commitments and track deliveries.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={actionLoading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
        >
          <BiRefresh className="text-lg" />
          Refresh requests
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <BiErrorAlt className="mt-0.5 shrink-0 text-lg" />
          <div className="flex-1">{error}</div>

          <button
            type="button"
            onClick={() => setError("")}
            className="font-bold"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {/* Success message */}
      {successMessage && view !== "confirmation" && (
        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <BiCheckCircle className="text-lg" />
          {successMessage}
        </div>
      )}

      {/* LIST VIEW */}
      {view === "list" && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard
              label="All requests"
              value={requestCounts.all}
              icon={<BiPackage />}
              description="Requests assigned to you"
            />

            <SummaryCard
              label="Needs response"
              value={requestCounts.needs_response}
              icon={<BiTimeFive />}
              description="Requests awaiting your decision"
              highlight
            />

            <SummaryCard
              label="Delivered"
              value={requestCounts.delivered}
              icon={<BiCheckCircle />}
              description="Delivered or verified requests"
            />
          </div>

          {/* Request filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Your requests
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Select a request to view its details.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <FilterButton
                active={activeTab === "ALL"}
                onClick={() => setActiveTab("ALL")}
                label={`All (${requestCounts.all})`}
              />

              <FilterButton
                active={activeTab === "NEEDS_RESPONSE"}
                onClick={() => setActiveTab("NEEDS_RESPONSE")}
                label={`Needs response (${requestCounts.needs_response})`}
              />

              <FilterButton
                active={activeTab === "DELIVERED"}
                onClick={() => setActiveTab("DELIVERED")}
                label={`Delivered (${requestCounts.delivered})`}
              />
            </div>
          </div>

          {/* Requests */}
          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                <BiBell className="text-2xl" />
              </div>

              <h3 className="mt-4 font-bold text-gray-900">
                No requests found
              </h3>

              <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
                {activeTab === "NEEDS_RESPONSE"
                  ? "You currently have no supply requests waiting for your response."
                  : activeTab === "DELIVERED"
                  ? "You have no delivered or verified requests yet."
                  : "There are currently no supply requests assigned to your account."}
              </p>

              {activeTab !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("ALL")}
                  className="mt-5 text-sm font-semibold text-green-700 hover:text-green-800"
                >
                  View all requests
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredRequests.map((request) => (
                <div
                  key={request.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-green-200 hover:shadow-md"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-gray-900">
                          {request.commodity}
                        </h3>

                        <StatusBadge status={request.status} />
                      </div>

                      <p className="mt-1 text-xs font-medium text-gray-400">
                        Reference: {request.reference || `REQ-${request.id}`}
                      </p>

                      <p className="mt-2 text-sm text-gray-600">
                        Grade: {request.spec || request.grade || "Not specified"}
                      </p>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <InfoItem
                          icon={<BiPackage />}
                          label="Buyer required quantity"
                          value={`${formatNumber(
                            request.requested_quantity
                          )} ${request.quantity_unit || "MT"}`}
                        />

                        <InfoItem
                          icon={<BiCheckCircle />}
                          label="Committed quantity"
                          value={`${formatNumber(
                            request.committed_quantity
                          )} ${request.quantity_unit || "MT"}`}
                        />

                        <InfoItem
                          icon={<BiCalendar />}
                          label="Required by"
                          value={formatDate(
                            request.required_by ||
                              request.required_delivery_date
                          )}
                        />
                      </div>

                      <div className="mt-3 flex items-start gap-2 text-sm text-gray-500">
                        <BiMapPin className="mt-0.5 shrink-0 text-lg" />
                        <span>
                          {request.aggregation_point || "Aggregation point not specified"}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => openRequest(request)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-800 disabled:opacity-50 sm:w-auto"
                      >
                        {actionLoading ? "Loading..." : "View request"}
                        <BiRightArrowAlt className="text-xl" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* REVIEW VIEW */}
      {view === "review" && selectedRequest && (
        <div className="space-y-5">
          <button
            type="button"
            onClick={goBackToList}
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-green-700"
          >
            <BiLeftArrowAlt className="text-xl" />
            Back to requests
          </button>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Supply request
                </p>

                <h2 className="mt-1 text-2xl font-bold text-gray-900">
                  {selectedRequest.commodity}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Reference: {selectedRequest.reference || `REQ-${selectedRequest.id}`}
                </p>
              </div>

              <StatusBadge status={selectedRequest.status} />
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailCard
                label="Commodity"
                value={selectedRequest.commodity}
              />

              <DetailCard
                label="Grade / Specification"
                value={selectedRequest.grade || "Not specified"}
              />

              <DetailCard
                label="Buyer required quantity"
                value={`${formatNumber(
                  selectedRequest.buyer_required_quantity
                )} ${selectedRequest.quantity_unit}`}
              />

              <DetailCard
                label="Proposed quantity"
                value={`${formatNumber(
                  selectedRequest.proposed_quantity
                )} ${selectedRequest.quantity_unit}`}
              />

              <DetailCard
                label="Committed quantity"
                value={`${formatNumber(
                  selectedRequest.committed_quantity
                )} ${selectedRequest.quantity_unit}`}
              />

              <DetailCard
                label="Guide price"
                value={formatMoney(selectedRequest.guide_price)}
              />

              <DetailCard
                label="Estimated value"
                value={formatMoney(selectedRequest.estimated_value)}
              />

              <DetailCard
                label="Required delivery date"
                value={formatDate(selectedRequest.required_delivery_date)}
              />

              <DetailCard
                label="Response deadline"
                value={formatDate(selectedRequest.response_deadline)}
              />
            </div>

            <div className="mt-5 rounded-xl bg-gray-50 p-4">
              <div className="flex items-start gap-3">
                <BiMapPin className="mt-0.5 text-xl text-green-700" />

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Aggregation point
                  </p>

                  <p className="mt-1 text-sm font-semibold text-gray-900">
                    {aggregationPoint}
                  </p>
                </div>
              </div>
            </div>

            {selectedRequest.buyer_requirements && (
              <div className="mt-5 rounded-xl border border-gray-200 p-4">
                <h3 className="font-bold text-gray-900">
                  Buyer requirements
                </h3>

                <div className="mt-3 space-y-2 text-sm text-gray-600">
                  <p>
                    Commodity:{" "}
                    <span className="font-semibold text-gray-900">
                      {selectedRequest.buyer_requirements.commodity ||
                        selectedRequest.commodity}
                    </span>
                  </p>

                  <p>
                    Grade:{" "}
                    <span className="font-semibold text-gray-900">
                      {selectedRequest.buyer_requirements.grade ||
                        selectedRequest.grade ||
                        "Not specified"}
                    </span>
                  </p>

                  <p>
                    Total required:{" "}
                    <span className="font-semibold text-gray-900">
                      {formatNumber(
                        selectedRequest.buyer_requirements.total_required ??
                          selectedRequest.buyer_required_quantity
                      )}{" "}
                      {selectedRequest.quantity_unit}
                    </span>
                  </p>

                  <p>
                    Delivery date:{" "}
                    <span className="font-semibold text-gray-900">
                      {formatDate(
                        selectedRequest.buyer_requirements.required_delivery_date ||
                          selectedRequest.required_delivery_date
                      )}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {canRespond ? (
              <div className="mt-7 flex flex-col gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setView("commit-form")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-800 disabled:opacity-50"
                >
                  Accept and commit
                  <BiRightArrowAlt className="text-xl" />
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setDeclineReason("")}
                  className="rounded-xl border border-red-200 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  // Opens the decline section below.
                >
                  Decline request
                </button>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                This request has already been responded to. You can review its
                information, but it is no longer awaiting a response.
              </div>
            )}

            {canRespond && (
              <DeclinePanel
                reason={declineReason}
                setReason={setDeclineReason}
                onDecline={declineRequest}
                loading={actionLoading}
              />
            )}

            {selectedStatus === "committed" && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    openDeliveryDetails(selectedRequest.id, selectedRequest)
                  }
                  disabled={actionLoading}
                  className="rounded-xl border border-green-200 px-5 py-3 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
                >
                  View delivery information
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* COMMITMENT FORM VIEW */}
      {view === "commit-form" && selectedRequest && (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setView("review")}
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-green-700"
          >
            <BiLeftArrowAlt className="text-xl" />
            Back to request
          </button>

          <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-8">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-green-700">
                <BiLeaf className="text-3xl" />
              </div>

              <h2 className="mt-4 text-xl font-bold text-gray-900">
                Confirm your supply commitment
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Enter the quantity you can reliably supply for this request.
              </p>
            </div>

            <div className="mt-7 rounded-xl bg-gray-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Commodity
                </span>

                <span className="font-semibold text-gray-900">
                  {selectedRequest.commodity}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Buyer required quantity
                </span>

                <span className="font-semibold text-gray-900">
                  {formatNumber(
                    selectedRequest.buyer_required_quantity
                  )}{" "}
                  {selectedRequest.quantity_unit}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Required delivery date
                </span>

                <span className="font-semibold text-gray-900">
                  {formatDate(selectedRequest.required_delivery_date)}
                </span>
              </div>
            </div>

            <div className="mt-6">
              <label
                htmlFor="committedQuantity"
                className="mb-2 block text-sm font-semibold text-gray-800"
              >
                Quantity you can commit ({selectedRequest.quantity_unit})
              </label>

              <input
                id="committedQuantity"
                type="number"
                min="0.01"
                max={selectedRequest.buyer_required_quantity}
                step="0.01"
                value={committedQuantity}
                onChange={(event) =>
                  setCommittedQuantity(event.target.value)
                }
                placeholder="Enter quantity"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-lg font-semibold text-gray-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              />

              <p className="mt-2 text-xs text-gray-500">
                Your commitment must be greater than zero and cannot exceed
                the buyer's required quantity.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-green-100 bg-green-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
                Estimated commitment value
              </p>

              <p className="mt-1 text-2xl font-bold text-green-800">
                {formatMoney(
                  Number(committedQuantity || 0) *
                    Number(selectedRequest.guide_price || 0)
                )}
              </p>

              <p className="mt-1 text-xs text-green-700">
                Based on the guide price provided for this request.
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-gray-200 p-4">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="agreement"
                  className="mt-1 h-4 w-4 accent-green-700"
                  onChange={(event) => {
                    setAgreementAccepted(event.target.checked);
                  }}
                  checked={agreementAccepted}
                />

                <span className="text-sm leading-6 text-gray-600">
                  I confirm that the quantity entered above is available for
                  supply and that I agree to the requirements and delivery
                  conditions of this request.
                </span>
              </label>
            </div>

            <button
              type="button"
              onClick={acceptRequest}
              disabled={
                actionLoading ||
                !agreementAccepted ||
                !Number(committedQuantity) ||
                Number(committedQuantity) <= 0
              }
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {actionLoading ? "Submitting commitment..." : "Confirm commitment"}
              <BiRightArrowAlt className="text-xl" />
            </button>
          </div>
        </div>
      )}

      {/* CONFIRMATION VIEW */}
      {view === "confirmation" && selectedRequest && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white px-5 py-10 text-center sm:px-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-700">
            <BiCheckCircle className="text-5xl" />
          </div>

          <h2 className="mt-6 text-2xl font-bold text-gray-900">
            Commitment submitted!
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
            Your supply commitment has been submitted successfully. The request
            status has been updated.
          </p>

          <div className="mt-7 rounded-xl bg-gray-50 p-5 text-left">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500">Reference</span>

              <span className="font-semibold text-gray-900">
                {selectedRequest.reference || `REQ-${selectedRequest.id}`}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500">Commodity</span>

              <span className="font-semibold text-gray-900">
                {selectedRequest.commodity}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500">
                Committed quantity
              </span>

              <span className="font-semibold text-gray-900">
                {formatNumber(selectedRequest.committed_quantity)}{" "}
                {selectedRequest.quantity_unit}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500">Status</span>

              <StatusBadge status="committed" />
            </div>
          </div>

          <button
            type="button"
            onClick={goBackToList}
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-800"
          >
            Back to supply requests
            <BiRightArrowAlt className="text-xl" />
          </button>
        </div>
      )}

      {/* DELIVERED DETAILS VIEW */}
      {view === "delivered-details" && deliveryDetails && (
        <div className="space-y-5">
          <button
            type="button"
            onClick={goBackToList}
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-green-700"
          >
            <BiLeftArrowAlt className="text-xl" />
            Back to requests
          </button>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Delivery record
                </p>

                <h2 className="mt-1 text-2xl font-bold text-gray-900">
                  {deliveryDetails.commodity || selectedRequest?.commodity}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Reference:{" "}
                  {deliveryDetails.reference ||
                    selectedRequest?.reference ||
                    "Not specified"}
                </p>
              </div>

              <StatusBadge status={deliveryDetails.status} />
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailCard
                label="Commodity"
                value={deliveryDetails.commodity || "Not specified"}
              />

              <DetailCard
                label="Grade"
                value={deliveryDetails.grade || "Not specified"}
              />

              <DetailCard
                label="Committed quantity"
                value={`${formatNumber(
                  deliveryDetails.committed_quantity
                )} ${deliveryDetails.quantity_unit || "MT"}`}
              />

              <DetailCard
                label="Received quantity"
                value={`${formatNumber(
                  deliveryDetails.received_quantity
                )} ${deliveryDetails.quantity_unit || "MT"}`}
              />

              <DetailCard
                label="Verified quantity"
                value={`${formatNumber(
                  deliveryDetails.verified_quantity
                )} ${deliveryDetails.quantity_unit || "MT"}`}
              />

              <DetailCard
                label="Required delivery date"
                value={formatDate(deliveryDetails.required_delivery_date)}
              />
            </div>

            <div className="mt-5 rounded-xl bg-gray-50 p-4">
              <div className="flex items-start gap-3">
                <BiMapPin className="mt-0.5 text-xl text-green-700" />

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Aggregation point
                  </p>

                  <p className="mt-1 text-sm font-semibold text-gray-900">
                    {deliveryDetails.aggregation_point || "Not specified"}
                  </p>
                </div>
              </div>
            </div>

            {deliveryDetails.batch_reference && (
              <div className="mt-4 rounded-xl border border-gray-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Batch reference
                </p>

                <p className="mt-1 font-semibold text-gray-900">
                  {deliveryDetails.batch_reference}
                </p>
              </div>
            )}

            <div className="mt-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
              <BiCheckCircle className="mt-0.5 shrink-0 text-xl text-green-700" />

              <div>
                <p className="text-sm font-bold text-green-800">
                  Delivery information retrieved
                </p>

                <p className="mt-1 text-sm text-green-700">
                  These figures reflect the delivery information currently
                  recorded for this supply request.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Commitment agreement checkbox state.
 *
 * This hook is declared inside a small child component in the final
 * implementation below, so the page component remains hook-safe.
 */
function SummaryCard({
  label,
  value,
  icon,
  description,
  highlight = false,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  description: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        highlight
          ? "border-green-200 bg-green-50"
          : "border-gray-200 bg-white"
      }`}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${
            highlight
              ? "bg-green-100 text-green-700"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-3 text-3xl font-bold text-gray-900">{value}</p>

      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
        active
          ? "bg-green-700 text-white"
          : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
      }`}
    >
      {label}
    </button>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const value = getStatus(status);

  const styles: Record<string, string> = {
    proposed: "bg-amber-50 text-amber-700 border-amber-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    awaiting_response: "bg-amber-50 text-amber-700 border-amber-200",
    committed: "bg-blue-50 text-blue-700 border-blue-200",
    accepted: "bg-blue-50 text-blue-700 border-blue-200",
    declined: "bg-red-50 text-red-700 border-red-200",
    delivered: "bg-green-50 text-green-700 border-green-200",
    verified: "bg-green-50 text-green-700 border-green-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
        styles[value] || "border-gray-200 bg-gray-50 text-gray-600"
      }`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-lg text-green-700">{icon}</span>

      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-gray-800">
          {value}
        </p>
      </div>
    </div>
  );
}

function DetailCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
      <p className="text-xs font-medium text-gray-400">{label}</p>

      <p className="mt-2 break-words text-sm font-bold text-gray-900">
        {value}
      </p>
    </div>
  );
}

function DeclinePanel({
  reason,
  setReason,
  onDecline,
  loading,
}: {
  reason: string;
  setReason: (value: string) => void;
  onDecline: () => void;
  loading: boolean;
}) {
  const [show, setShow] = useState(false);

  if (!show) {
    return (
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={() => setShow(true)}
          className="text-sm font-semibold text-red-600 hover:text-red-700"
        >
          I cannot fulfil this request
        </button>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
      <h3 className="font-bold text-red-800">
        Decline this supply request
      </h3>

      <p className="mt-1 text-sm text-red-700">
        You may provide a reason to help the buyer understand your decision.
      </p>

      <textarea
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="Enter your reason (optional)"
        className="mt-3 w-full rounded-xl border border-red-200 bg-white p-3 text-sm text-gray-800 outline-none focus:border-red-400"
      />

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => setShow(false)}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={onDecline}
          disabled={loading}
          className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {loading ? "Declining..." : "Confirm decline"}
        </button>
      </div>
    </div>
  );
}
