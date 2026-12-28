"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import NavBar from "@/components/layout/NavBar";
import {
  clearStoredAuth,
  getStoredUser,
  hasActiveSession,
} from "@/services/apiClient";

type DashboardTab = "home" | "databases" | "documents" | "templates";

function getActiveTab(pathname: string): DashboardTab {
  if (pathname.startsWith("/databases")) return "databases";
  if (pathname.startsWith("/documents")) return "documents";
  if (pathname.startsWith("/templates")) return "templates";
  return "home";
}

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isNavRoute =
    pathname.startsWith("/home") ||
    pathname.startsWith("/databases") ||
    pathname.startsWith("/documents") ||
    pathname.startsWith("/templates");
  const isAuthProtected = isNavRoute || pathname.startsWith("/workspace");
  const [user, setUser] = useState<{ full_name: string; email: string } | null>(null);

  useEffect(() => {
    if (!isAuthProtected) return;
    if (!hasActiveSession()) {
      clearStoredAuth();
      router.replace("/");
      return;
    }
    const stored = getStoredUser();
    if (stored) {
      setUser({
        full_name: stored.full_name || "User",
        email: stored.email || "",
      });
    }
  }, [isAuthProtected, router]);

  const handleLogout = () => {
    clearStoredAuth();
    router.push("/");
  };

  const handleSetActiveTab = (tab: DashboardTab) => {
    router.push(`/${tab}`);
  };

  const handleOpenCreateProject = () => {
    router.push("/home?create=1");
  };

  if (!isNavRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col md:flex-row font-sans">
      <NavBar
        activeTab={getActiveTab(pathname)}
        setActiveTab={handleSetActiveTab}
        user={user}
        handleLogout={handleLogout}
        handleOpenCreateProject={handleOpenCreateProject}
      />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
