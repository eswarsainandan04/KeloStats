"use client";

import React, { useState, useEffect } from "react";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth, getStoredUserId } from "@/services/apiClient";
import { getEngineInfo } from "@/utils/formatters";
import type { DatabaseItem } from "@/utils/types";
export type { DatabaseItem };



export function useDatabases() {
  const [databases, setDatabases] = useState<DatabaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDb, setSelectedDb] = useState<DatabaseItem | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [popupError, setPopupError] = useState<string | null>(null);

  // Delete database states
  const [isDeletingDb, setIsDeletingDb] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteDbError, setDeleteDbError] = useState<string | null>(null);

  // Popups state
  const [schemaModalDb, setSchemaModalDb] = useState<DatabaseItem | null>(null);
  const [selectedTable, setSelectedTable] = useState<any | null>(null);
  const [tableTab, setTableTab] = useState<"schema_info" | "sample_data">("schema_info");
  const [schemaData, setSchemaData] = useState<any>(null);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);

  // Fetch database schema from /api/databases/schema
  const fetchDatabaseSchema = async (dbId: string) => {
    setLoadingSchema(true);
    setSchemaError(null);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/databases/schema?database_id=${dbId}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to load database schema.");
      }
      const data = await res.json();
      setSchemaData(data);
    } catch (err: any) {
      console.error("Error fetching schema:", err);
      setSchemaError(err.message || "Failed to load database schema.");
    } finally {
      setLoadingSchema(false);
    }
  };

  // Open fresh schema popup when clicking Schema button
  const handleOpenSchema = (db: DatabaseItem) => {
    setSelectedDb(null);
    setSchemaModalDb(db);
    setSelectedTable(null);
    setSchemaData(null);
    fetchDatabaseSchema(db.db_id);
  };

  // Modal Step: 'select' (initial engine picker) | 'form' (credential entry)
  const [modalStep, setModalStep] = useState<"select" | "form">("select");

  // Selected database type: 'postgres' | 'mysql' | 'oracle_sql'
  const [activeDbType, setActiveDbType] = useState<"postgres" | "mysql" | "oracle_sql">("postgres");

  // Form fields
  const [displayName, setDisplayName] = useState("");
  const [host, setHost] = useState("localhost");
  const [port, setPort] = useState(5432);
  const [databaseName, setDatabaseName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [schemaName, setSchemaName] = useState("public");
  const [serviceName, setServiceName] = useState("");
  const [sslMode, setSslMode] = useState("prefer");

  // Open Add Database modal reset to initial selection
  const openAddModal = () => {
    setPopupError(null);
    setModalStep("select");
    setDisplayName("");
    setPassword("");
    setModalOpen(true);
  };

  // Handle engine selection from initial step
  const handleSelectEngine = (type: "postgres" | "mysql" | "oracle_sql") => {
    handleTabSwitch(type);
    setModalStep("form");
  };

  // Get current user ID
  const getUserId = () => {
    return getStoredUserId() || "";
  };

  // Switch database tab and set smart defaults
  const handleTabSwitch = (type: "postgres" | "mysql" | "oracle_sql") => {
    setActiveDbType(type);
    setPopupError(null);

    if (type === "postgres") {
      setPort(5432);
      setSchemaName("public");
      setSslMode("prefer");
    } else if (type === "mysql") {
      setPort(3306);
      setSchemaName("");
      setSslMode("prefer");
    } else if (type === "oracle_sql") {
      setPort(1521);
      setServiceName("ORCLCDB");
      setSchemaName("");
      setSslMode("prefer");
    }
  };

  // Fetch connected databases
  const fetchDatabases = async () => {
    const userId = getUserId();
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/databases/database_info?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setDatabases(data.databases || []);
      }
    } catch (err) {
      console.error("Error fetching databases:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatabases();
  }, []);

  // Submit connect database form
  const handleConnectDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    setPopupError(null);
    setConnecting(true);

    const userId = getUserId();

    const payload: any = {
      user_id: userId,
      database_type: activeDbType,
      display_name: displayName.trim() || databaseName.trim() || serviceName.trim(),
      host: host.trim(),
      port: Number(port),
      username: username.trim(),
      password: password,
      ssl_mode: sslMode,
    };

    if (activeDbType === "postgres") {
      payload.database_name = databaseName.trim();
      payload.schema_name = schemaName.trim() || "public";
    } else if (activeDbType === "mysql") {
      payload.database_name = databaseName.trim();
    } else if (activeDbType === "oracle_sql") {
      payload.service_name = serviceName.trim();
      if (schemaName.trim()) {
        payload.schema_name = schemaName.trim();
      }
    }

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/databases/connect`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || data.message || "Failed to connect to database.");
      }

      // Success: Close modal and refresh list
      setModalOpen(false);
      setModalStep("select");
      setDisplayName("");
      setPassword("");
      await fetchDatabases();
    } catch (err: any) {
      setPopupError(err.message || "Connection failed. Please check host, port, and credentials.");
    } finally {
      setConnecting(false);
    }
  };

  // Delete connected database
  const handleDeleteDatabase = async () => {
    if (!selectedDb) return;
    setIsDeletingDb(true);
    setDeleteDbError(null);
    const userId = getUserId();
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/databases/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          db_id: selectedDb.db_id,
          user_id: userId,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.message || "Failed to delete database connection.");
      }

      // Success: Close modal, reset state, and refresh list
      setSelectedDb(null);
      setShowDeleteConfirm(false);
      await fetchDatabases();
    } catch (err: any) {
      console.error("Error deleting database:", err);
      setDeleteDbError(err.message || "Failed to delete database connection.");
    } finally {
      setIsDeletingDb(false);
    }
  };


  return {
    databases,
    setDatabases,
    loading,
    modalOpen,
    setModalOpen,
    selectedDb,
    setSelectedDb,
    connecting,
    popupError,
    setPopupError,
    isDeletingDb,
    showDeleteConfirm,
    setShowDeleteConfirm,
    deleteDbError,
    setDeleteDbError,
    schemaModalDb,
    setSchemaModalDb,
    selectedTable,
    setSelectedTable,
    tableTab,
    setTableTab,
    schemaData,
    loadingSchema,
    schemaError,
    getEngineInfo,
    modalStep,
    setModalStep,
    activeDbType,
    setActiveDbType,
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
    fetchDatabaseSchema,
    handleOpenSchema,
    openAddModal,
    handleSelectEngine,
    handleTabSwitch,
    fetchDatabases,
    handleConnectDatabase,
    handleDeleteDatabase,
  };
}

export type UseDatabasesReturn = ReturnType<typeof useDatabases>;
