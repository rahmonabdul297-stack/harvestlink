
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/src/components/logo";

import {
  BiGridAlt,
  BiPlusCircle,
  BiListUl,
  BiBookOpen,
  BiCreditCard,
  BiHelpCircle,
  BiRefresh,
  BiMenu,
  BiX,
  BiChevronRight,
  BiLogOut,
  BiUser,
} from "react-icons/bi";

const API_URL = "https://harvestlink-api-uqzw.onrender.com/api";

interface Buyer {
  id: number;
  full_name?: string;
  name?: string;
  company_name?: string;
  email?: string;
  role?: string;
}

interface MeResponse {
  success: boolean;
  message?: string;
  data?: {
    user?: Buyer;
  };
}

export default function BuyerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const getBuyerProfile = async () => {
      try {
        const token = localStorage.getItem("harvestlink_token");

        if (!token) {
          router.replace("/auth/signin");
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

        const result: MeResponse = await response.json();

        if (response.status === 401) {
          localStorage.removeItem("harvestlink_token");
          localStorage.removeItem("harvestlink_user");
          router.replace("/auth/signin");
          return;
        }

        if (!response.ok || !result.success || !result.data?.user) {
          throw new Error(
            result.message || "Unable to retrieve your account."
          );
        }

        const authenticatedBuyer = result.data.user;

        if (authenticatedBuyer.role !== "buyer") {
          router.replace("/onboarding");
          return;
        }

        if (!cancelled) {
          setBuyer(authenticatedBuyer);

          localStorage.setItem(
            "harvestlink_user",
            JSON.stringify(authenticatedBuyer)
          );
        }
      } catch (err) {
        console.error("Buyer Profile Error:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your account."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    getBuyerProfile();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("harvestlink_token");
    localStorage.removeItem("harvestlink_user");

    router.replace("/auth/signin");
  };

  const navItems = [
    {
      name: "Dashboard",
      href: "/dashboard/buyer",
      icon: BiGridAlt,
    },
    {
      name: "Create demand",
      href: "/dashboard/buyer/create-demand",
      icon: BiPlusCircle,
    },
    {
      name: "Orders",
      href: "/dashboard/buyer/orders",
      icon: BiListUl,
    },
    {
      name: "Order passport",
      href: "/dashboard/buyer/order-passport",
      icon: BiBookOpen,
    },
    {
      name: "Payments",
      href: "/dashboard/buyer/payments",
      icon: BiCreditCard,
    },
    {
      name: "Support",
      href: "/dashboard/buyer/support",
      icon: BiHelpCircle,
    },
  ];

  const buyerName =
    buyer?.company_name ||
    buyer?.full_name ||
    buyer?.name ||
    "Buyer";

  const buyerInitial = buyerName.charAt(0).toUpperCase();

  const SidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#0f4022] text-white p-5 select-none">

      {/* TOP BRANDING */}
      <div className="space-y-6">

        <div className="px-1 pt-1">
          <Logo lightMode={false} />
        </div>

        {/* REAL BUYER PROFILE */}
        <div className="bg-[#185831] border border-emerald-600/40 rounded-xl p-3 flex items-center gap-3 shadow-inner">

          <div className="w-9 h-9 rounded-lg bg-[#c08223] text-white font-extrabold flex items-center justify-center text-sm shrink-0 shadow-sm">
            {loading ? (
              <BiUser className="w-5 h-5" />
            ) : (
              buyerInitial
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-xs text-white truncate">
              {loading ? "Loading account..." : buyerName}
            </h4>

            <p className="text-[10px] text-emerald-300/80 font-medium truncate">
              {buyer?.role
                ? buyer.role.replaceAll("_", " ")
                : "Buyer account"}
            </p>
          </div>

        </div>

        {/* NAVIGATION */}
        <nav className="space-y-1 pt-2">

          {navItems.map((item) => {
            const Icon = item.icon;

            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard/buyer" &&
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

      {/* BOTTOM ACTIONS */}
      <div className="pt-6 border-t border-emerald-800/60 space-y-2">

        <Link
          href="/onboarding"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-200/80 hover:text-white hover:bg-emerald-900/40 transition-colors"
        >
          <BiRefresh className="w-4 h-4 text-emerald-400" />
          <span>Switch role</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-200/90 hover:text-white hover:bg-red-900/40 transition-colors"
        >
          <BiLogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>

      </div>
    </div>
  );

  // ACCOUNT LOADING / ERROR
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8faf9]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-4 border-emerald-100 border-t-[#14532d] rounded-full animate-spin" />

          <p className="text-xs text-gray-500 font-semibold">
            Verifying your buyer account...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8faf9] p-5">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 text-center">
          <BiUser className="w-9 h-9 text-red-500 mx-auto" />

          <h2 className="font-extrabold text-gray-900 mt-3">
            Account verification failed
          </h2>

          <p className="text-xs text-red-600 mt-2">
            {error}
          </p>

          <button
            onClick={() => window.location.reload()}
            className="mt-5 bg-[#14532d] text-white rounded-xl px-5 py-2.5 text-xs font-bold"
          >
            Try again
          </button>

          <button
            onClick={handleLogout}
            className="block mx-auto mt-3 text-xs font-semibold text-gray-500 hover:text-red-600"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8faf9] flex flex-col md:flex-row font-sans">

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:block w-64 shrink-0 border-r border-emerald-900/20 h-screen sticky top-0">
        <SidebarContent />
      </aside>

      {/* MOBILE HEADER */}
      <div className="md:hidden sticky top-0 z-40 bg-[#0f4022] text-white px-4 py-3 border-b border-emerald-800/60 flex items-center justify-between shadow-sm">

        <Logo lightMode={false} />

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 text-emerald-200 hover:text-white hover:bg-emerald-800/50 rounded-lg transition-colors"
          aria-label="Toggle mobile navigation menu"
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
            className="flex-1"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          />

        </div>
      )}

      {/* MAIN WORKSPACE */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {children}
      </main>

    </div>
  );
}
