
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BiCheck } from "react-icons/bi";
import { FiEyeOff } from "react-icons/fi";
import { FaEye } from "react-icons/fa";
import { BsArrowLeft, BsArrowRight } from "react-icons/bs";
import Logo from "@/src/components/logo";

type UserRole = "buyer" | "farmer" | "rider";

interface FormData {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  farmLocation: string;
  cooperativeName: string;
  companyName: string;
  vehicleType: string;
  licenseNumber: string;
}

interface ApiResponse {
  message?: string;
  token?: string;
  user?: Record<string, unknown>;
  data?: {
    token?: string;
    user?: Record<string, unknown>;
  };
  errors?: Record<string, string[]>;
}

const API_BASE_URL =
  "https://harvestlink-api-uqzw.onrender.com/api";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);

  const [role, setRole] = useState<UserRole>("buyer");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[]>
  >({});

  const [formData, setFormData] = useState<FormData>({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    farmLocation: "",
    cooperativeName: "",
    companyName: "",
    vehicleType: "Truck / Pickup",
    licenseNumber: "",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (fieldErrors[name]) {
      setFieldErrors((previous) => {
        const updated = { ...previous };
        delete updated[name];
        return updated;
      });
    }

    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");
    setFieldErrors({});

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage("Your passwords do not match.");
      return;
    }

    if (formData.password.length < 8) {
      setErrorMessage(
        "Your password must contain at least 8 characters."
      );
      return;
    }

    if (!formData.phone.trim()) {
      setErrorMessage("Please enter your phone number.");
      return;
    }

    if (
      role === "buyer" &&
      !formData.companyName.trim()
    ) {
      setErrorMessage(
        "Please enter your company or organization name."
      );
      return;
    }

    if (
      role === "farmer" &&
      !formData.farmLocation.trim()
    ) {
      setErrorMessage("Please enter your farm location.");
      return;
    }

    if (
      role === "rider" &&
      !formData.licenseNumber.trim()
    ) {
      setErrorMessage(
        "Please enter your driver's license or vehicle plate number."
      );
      return;
    }

    setIsSubmitting(true);

    let endpoint = "";

    const payload: Record<string, string> = {
      full_name: formData.fullName.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      password: formData.password,
      password_confirmation: formData.confirmPassword,
    };

    if (role === "buyer") {
      endpoint = "/auth/register/buyer";

      payload.company_name = formData.companyName.trim();
    }

    if (role === "farmer") {
      endpoint = "/auth/register/farmer";

      payload.farm_location = formData.farmLocation.trim();

      if (formData.cooperativeName.trim()) {
        payload.cooperative_union_name =
          formData.cooperativeName.trim();
      }
    }

    if (role === "rider") {
      endpoint = "/auth/register/logistics";

      const vehicleMap: Record<string, string> = {
        "Truck / Pickup": "Truck",
        "Mini Van": "Van",
        "Motorcycle / Tricycle": "Motorcycle",
        "Haulage Fleet Manager": "Other",
      };

      payload.vehicle_type =
        vehicleMap[formData.vehicleType] || "Other";

      payload.driver_license_or_plate =
        formData.licenseNumber.trim();
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result: ApiResponse = await response.json();

      if (!response.ok) {
        if (result.errors) {
          setFieldErrors(result.errors);
        }

        throw new Error(
          result.message ||
          `Registration failed. Server returned ${response.status}.`
        );
      }

      const token =
        result.token || result.data?.token;

      const user =
        result.user || result.data?.user;

      if (token) {
        localStorage.setItem(
          "harvestlink_token",
          token
        );
      }

      if (user) {
        localStorage.setItem(
          "harvestlink_user",
          JSON.stringify(user)
        );
      }

      setSuccessMessage(
        result.message ||
        "Your HarvestLink account has been created successfully!"
      );

      // Clear the form after successful registration.
      setFormData({
        fullName: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
        farmLocation: "",
        cooperativeName: "",
        companyName: "",
        vehicleType: "Truck / Pickup",
        licenseNumber: "",
      });

      console.log("HarvestLink registration successful:", result);

    } catch (error) {
      console.error("HarvestLink API Error:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to connect to the HarvestLink server. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 text-sm text-gray-900 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent transition-all placeholder:text-gray-300";

  const labelClass =
    "block text-xs font-semibold text-gray-700 mb-1.5";

  return (
    <div className="flex min-h-screen w-full font-sans antialiased bg-white">

      {/* LEFT BRAND COLUMN */}

      <div className="hidden lg:flex lg:w-[420px] xl:w-[480px] bg-[#14532d] text-white p-10 flex-col justify-between relative overflow-hidden">

        <div>
          <Logo />

          <div className="mt-12">
            <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
              From farm to fulfilment
            </h2>

            <div className="w-10 h-1 bg-amber-500 rounded my-3" />

            <h2 className="text-3xl font-extrabold tracking-tight text-amber-500 leading-tight">
              every step traceable.
            </h2>

            <p className="mt-6 text-emerald-100/90 text-sm leading-relaxed max-w-sm">
              HarvestLink coordinates sourcing,
              aggregation, verification and delivery
              of agricultural commodities across Nigeria.
            </p>
          </div>
        </div>

        <div>
          <div className="relative w-full h-44 rounded-xl overflow-hidden border border-emerald-600/40 shadow-xl">
            <img
              src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS8D_gyHRIjkLY4NYZBY7G9Y5_p2Auk8rN2DeDcBhwiWQ&s=10"
              alt="Nigerian Farmer in field"
              className="object-cover w-full h-full"
            />
          </div>

          <ul className="space-y-3 text-xs font-medium text-emerald-100 mt-5">

            <li className="flex items-center gap-2.5">
              <BiCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Verified sourcing from farmers and cooperatives
              </span>
            </li>

            <li className="flex items-center gap-2.5">
              <BiCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Physical batch verification at aggregation points
              </span>
            </li>

            <li className="flex items-center gap-2.5">
              <BiCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                End-to-end Order Passport traceability
              </span>
            </li>

          </ul>
        </div>
      </div>

      {/* RIGHT REGISTRATION COLUMN */}

      <div className="flex-1 flex flex-col justify-between p-6 sm:p-12 lg:p-16 max-w-2xl mx-auto w-full">

        <div className="w-full max-w-md mx-auto my-auto">

          {/* HEADER */}

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-emerald-800 tracking-tight uppercase">
              Create your account
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              Join HarvestLink to source, supply or coordinate
              agricultural commodities.
            </p>
          </div>

          {/* ROLE SELECTION */}

          <div className="mb-6">
            <label className={labelClass}>
              Select Your Role
            </label>

            <div className="grid grid-cols-3 gap-2 bg-gray-100 p-1 rounded-xl">

              <button
                type="button"
                onClick={() => setRole("buyer")}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  role === "buyer"
                    ? "bg-[#14532d] text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Buyer / User
              </button>

              <button
                type="button"
                onClick={() => setRole("farmer")}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  role === "farmer"
                    ? "bg-[#14532d] text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Farmer
              </button>

              <button
                type="button"
                onClick={() => setRole("rider")}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  role === "rider"
                    ? "bg-[#14532d] text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Rider / Logistics
              </button>

            </div>
          </div>

          {/* REGISTRATION FORM */}

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >

            {/* SUCCESS MESSAGE */}

            {successMessage && (
              <div
                role="status"
                className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm"
              >
                {successMessage}
              </div>
            )}

            {/* ERROR MESSAGE */}

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
              >
                {errorMessage}
              </div>
            )}

            {/* BACKEND VALIDATION ERRORS */}

            {Object.keys(fieldErrors).length > 0 && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                <p className="text-sm font-semibold text-red-700 mb-2">
                  Please correct the following:
                </p>

                {Object.entries(fieldErrors).map(
                  ([field, messages]) => (
                    <p
                      key={field}
                      className="text-xs text-red-700 mb-1"
                    >
                      <strong>{field}:</strong>{" "}
                      {messages.join(", ")}
                    </p>
                  )
                )}
              </div>
            )}

            {/* FULL NAME */}

            <div>
              <label className={labelClass}>
                Full name
              </label>

              <input
                type="text"
                name="fullName"
                required
                value={formData.fullName}
                onChange={handleChange}
                placeholder="Enter Your Full Name"
                className={inputClass}
              />
            </div>

            {/* EMAIL */}

            <div>
              <label className={labelClass}>
                Email address
              </label>

              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter Your Email"
                className={inputClass}
              />
            </div>

            {/* PHONE */}

            <div>
              <label className={labelClass}>
                Phone number
              </label>

              <input
                type="tel"
                name="phone"
                required
                value={formData.phone}
                onChange={handleChange}
                placeholder="+234 800 000 0000"
                className={inputClass}
              />
            </div>

            {/* FARMER FIELDS */}

            {role === "farmer" && (
              <>
                <div>
                  <label className={labelClass}>
                    Farm Location / State
                  </label>

                  <input
                    type="text"
                    name="farmLocation"
                    required
                    value={formData.farmLocation}
                    onChange={handleChange}
                    placeholder="e.g. Kaduna or Kano"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Cooperative / Union Name{" "}
                    <span className="text-gray-400 font-normal">
                      (optional)
                    </span>
                  </label>

                  <input
                    type="text"
                    name="cooperativeName"
                    value={formData.cooperativeName}
                    onChange={handleChange}
                    placeholder="e.g. Zaria Grain Farmers Union"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {/* BUYER FIELDS */}

            {role === "buyer" && (
              <div>
                <label className={labelClass}>
                  Company / Organization Name
                </label>

                <input
                  type="text"
                  name="companyName"
                  required
                  value={formData.companyName}
                  onChange={handleChange}
                  placeholder="e.g. Northern Agro Processing Ltd"
                  className={inputClass}
                />
              </div>
            )}

            {/* LOGISTICS FIELDS */}

            {role === "rider" && (
              <>
                <div>
                  <label className={labelClass}>
                    Vehicle Type
                  </label>

                  <select
                    name="vehicleType"
                    value={formData.vehicleType}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="Truck / Pickup">
                      Truck / Pickup
                    </option>

                    <option value="Mini Van">
                      Mini Van
                    </option>

                    <option value="Motorcycle / Tricycle">
                      Motorcycle / Tricycle
                    </option>

                    <option value="Haulage Fleet Manager">
                      Haulage Fleet Manager
                    </option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Driver License / Plate Number
                  </label>

                  <input
                    type="text"
                    name="licenseNumber"
                    required
                    value={formData.licenseNumber}
                    onChange={handleChange}
                    placeholder="e.g. ABC-123XY"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {/* PASSWORD */}

            <div>
              <label className={labelClass}>
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  minLength={8}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="At least 8 characters"
                  className={`${inputClass} pr-10`}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? (
                    <FiEyeOff className="w-4 h-4" />
                  ) : (
                    <FaEye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* CONFIRM PASSWORD */}

            <div>
              <label className={labelClass}>
                Confirm password
              </label>

              <input
                type="password"
                name="confirmPassword"
                required
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                className={inputClass}
              />
            </div>

            {/* SUBMIT BUTTON */}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 bg-[#14532d] hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <span>
                {isSubmitting
                  ? "Creating Account..."
                  : `Register as ${
                      role === "buyer"
                        ? "Buyer"
                        : role === "farmer"
                          ? "Farmer"
                          : "Logistics"
                    }`}
              </span>

              {!isSubmitting && (
                <BsArrowRight className="w-4 h-4" />
              )}
            </button>

          </form>

          {/* SIGN IN LINK */}

          <div className="mt-6 text-center text-xs text-gray-500">
            Already have an account?{" "}

            <Link
              href="/auth/signin"
              className="font-semibold text-gray-900 underline hover:text-emerald-700"
            >
              Sign in
            </Link>
          </div>

        </div>

        {/* FOOTER */}

        <div className="mt-8 text-center sm:text-left max-w-md mx-auto w-full">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-emerald-700 font-medium transition-colors"
          >
            <BsArrowLeft className="w-3.5 h-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

      </div>
    </div>
  );
}
