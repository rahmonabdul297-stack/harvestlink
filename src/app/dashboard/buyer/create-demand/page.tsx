
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BiCheck,
  BiLeftArrowAlt,
  BiRightArrowAlt,
  BiLoaderAlt,
} from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

type FormData = {
  commodity: string;
  quantity: string;
  quantityUnit: "MT" | "KG" | "BAGS";
  grade: string;
  additionalSpec: string;
  originState: string;
  locality: string;
  hub: string;
  destination: string;
  deliveryDate: string;
};

type ApiResult = {
  success?: boolean;
  message?: string;
  data?: {
    demand?: {
      id?: number;
      reference?: string;
      demand_reference?: string;
      [key: string]: unknown;
    };
    reference?: string;
    demand_reference?: string;
    [key: string]: unknown;
  };
  errors?: Record<string, string[]>;
};

const commodities = [
  {
    id: "cocoa",
    title: "Cocoa",
    region: "West Africa",
    tags: ["Grade 1", "Grade 2", "Fermented", "Dried"],
    image:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=400&auto=format&fit=crop",
  },
  {
    id: "cashew",
    title: "Cashew",
    region: "Nigeria | West Africa",
    tags: ["Grade A", "Grade B", "Export grade", "Local grade"],
    image:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSIwPXO7DXJvwLTq1ODEUXL3Rv8y3v2_pxDOfgBxfhiCA&s=10",
  },
  {
    id: "sesame",
    title: "Sesame",
    region: "Benue | Nigeria",
    tags: ["White", "Mixed", "Natural", "Cleaned"],
    image:
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=400&auto=format&fit=crop",
  },
];

const steps = [
  { num: 1, label: "Commodity" },
  { num: 2, label: "Quality" },
  { num: 3, label: "Origin" },
  { num: 4, label: "Delivery" },
  { num: 5, label: "Review" },
];

const initialForm: FormData = {
  commodity: "Cocoa",
  quantity: "4",
  quantityUnit: "BAGS",
  grade: "Grade 1 — Fermented & Dried",
  additionalSpec: "",
  originState: "Ondo State",
  locality: "Ile-Oluji, Ondo State",
  hub: "Ondo State Aggregation Hub — Akure",
  destination: "Apapa Export Terminal, Lagos",
  deliveryDate: "2027-01-25",
};

function formatDate(date: string) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getErrorMessage(data: ApiResult, fallback: string) {
  if (data.errors) {
    const firstError = Object.values(data.errors).flat()[0];
    if (firstError) return firstError;
  }

  return data.message || fallback;
}

export default function CreateDemandWizardPage() {
  const router = useRouter();

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<FormData>(initialForm);

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [successData, setSuccessData] = useState<ApiResult | null>(null);

  // Update form fields.
  const updateField = <K extends keyof FormData>(
    field: K,
    value: FormData[K]
  ) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // Authentication protection using /api/me.
  useEffect(() => {
    let active = true;

    const verifyBuyer = async () => {
      const token = localStorage.getItem("harvestlink_token");

      if (!token) {
        router.replace("/auth/signin");
        return;
      }

      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          router.replace("/auth/signin");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to verify your account. Please try again.");
        }

        const result = await response.json();
        const user = result?.data?.user;

        if (!user) {
          throw new Error("User information was not returned by the server.");
        }

        if (user.role !== "buyer") {
          router.replace("/onboarding");
          return;
        }

        localStorage.setItem("harvestlink_user", JSON.stringify(user));

        if (active) {
          setCheckingAuth(false);
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "Unable to verify your account."
          );
          setCheckingAuth(false);
        }
      }
    };

    verifyBuyer();

    return () => {
      active = false;
    };
  }, [router]);

  // Submit demand to Laravel.
  const submitDemand = async () => {
    setSubmitError("");

    const quantity = Number(formData.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setSubmitError("Please enter a valid quantity greater than zero.");
      setCurrentStep(1);
      return;
    }

    if (!formData.deliveryDate) {
      setSubmitError("Please select a delivery date.");
      setCurrentStep(4);
      return;
    }

    const token = localStorage.getItem("harvestlink_token");

    if (!token) {
      router.replace("/auth/signin");
      return;
    }

    const payload = {
      commodity: formData.commodity.toLowerCase(),
      quantity,
      quantity_unit: formData.quantityUnit,
      grade: formData.grade,
      additional_specification: formData.additionalSpec.trim() || null,
      origin_state: formData.originState,
      locality: formData.locality.trim() || null,
      aggregation_hub: formData.hub.trim(),
      destination: formData.destination.trim(),
      delivery_date: formData.deliveryDate,
    };

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/buyer/demands`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result: ApiResult = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("harvestlink_token");
        localStorage.removeItem("harvestlink_user");
        router.replace("/auth/signin");
        return;
      }

      if (response.status === 403) {
        throw new Error(
          result.message || "Your account is not authorised to create demands."
        );
      }

      if (!response.ok || result.success === false) {
        throw new Error(
          getErrorMessage(result, "Unable to submit your demand.")
        );
      }

      setSuccessData(result);
      setCurrentStep(6);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Something went wrong while submitting your demand."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const demandReference =
    successData?.data?.demand?.reference ||
    successData?.data?.demand?.demand_reference ||
    successData?.data?.reference ||
    successData?.data?.demand_reference ||
    null;

  const goToStep = (step: number) => {
    setSubmitError("");
    setCurrentStep(step);
  };

  // Authentication loading screen.
  if (checkingAuth) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <BiLoaderAlt className="w-8 h-8 animate-spin text-[#14532d]" />
        <p className="text-sm font-semibold text-gray-600">
          Verifying your buyer account...
        </p>
      </div>
    );
  }

  // Authentication error screen.
  if (authError) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white border border-red-200 rounded-2xl p-6 text-center">
        <h2 className="font-bold text-gray-900">Unable to verify account</h2>
        <p className="text-sm text-red-600 mt-2">{authError}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 bg-[#14532d] text-white rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto font-sans text-gray-900 py-6 px-4 space-y-6">
      {/* Header */}
      {currentStep !== 6 && (
        <div className="space-y-2">
          <Link
            href="/dashboard/buyer"
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 font-medium"
          >
            <BiLeftArrowAlt className="w-4 h-4" />
            Back to dashboard
          </Link>

          <h1 className="text-2xl font-black tracking-tight">
            Create sourcing demand
          </h1>

          <p className="text-xs text-gray-500 leading-relaxed">
            Define your commercial sourcing requirement. HarvestLink will
            identify and coordinate eligible supply for your review.
          </p>
        </div>
      )}

      {/* Progress */}
      {currentStep !== 6 && (
        <div className="grid grid-cols-5 gap-2 bg-white border border-gray-200 rounded-2xl p-1.5 shadow-xs">
          {steps.map((step) => {
            const completed = currentStep > step.num;
            const current = currentStep === step.num;

            return (
              <button
                key={step.num}
                type="button"
                disabled={!completed}
                onClick={() => completed && goToStep(step.num)}
                className={`py-2 px-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                  current
                    ? "bg-[#14532d] text-white"
                    : completed
                    ? "bg-emerald-100 text-emerald-900"
                    : "text-gray-400"
                }`}
              >
                <span className="w-4 h-4 rounded-full text-[10px] flex items-center justify-center bg-black/10">
                  {completed ? <BiCheck /> : step.num}
                </span>
                <span className="hidden sm:inline">{step.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* API submission error */}
      {submitError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <strong>Unable to continue:</strong> {submitError}
        </div>
      )}

      {/* STEP 1: COMMODITY */}
      {currentStep === 1 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs max-w-xl">
          <div>
            <h2 className="text-lg font-bold">What do you need?</h2>
            <p className="text-xs text-gray-500 mt-1">
              Select your commodity and specify the required quantity.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold">Commodity</label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {commodities.map((item) => {
                const selected = formData.commodity === item.title;

                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => updateField("commodity", item.title)}
                    className={`text-left border rounded-2xl p-3 transition-all ${
                      selected
                        ? "border-[#14532d] ring-2 ring-[#14532d]/20 bg-emerald-50/20"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-24 object-cover rounded-xl mb-2"
                    />
                    <h4 className="font-bold text-xs">{item.title}</h4>
                    <p className="text-[10px] text-gray-400 mb-2">
                      {item.region}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[9px] bg-emerald-50 text-emerald-800 border border-emerald-100 px-1.5 py-0.5 rounded-md"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold">
              Required quantity
            </label>

            <div className="flex gap-2">
              <input
                type="number"
                min="0.01"
                step="any"
                value={formData.quantity}
                onChange={(e) => updateField("quantity", e.target.value)}
                placeholder="Enter quantity"
                className="flex-1 min-w-0 px-4 py-3 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532d]"
              />

              <select
                value={formData.quantityUnit}
                onChange={(e) =>
                  updateField(
                    "quantityUnit",
                    e.target.value as FormData["quantityUnit"]
                  )
                }
                className="px-3 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold"
              >
                <option value="MT">MT</option>
                <option value="KG">KG</option>
                <option value="BAGS">Bags</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t">
            <Link
              href="/dashboard/buyer"
              className="px-4 py-2.5 text-xs font-bold text-gray-600"
            >
              Cancel
            </Link>

            <button
              onClick={() => {
                if (Number(formData.quantity) <= 0) {
                  setSubmitError("Enter a valid quantity greater than zero.");
                  return;
                }
                goToStep(2);
              }}
              className="bg-[#14532d] text-white font-bold px-6 py-2.5 rounded-xl text-xs"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: QUALITY */}
      {currentStep === 2 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs max-w-xl">
          <div>
            <h2 className="text-lg font-bold">Quality & specification</h2>
            <p className="text-xs text-gray-500 mt-1">
              Specify the quality grade required from suppliers.
            </p>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold">Grade</label>

            {[
              "Grade 1 — Fermented & Dried",
              "Grade 2 — Sun Dried",
              "Grade 3 — Fair Average Quality",
            ].map((grade) => (
              <label
                key={grade}
                className={`flex items-center gap-3 p-3.5 border rounded-xl cursor-pointer text-xs font-bold ${
                  formData.grade === grade
                    ? "bg-emerald-50 border-emerald-600 text-emerald-950"
                    : "border-gray-200 text-gray-700"
                }`}
              >
                <input
                  type="radio"
                  name="grade"
                  checked={formData.grade === grade}
                  onChange={() => updateField("grade", grade)}
                  className="accent-[#14532d]"
                />
                {grade}
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold">
              Additional specification{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>

            <textarea
              value={formData.additionalSpec}
              onChange={(e) =>
                updateField("additionalSpec", e.target.value)
              }
              placeholder="e.g. Moisture content below 8%, foreign matter below 0.5%"
              rows={4}
              maxLength={1000}
              className="w-full p-3.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532d]"
            />

            <p className="text-[10px] text-gray-400 text-right">
              {formData.additionalSpec.length}/1000 characters
            </p>
          </div>

          <div className="flex justify-between pt-4 border-t">
            <button
              onClick={() => goToStep(1)}
              className="px-4 py-2 text-xs font-bold border rounded-xl"
            >
              Back
            </button>

            <button
              onClick={() => goToStep(3)}
              className="bg-[#14532d] text-white font-bold px-6 py-2 rounded-xl text-xs"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: ORIGIN */}
      {currentStep === 3 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs max-w-xl">
          <div>
            <h2 className="text-lg font-bold">Preferred origin</h2>
            <p className="text-xs text-gray-500 mt-1">
              Specify where you prefer your agricultural supply to come from.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold">
                Preferred state of origin
              </label>

              <select
                value={formData.originState}
                onChange={(e) => updateField("originState", e.target.value)}
                className="w-full p-3 text-xs border border-gray-200 rounded-xl"
              >
                <option value="Ondo State">Ondo State</option>
                <option value="Cross River State">Cross River State</option>
                <option value="Osun State">Osun State</option>
                <option value="Benue State">Benue State</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold">
                Preferred locality (optional)
              </label>

              <input
                type="text"
                value={formData.locality}
                onChange={(e) => updateField("locality", e.target.value)}
                placeholder="e.g. Ile-Oluji, Ondo State"
                className="w-full p-3 text-xs border border-gray-200 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold">
                Aggregation hub
              </label>

              <input
                type="text"
                value={formData.hub}
                onChange={(e) => updateField("hub", e.target.value)}
                placeholder="Enter preferred aggregation hub"
                className="w-full p-3 text-xs border border-gray-200 rounded-xl"
              />
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-[11px] text-emerald-950">
              Your preferred origin is a sourcing preference, not a guaranteed
              supply commitment.
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t">
            <button
              onClick={() => goToStep(2)}
              className="px-4 py-2 text-xs font-bold border rounded-xl"
            >
              Back
            </button>

            <button
              onClick={() => goToStep(4)}
              className="bg-[#14532d] text-white font-bold px-6 py-2 rounded-xl text-xs"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: DELIVERY */}
      {currentStep === 4 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs max-w-xl">
          <div>
            <h2 className="text-lg font-bold">Delivery arrangement</h2>
            <p className="text-xs text-gray-500 mt-1">
              Where and when do you need the commodity delivered?
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold">Destination</label>

            <input
              type="text"
              value={formData.destination}
              onChange={(e) => updateField("destination", e.target.value)}
              placeholder="e.g. Apapa Export Terminal, Lagos"
              className="w-full p-3 text-xs border border-gray-200 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold">
              Required delivery date
            </label>

            <input
              type="date"
              min={new Date().toISOString().split("T")[0]}
              value={formData.deliveryDate}
              onChange={(e) => updateField("deliveryDate", e.target.value)}
              className="w-full p-3 text-xs border border-gray-200 rounded-xl"
            />
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-[11px] text-emerald-950">
            Your delivery date will be included in your demand so that
            potential supply arrangements can be assessed against your
            timeline.
          </div>

          <div className="flex justify-between pt-4 border-t">
            <button
              onClick={() => goToStep(3)}
              className="px-4 py-2 text-xs font-bold border rounded-xl"
            >
              Back
            </button>

            <button
              onClick={() => {
                if (
                  !formData.deliveryDate ||
                  formData.deliveryDate <
                    new Date().toISOString().split("T")[0]
                ) {
                  setSubmitError("Please select a valid future delivery date.");
                  return;
                }

                goToStep(5);
              }}
              className="bg-[#14532d] text-white font-bold px-6 py-2 rounded-xl text-xs"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: REVIEW */}
      {currentStep === 5 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs max-w-xl">
          <div>
            <h2 className="text-lg font-bold">Review your demand</h2>
            <p className="text-xs text-gray-500 mt-1">
              Check the information below before submitting your request.
            </p>
          </div>

          <div className="border border-gray-200 rounded-xl overflow-hidden text-xs divide-y divide-gray-100">
            {[
              ["Commodity", formData.commodity],
              [
                "Required quantity",
                `${formData.quantity} ${formData.quantityUnit}`,
              ],
              ["Grade", formData.grade],
              ["Additional specification", formData.additionalSpec || "—"],
              ["Preferred origin", formData.originState],
              ["Locality", formData.locality || "—"],
              ["Aggregation hub", formData.hub || "—"],
              ["Destination", formData.destination],
              ["Required delivery date", formatDate(formData.deliveryDate)],
            ].map(([label, value], index) => (
              <div
                key={label}
                className={`p-3 flex justify-between gap-4 ${
                  index % 2 === 0 ? "bg-gray-50/50" : "bg-white"
                }`}
              >
                <span className="text-gray-500 font-medium">{label}</span>
                <span className="font-bold text-gray-900 text-right max-w-[60%]">
                  {value}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => goToStep(1)}
              className="px-3 py-1.5 border rounded-lg"
            >
              Edit commodity
            </button>
            <button
              onClick={() => goToStep(2)}
              className="px-3 py-1.5 border rounded-lg"
            >
              Edit quality
            </button>
            <button
              onClick={() => goToStep(3)}
              className="px-3 py-1.5 border rounded-lg"
            >
              Edit origin
            </button>
            <button
              onClick={() => goToStep(4)}
              className="px-3 py-1.5 border rounded-lg"
            >
              Edit delivery
            </button>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900 leading-relaxed">
            After submission, your demand will be processed by HarvestLink.
            Any supplier matching and supply commitment will be subject to
            the applicable review and approval process.
          </div>

          <div className="flex items-center justify-between pt-4 border-t">
            <button
              onClick={() => goToStep(4)}
              disabled={submitting}
              className="px-4 py-2 text-xs font-bold border rounded-xl"
            >
              Back
            </button>

            <button
              onClick={submitDemand}
              disabled={submitting}
              className="bg-[#14532d] hover:bg-emerald-800 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-xl text-xs flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <BiLoaderAlt className="animate-spin w-4 h-4" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit demand
                  <BiRightArrowAlt className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 6: SUCCESS */}
      {currentStep === 6 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-10 space-y-6 shadow-xs max-w-xl">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-2xl">
              <BiCheck />
            </div>

            <h2 className="text-2xl font-black">
              Sourcing demand submitted
            </h2>

            <p className="text-xs text-gray-500 leading-relaxed">
              Your demand has been successfully received by HarvestLink.
            </p>
          </div>

          <div className="border border-emerald-800/30 rounded-2xl overflow-hidden">
            <div className="bg-[#14532d] text-white p-4">
              <p className="text-[10px] text-emerald-200 font-bold uppercase">
                DEMAND REFERENCE
              </p>

              <p className="text-base font-black">
                {demandReference || "Reference returned by API unavailable"}
              </p>

              <p className="text-[10px] text-emerald-200 mt-1">
                {successData?.message || "Demand submitted successfully"}
              </p>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Commodity</span>
                <strong>{formData.commodity}</strong>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Quantity</span>
                <strong>
                  {formData.quantity} {formData.quantityUnit}
                </strong>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Grade</span>
                <strong className="text-right">{formData.grade}</strong>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Origin</span>
                <strong>{formData.originState}</strong>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Destination</span>
                <strong className="text-right">{formData.destination}</strong>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Delivery date</span>
                <strong>{formatDate(formData.deliveryDate)}</strong>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950">
            <h4 className="font-bold mb-2">What happens next?</h4>
            <p>
              Your demand has been submitted. The next steps depend on
              HarvestLink's demand processing and supplier matching workflow.
              No supply commitment is implied by this submission.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/dashboard/buyer/orders"
              className="flex-1 bg-[#14532d] text-white font-bold px-5 py-3 rounded-xl text-xs text-center"
            >
              View my orders
            </Link>

            <Link
              href="/dashboard/buyer"
              className="flex-1 bg-white border border-gray-200 text-gray-800 font-bold px-5 py-3 rounded-xl text-xs text-center"
            >
              Back to dashboard
            </Link>

            <button
              onClick={() => {
                setFormData(initialForm);
                setSuccessData(null);
                setSubmitError("");
                setCurrentStep(1);
              }}
              className="flex-1 bg-white border border-gray-200 text-gray-800 font-bold px-5 py-3 rounded-xl text-xs"
            >
              Create another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
