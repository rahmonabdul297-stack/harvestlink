
"use client";

import React, { useState } from "react";
import Link from "next/link";
import Logo from "@/src/components/logo";
import { BiCheck, BiLeftArrowAlt } from "react-icons/bi";
import { FaRegEye } from "react-icons/fa";
import { LuEyeClosed } from "react-icons/lu";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!form.identifier.trim() || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      // The API currently expects the login identifier as email.
      const payload = {
        email: form.identifier.trim(),
        password: form.password,
      };

      console.log("HarvestLink Login Payload:", {
        email: payload.email,
        password: "[HIDDEN]",
      });

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => null);

      console.log("HarvestLink Login Response:", result);

      if (!response.ok) {
        let message =
          result?.message ||
          "Login failed. Please check your credentials and try again.";

        if (result?.errors) {
          message = Object.values(result.errors)
            .flat()
            .join(" ");
        }

        throw new Error(message);
      }

      // Support common Laravel response structures.
      const token =
        result?.token ||
        result?.data?.token ||
        result?.access_token ||
        result?.data?.access_token;

      const user =
        result?.user ||
        result?.data?.user;

      if (!token) {
        throw new Error(
          "Login response received, but no authentication token was returned."
        );
      }

      // Save authentication details.
      localStorage.setItem("harvestlink_token", token);

      if (user) {
        localStorage.setItem(
          "harvestlink_user",
          JSON.stringify(user)
        );
      }

      setSuccess("Login successful! Redirecting...");

      // Your onboarding page can use the saved user role
      // to direct buyers, farmers and logistics users.
      setTimeout(() => {
        window.location.href = "/onboarding";
      }, 800);

    } catch (err) {
      console.error("HarvestLink Login Error:", err);

      if (err instanceof TypeError) {
        setError(
          "Unable to connect to HarvestLink. Please check your internet connection or try again later."
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white font-sans flex flex-col lg:flex-row text-gray-900">

      {/* LEFT BRANDING PANEL */}
      <div className="w-full lg:w-[42%] bg-[#14532d] text-white p-8 lg:p-12 xl:p-16 flex flex-col justify-between shrink-0 relative overflow-hidden">

        <div>
          <Logo lightMode={false} />
        </div>

        <div className="my-10 lg:my-0 space-y-6 max-w-md">

          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              From farm to fulfilment{" "}
              <span className="block border-b-2 border-amber-400/40 pb-2 text-amber-400 font-extrabold">
                every step traceable.
              </span>
            </h1>
          </div>

          <p className="text-emerald-100/80 text-xs sm:text-sm leading-relaxed font-normal">
            HarvestLink coordinates sourcing, aggregation,
            verification and delivery of agricultural commodities
            across Nigeria.
          </p>

          <div className="relative rounded-2xl overflow-hidden border border-emerald-600/40 shadow-xl my-6">
            <img
              src="https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?q=80&w=800&auto=format&fit=crop"
              alt="HarvestLink Farmer in Field"
              className="w-full h-44 sm:h-52 object-cover object-center"
            />
          </div>

          <div className="space-y-2.5 text-xs font-semibold text-emerald-100">

            {[
              "Verified sourcing from farmers and cooperatives",
              "Physical batch verification at aggregation points",
              "End-to-end Order Passport traceability",
            ].map((item, index) => (
              <div key={index} className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-emerald-800 text-amber-400 flex items-center justify-center shrink-0">
                  <BiCheck className="w-3.5 h-3.5" />
                </div>
                <span>{item}</span>
              </div>
            ))}

          </div>
        </div>

        <div className="hidden lg:block text-[11px] text-emerald-300/60">
          © 2026 HarvestLink · Agricultural coordination platform
        </div>
      </div>

      {/* RIGHT SIGN IN FORM PANEL */}
      <div className="flex-1 bg-white p-6 sm:p-12 lg:p-16 flex flex-col justify-center items-center">

        <div className="w-full max-w-md space-y-8">

          {/* HEADER */}
          <div className="space-y-1.5 text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-emerald-800 tracking-tight">
              Sign in to HarvestLink
            </h2>

            <p className="text-xs sm:text-sm text-gray-500 font-normal">
              Enter your credentials to access your account.
            </p>
          </div>

          {/* FORM */}
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* EMAIL OR PHONE */}
            <div className="space-y-1.5">
              <label
                htmlFor="identifier"
                className="block text-xs font-bold text-gray-800"
              >
                Email or phone number
              </label>

              <input
                id="identifier"
                name="identifier"
                type="text"
                value={form.identifier}
                onChange={handleChange}
                placeholder="e.g. adamu@yakubufarms.ng"
                autoComplete="username"
                required
                disabled={loading}
                className="w-full px-4 py-3 text-sm text-gray-900 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532d] focus:border-transparent transition-all placeholder:text-gray-300 disabled:bg-gray-100"
              />
            </div>

            {/* PASSWORD */}
            <div className="space-y-1.5">

              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-gray-800"
                >
                  Password
                </label>

                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-bold text-[#14532d] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Your password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  className="w-full px-4 py-3 text-sm text-gray-900 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532d] focus:border-transparent transition-all placeholder:text-gray-300 pr-11 disabled:bg-gray-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <LuEyeClosed className="w-5 h-5" />
                  ) : (
                    <FaRegEye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* ERROR MESSAGE */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            {/* SUCCESS MESSAGE */}
            {success && (
              <div
                role="status"
                className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-700"
              >
                {success}
              </div>
            )}

            {/* SUBMIT BUTTON */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#14532d] hover:bg-emerald-800 text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-sm text-sm active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed mt-2"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>

          </form>

          {/* CREATE ACCOUNT */}
          <div className="text-center text-xs text-gray-500 font-medium">
            Don&apos;t have an account?{" "}
            <Link
              href="/auth/signup"
              className="font-bold text-[#14532d] underline hover:text-emerald-800"
            >
              Create account
            </Link>
          </div>

          {/* BACK TO HOME */}
          <div className="pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700 font-medium transition-colors"
            >
              <BiLeftArrowAlt className="w-4 h-4" />
              <span>Back to home</span>
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
