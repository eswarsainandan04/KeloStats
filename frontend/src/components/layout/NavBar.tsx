"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Logo from "@/components/common/Logo";
import { getInitials } from "@/utils/formatters";
import type { WorkspaceItem } from "@/utils/types";
export type { WorkspaceItem };

export interface NavBarProps {
  activeTab: "home" | "databases" | "documents" | "templates";
  setActiveTab: (tab: "home" | "databases" | "documents" | "templates") => void;
  user: { full_name: string; email: string } | null;
  handleLogout: () => void;
  handleOpenCreateProject: () => void;
  workspaces?: WorkspaceItem[];
  onSelectProject?: (workspace: WorkspaceItem) => void;
}

export default function NavBar({
  activeTab,
  setActiveTab,
  user,
  handleLogout,
  handleOpenCreateProject,
}: NavBarProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Profile menu popup state
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      {/* ========================================================================= */}
      {/* MOBILE TOP BAR (Visible only on small screens) */}
      {/* ========================================================================= */}
      <div className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-white border-b border-slate-200">
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Toggle navigation"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <Link href="/home" className="flex items-center">
          <Logo className="h-8 w-auto" />
        </Link>

        <button
          onClick={handleOpenCreateProject}
          className="w-8 h-8 rounded-full bg-[#FF5148] hover:bg-[#e64037] text-white flex items-center justify-center shadow-sm"
          title="Create Project"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {/* Mobile backdrop overlay */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 animate-in fade-in duration-200"
        />
      )}

      {/* ========================================================================= */}
      {/* CANVA-STYLE VERTICAL ICON SLIDE BAR (ORANGE THEME) */}
      {/* ========================================================================= */}
      <aside
        data-nav-rail="true"
        className={`fixed md:sticky top-0 left-0 bottom-0 h-screen z-40 flex select-none transition-transform duration-300 ease-in-out ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Main Icon Rail */}
        <div className="w-[74px] h-full bg-white border-r border-slate-200/90 flex flex-col justify-between items-center py-3.5 shadow-xs z-50 shrink-0">
          {/* Top Section: Create Button + Nav Items */}
          <div className="flex flex-col items-center w-full gap-2.5">
            {/* 1. Circular Orange "+ Create" Action Button */}
            <div className="flex flex-col items-center group mt-1 mb-1">
              <button
                type="button"
                onClick={() => {
                  handleOpenCreateProject();
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                title="Create Presentation Workspace"
                className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#FF5148] via-[#ff6145] to-[#ff7d52] text-white flex items-center justify-center shadow-md shadow-orange-500/30 hover:shadow-lg hover:shadow-orange-500/40 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M12 4v16m8-8H4" />
                </svg>
              </button>
              <span className="text-[10.5px] font-semibold text-[#FF5148] tracking-tight mt-1 group-hover:text-[#e64037] transition-colors">
                Create
              </span>
            </div>

            {/* 3. Navigation Items Stack */}
            <div className="flex flex-col items-center w-full gap-1">
              {/* Item: Home */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("home");
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                className={`w-full py-1.5 flex flex-col items-center justify-center group cursor-pointer transition-colors ${
                  activeTab === "home" ? "text-[#FF5148]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <div
                  className={`w-10 h-8 rounded-full flex items-center justify-center transition-all ${
                    activeTab === "home"
                      ? "bg-orange-50 text-[#FF5148] shadow-2xs font-semibold"
                      : "group-hover:bg-slate-100"
                  }`}
                >
                  <svg className="w-5 h-5" fill={activeTab === "home" ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={activeTab === "home" ? 1.5 : 1.8}
                      d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5a1 1 0 01-1-1v-5a1 1 0 00-1-1h-2a1 1 0 00-1 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-9.5z"
                    />
                  </svg>
                </div>
                <span
                  className={`text-[10.5px] tracking-tight mt-0.5 leading-none ${
                    activeTab === "home" ? "font-bold text-slate-900" : "font-medium text-slate-600"
                  }`}
                >
                  Home
                </span>
              </button>

              {/* Item: Templates */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("templates");
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                className={`w-full py-1.5 flex flex-col items-center justify-center group cursor-pointer transition-colors ${
                  activeTab === "templates" ? "text-[#FF5148]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <div
                  className={`w-10 h-8 rounded-full flex items-center justify-center transition-all ${
                    activeTab === "templates" ? "bg-orange-50 text-[#FF5148] shadow-2xs font-semibold" : "group-hover:bg-slate-100"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="3" y="3" width="7" height="18" rx="1.5" strokeWidth={1.8} />
                    <rect x="14" y="3" width="7" height="8" rx="1.5" strokeWidth={1.8} />
                    <rect x="14" y="13" width="7" height="8" rx="1.5" strokeWidth={1.8} />
                  </svg>
                </div>
                <span
                  className={`text-[10.5px] tracking-tight mt-0.5 leading-none ${
                    activeTab === "templates" ? "font-bold text-slate-900" : "font-medium text-slate-600"
                  }`}
                >
                  Templates
                </span>
              </button>

              {/* Item: Databases (Crown removed) */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("databases");
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                className={`w-full py-1.5 flex flex-col items-center justify-center group cursor-pointer transition-colors ${
                  activeTab === "databases" ? "text-[#FF5148]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <div
                  className={`w-10 h-8 rounded-full flex items-center justify-center transition-all ${
                    activeTab === "databases"
                      ? "bg-orange-50 text-[#FF5148] shadow-2xs font-semibold"
                      : "group-hover:bg-slate-100"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                    />
                  </svg>
                </div>
                <span
                  className={`text-[10.5px] tracking-tight mt-0.5 leading-none ${
                    activeTab === "databases" ? "font-bold text-slate-900" : "font-medium text-slate-600"
                  }`}
                >
                  Databases
                </span>
              </button>

              {/* Item: Documents */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("documents");
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                className={`w-full py-1.5 flex flex-col items-center justify-center group cursor-pointer transition-colors ${
                  activeTab === "documents" ? "text-[#FF5148]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <div
                  className={`w-10 h-8 rounded-full flex items-center justify-center transition-all ${
                    activeTab === "documents"
                      ? "bg-orange-50 text-[#FF5148] shadow-2xs font-semibold"
                      : "group-hover:bg-slate-100"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </div>
                <span
                  className={`text-[10.5px] tracking-tight mt-0.5 leading-none ${
                    activeTab === "documents" ? "font-bold text-slate-900" : "font-medium text-slate-600"
                  }`}
                >
                  Documents
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Section: User Profile Avatar (Notification bell removed & Green dot removed) */}
          <div className="flex flex-col items-center w-full pt-2 border-t border-slate-100">
            {/* Profile Avatar Button */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                title={user?.full_name || "Account Profile"}
                className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#FF5148] to-[#ff7d52] text-white font-bold text-sm flex items-center justify-center shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer"
              >
                {getInitials(user?.full_name)}
              </button>

              {/* Profile Dropdown Popover */}
              {profileOpen && (
                <div className="absolute left-14 bottom-0 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-left-2 duration-150">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-sm font-bold text-slate-800 leading-tight">
                      {user?.full_name || "User"}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {user?.email || "user@company.com"}
                    </p>
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Active Account</span>
                    </div>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("home");
                        setProfileOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <span>My Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("databases");
                        setProfileOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                      </svg>
                      <span>Database Settings</span>
                    </button>
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 font-semibold flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
