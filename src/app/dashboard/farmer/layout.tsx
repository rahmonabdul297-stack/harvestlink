
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/src/components/logo";

import {
  BiHomeAlt,
  BiBell,
  BiDollarCircle,
  BiHelpCircle,
  BiRefresh,
  BiMenu,
  BiX,
  BiChevronRight,
  BiSolidTruck,
  BiLogOut,
  BiErrorCircle,
} from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

interface FarmerUser {
  id?: number;
  full_name?: string;
  name?: string;
  farm_name?: string;
  company_name?: string;
  role?: string;
  email?: string;
}

export default function FarmerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<FarmerUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // VERIFY AUTHENTICATION AND FARMER ROLE
  useEffect(() => {
    let cancelled = false;

    async function verifyFarmer() {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("harvestlink_token");

        if (!token) {
          window.location.replace("/auth/signin");
          return;
        }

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

          window.location.replace("/auth/signin");
          return;
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result?.message || "Unable to verify your account."
          );
        }

        const authenticatedUser =
          result?.data?.user ??
          result?.user ??
          result?.data;

        if (!authenticatedUser) {
          throw new Error("Your account information could not be retrieved.");
        }

        // Only farmers can access this dashboard.
        if (authenticatedUser.role?.toLowerCase() !== "farmer") {
          window.location.replace("/onboarding");
          return;
        }

        localStorage.setItem(
          "harvestlink_user",
          JSON.stringify(authenticatedUser)
        );

        if (!cancelled) {
          setUser(authenticatedUser);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while verifying your account."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    verifyFarmer();

    return () => {
      cancelled = true;
    };
  }, []);

  // LOGOUT
  function handleLogout() {
    localStorage.removeItem("harvestlink_token");
    localStorage.removeItem("harvestlink_user");

    window.location.replace("/auth/signin");
  }

  const navItems = [
    {
      name: "Home",
      href: "/dashboard/farmer",
      icon: BiHomeAlt,
    },
    {
      name: "Requests",
      href: "/dashboard/farmer/requests",
      icon: BiBell,
    },
    {
      name: "Deliveries",
      href: "/dashboard/farmer/deliveries",
      icon: BiSolidTruck,
    },
    {
      name: "Earnings",
      href: "/dashboard/farmer/earnings",
      icon: BiDollarCircle,
    },
    {
      name: "Help",
      href: "/dashboard/farmer/help",
      icon: BiHelpCircle,
    },
  ];

  const displayName =
    user?.full_name || user?.name || "Farmer";

  const farmName =
    user?.farm_name || user?.company_name || "Farmer account";

  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  // SIDEBAR CONTENT
  const SidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#0f4022] text-white p-5 select-none">

      {/* TOP SECTION */}
      <div className="space-y-6">

        {/* LOGO */}
        <div className="px-1 pt-1">
          <Logo lightMode={false} />
        </div>

        {/* FARMER ACCOUNT CARD */}
        <div className="bg-[#185831] border border-emerald-600/40 rounded-xl p-3 flex items-center gap-3 shadow-inner">
          <div className="w-9 h-9 rounded-lg bg-[#2d8a55] text-white font-extrabold flex items-center justify-center text-sm shrink-0 shadow-sm">
            {initials || "F"}
          </div>

          <div className="min-w-0">
            <h4 className="font-bold text-xs text-white truncate">
              {displayName}
            </h4>

            <p className="text-[10px] text-emerald-300/80 font-medium truncate">
              {farmName}
            </p>

            <span className="text-[9px] text-emerald-200/60 font-semibold uppercase tracking-wider">
              Farmer account
            </span>
          </div>
        </div>

        {/* NAVIGATION LINKS */}
        <nav className="space-y-1 pt-2">
          {navItems.map((item) => {
            const Icon = item.icon;

            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard/farmer" &&
                pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 group ${
                  isActive
                    ? "bg-[#185831] text-white shadow-sm border border-emerald-600/40"
                    : "text-emerald-100/70 hover:text-white hover:bg-emerald-900/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive
                        ? "text-amber-400"
                        : "text-emerald-300/70 group-hover:text-white"
                    }`}
                  />

                  <span>{item.name}</span>
                </div>

                {isActive && (
                  <BiChevronRight className="w-4 h-4 text-amber-400" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM SECTION */}
      <div className="pt-6 border-t border-emerald-800/60 space-y-2">

        {/* SWITCH ROLE */}
        <Link
          href="/onboarding"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-200/80 hover:text-white hover:bg-emerald-900/40 transition-colors"
        >
          <BiRefresh className="w-4 h-4 text-emerald-400" />
          <span>Switch role</span>
        </Link>

        {/* LOGOUT */}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-200/80 hover:text-white hover:bg-red-900/30 transition-colors"
        >
          <BiLogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8faf9] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-[#0f4022] rounded-full animate-spin" />

        <p className="text-sm font-semibold text-gray-600">
          Verifying your farmer account...
        </p>

        <p className="text-xs text-gray-400">
          Please wait while we securely load your dashboard.
        </p>
      </div>
    );
  }

  // ERROR SCREEN
  if (error || !user) {
    return (
      <div className="min-h-screen bg-[#f8faf9] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-7 text-center shadow-sm">
          <BiErrorCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />

          <h2 className="text-lg font-black text-gray-900">
            Unable to verify your account
          </h2>

          <p className="text-sm text-gray-500 mt-2">
            {error || "We could not retrieve your farmer account."}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 bg-[#0f4022] hover:bg-emerald-800 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-colors"
          >
            Try again
          </button>

          <button
            type="button"
            onClick={() => router.replace("/auth/signin")}
            className="block w-full mt-3 text-xs font-semibold text-gray-500 hover:text-gray-900"
          >
            Return to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8faf9] flex flex-col md:flex-row font-sans text-gray-900">

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:block w-64 shrink-0 border-r border-emerald-900/20 h-screen sticky top-0">
        <SidebarContent />
      </aside>

      {/* MOBILE HEADER */}
      <div className="md:hidden sticky top-0 z-40 bg-[#0f4022] text-white px-4 py-3 border-b border-emerald-800/60 flex items-center justify-between shadow-sm">
        <Logo lightMode={false} />

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 text-emerald-200 hover:text-white hover:bg-emerald-800/50 rounded-lg transition-colors"
          aria-label="Toggle mobile navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? (
            <BiX className="w-6 h-6" />
          ) : (
            <BiMenu className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* MOBILE DRAWER */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex">
          <div className="w-72 h-full">
            <SidebarContent />
          </div>

          <button
            type="button"
            aria-label="Close navigation menu"
            className="flex-1"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
