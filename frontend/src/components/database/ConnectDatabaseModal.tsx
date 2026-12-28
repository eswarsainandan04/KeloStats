"use client";

import React from "react";
import { FaDatabase, FaSpinner } from "react-icons/fa6";
import type { UseDatabasesReturn } from "@/hooks/databases/useDatabases";

export default function ConnectDatabaseModal({ state }: { state: UseDatabasesReturn }) {
  const {
    modalOpen,
    setModalOpen,
    modalStep,
    setModalStep,
    activeDbType,
    displayName,
    setDisplayName,
    host,
    setHost,
    port,
    setPort,
    username,
    setUsername,
    password,
    setPassword,
    databaseName,
    setDatabaseName,
    schemaName,
    setSchemaName,
    serviceName,
    setServiceName,
    sslMode,
    setSslMode,
    connecting,
    popupError,
    setPopupError,
    handleSelectEngine,
    handleTabSwitch,
    handleConnectDatabase,
  } = state;

  return (
    <>
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {modalStep === "form" && (
                  <button
                    type="button"
                    onClick={() => setModalStep("select")}
                    className="w-8 h-8 -ml-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    title="Back to database selection"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {modalStep === "select"
                      ? "Connect Database"
                      : `Connect to ${activeDbType === "postgres" ? "PostgreSQL" : activeDbType === "mysql" ? "MySQL" : "Oracle SQL"}`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {modalStep === "select"
                      ? "Select your database engine to get started."
                      : "Enter your database credentials to verify and save connection."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold text-base transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* STEP 1: INITIAL ENGINE SELECTION */}
            {modalStep === "select" ? (
              <div className="p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  Select Database Engine
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* PostgreSQL */}
                  <button
                    type="button"
                    onClick={() => handleSelectEngine("postgres")}
                    className="group flex flex-col items-center justify-between p-5 rounded-xl border-2 border-slate-200 bg-white hover:border-[#FF5148] hover:bg-orange-50/10 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center"
                  >
                    <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center mb-3 group-hover:bg-white group-hover:border-orange-200 group-hover:scale-105 transition-all">
                      <img src="/postgres.png" alt="PostgreSQL" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <span className="block font-bold text-slate-800 text-sm group-hover:text-[#FF5148] transition-colors">
                        PostgreSQL
                      </span>
                      <span className="block text-[11px] text-slate-400 mt-0.5">Port 5432</span>
                    </div>
                    <span className="mt-3 text-[11px] font-semibold text-[#FF5148] opacity-0 group-hover:opacity-100 transition-opacity">
                      Configure &rarr;
                    </span>
                  </button>

                  {/* MySQL */}
                  <button
                    type="button"
                    onClick={() => handleSelectEngine("mysql")}
                    className="group flex flex-col items-center justify-between p-5 rounded-xl border-2 border-slate-200 bg-white hover:border-[#FF5148] hover:bg-orange-50/10 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center"
                  >
                    <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center mb-3 group-hover:bg-white group-hover:border-orange-200 group-hover:scale-105 transition-all">
                      <img src="/mysql.png" alt="MySQL" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <span className="block font-bold text-slate-800 text-sm group-hover:text-[#FF5148] transition-colors">
                        MySQL
                      </span>
                      <span className="block text-[11px] text-slate-400 mt-0.5">Port 3306</span>
                    </div>
                    <span className="mt-3 text-[11px] font-semibold text-[#FF5148] opacity-0 group-hover:opacity-100 transition-opacity">
                      Configure &rarr;
                    </span>
                  </button>

                  {/* Oracle SQL */}
                  <button
                    type="button"
                    onClick={() => handleSelectEngine("oracle_sql")}
                    className="group flex flex-col items-center justify-between p-5 rounded-xl border-2 border-slate-200 bg-white hover:border-[#FF5148] hover:bg-orange-50/10 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center"
                  >
                    <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center mb-3 group-hover:bg-white group-hover:border-orange-200 group-hover:scale-105 transition-all">
                      <img src="/oracle.png" alt="Oracle SQL" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <span className="block font-bold text-slate-800 text-sm group-hover:text-[#FF5148] transition-colors">
                        Oracle SQL
                      </span>
                      <span className="block text-[11px] text-slate-400 mt-0.5">Port 1521</span>
                    </div>
                    <span className="mt-3 text-[11px] font-semibold text-[#FF5148] opacity-0 group-hover:opacity-100 transition-opacity">
                      Configure &rarr;
                    </span>
                  </button>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              /* STEP 2: CREDENTIALS ENTRY FORM */
              <form onSubmit={handleConnectDatabase} className="p-6 space-y-4">
                {/* Active Selected Database Engine Badge */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shadow-xs">
                      <img
                        src={
                          activeDbType === "postgres"
                            ? "/postgres.png"
                            : activeDbType === "mysql"
                            ? "/mysql.png"
                            : "/oracle.png"
                        }
                        alt={activeDbType}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Selected Engine</span>
                      <span className="text-sm font-bold text-slate-800">
                        {activeDbType === "postgres"
                          ? "PostgreSQL"
                          : activeDbType === "mysql"
                          ? "MySQL"
                          : "Oracle SQL"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalStep("select")}
                    className="text-xs font-semibold text-[#FF5148] hover:text-[#e64037] hover:underline px-2.5 py-1.5 rounded-lg hover:bg-orange-50 transition-colors cursor-pointer"
                  >
                    Change Engine &larr;
                  </button>
                </div>

                {/* Display Name */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={
                      activeDbType === "postgres"
                        ? "e.g. Production Analytics DB"
                        : activeDbType === "mysql"
                        ? "e.g. E-Commerce Store DB"
                        : "e.g. Enterprise Warehouse DB"
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                  />
                </div>

                {/* Host & Port */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Host / Server Address
                    </label>
                    <input
                      type="text"
                      required
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      placeholder="db.example.com"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Port
                    </label>
                    <input
                      type="number"
                      required
                      value={port}
                      onChange={(e) => setPort(Number(e.target.value))}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                </div>

                {/* Database Name or Service Name */}
                {activeDbType !== "oracle_sql" ? (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Database Name
                    </label>
                    <input
                      type="text"
                      required
                      value={databaseName}
                      onChange={(e) => setDatabaseName(e.target.value)}
                      placeholder={activeDbType === "postgres" ? "kelostats" : "mydb"}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Oracle Service Name (SID / Service)
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      placeholder="ORCLCDB or XE"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                )}

                {/* Username & Password */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={activeDbType === "postgres" ? "postgres" : activeDbType === "mysql" ? "root" : "system"}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                </div>

                {/* Schema Name & SSL Mode */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Schema Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={schemaName}
                      onChange={(e) => setSchemaName(e.target.value)}
                      placeholder="public"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      SSL Mode
                    </label>
                    <select
                      value={sslMode}
                      onChange={(e) => setSslMode(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] text-sm text-slate-900 bg-white"
                    >
                      <option value="prefer">prefer</option>
                      <option value="require">require</option>
                      <option value="disable">disable</option>
                    </select>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setModalStep("select")}
                    className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    &larr; Back
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={connecting}
                      className="h-9 px-4 text-xs font-semibold text-white bg-[#FF5148] hover:bg-[#e64037] rounded-lg shadow-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                    >
                      {connecting ? (
                        <>
                          <FaSpinner className="animate-spin w-3.5 h-3.5" />
                          <span>Verifying & Connecting...</span>
                        </>
                      ) : (
                        <>
                          <FaDatabase className="w-3 h-3" />
                          <span>Connect Database</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
