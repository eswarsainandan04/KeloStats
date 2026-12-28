"use client";

import React, { useState, useEffect, useRef } from "react";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth, getStoredUserId } from "@/services/apiClient";
import { formatDate as formatDateTime } from "@/utils/formatters";
import type { CollectionItem, DocumentItem } from "@/utils/types";
export type { CollectionItem, DocumentItem };

export function useCollections() {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Collection Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Collection Details Popup state
  const [activeCollection, setActiveCollection] = useState<CollectionItem | null>(null);
  const [selectedPdf, setSelectedPdf] = useState<DocumentItem | null>(null);

  // Deletion loading states
  const [isDeletingCollection, setIsDeletingCollection] = useState(false);
  const [isDeletingPdf, setIsDeletingPdf] = useState<string | null>(null);
  const [showDeleteCollConfirm, setShowDeleteCollConfirm] = useState(false);

  // Append new PDF states
  const [isAppendingPdf, setIsAppendingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appendFileInputRef = useRef<HTMLInputElement>(null);

  // Helper to retrieve current user_id
  const getUserId = (): string => {
    return getStoredUserId() || "";
  };

  // Format file sizes
  const formatFileSize = (bytes?: number): string => {
    if (!bytes || bytes <= 0) return "0 KB";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  // Format dates
  const formatDate = (isoStr?: string): string => formatDateTime(isoStr, { withTime: true, fallback: "Just now" });

  // Fetch collections on mount
  const fetchCollections = async () => {
    setLoading(true);
    const userId = getUserId();
    if (!userId) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/documents/collections?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        const loaded: CollectionItem[] = (data.collections || []).map((c: any) => ({
          ...c,
          status: "completed",
        }));
        setCollections(loaded);
      }
    } catch (err) {
      console.error("Error fetching collections:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  // Handle Drag & Drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setFormError(null);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      const pdfFiles = droppedFiles.filter((f) => f.name.toLowerCase().endsWith(".pdf"));

      if (pdfFiles.length < droppedFiles.length) {
        setFormError("Only .pdf documents are supported for RAG indexing.");
      }

      if (pdfFiles.length > 0) {
        setSelectedFiles((prev) => [...prev, ...pdfFiles]);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      const pdfFiles = files.filter((f) => f.name.toLowerCase().endsWith(".pdf"));

      if (pdfFiles.length < files.length) {
        setFormError("Only .pdf documents are supported.");
      }

      if (pdfFiles.length > 0) {
        setSelectedFiles((prev) => [...prev, ...pdfFiles]);
      }
    }
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const openCreateModal = () => {
    setDisplayName("");
    setSelectedFiles([]);
    setFormError(null);
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    setDisplayName("");
    setSelectedFiles([]);
    setFormError(null);
  };

  // Submit Upload and initiate Collection Pipeline
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();

    if (!cleanName) {
      setFormError("Please enter a collection display name.");
      return;
    }

    if (selectedFiles.length === 0) {
      setFormError("Please attach at least one .pdf document.");
      return;
    }

    const userId = getUserId();
    if (!userId) {
      setFormError("Authentication required. Please log in.");
      return;
    }
    const tempId = `pool_temp_${Date.now()}`;
    const filesToUpload = [...selectedFiles];

    // Optimistically create collection item with 'processing' status
    const optimisticColl: CollectionItem = {
      collection_id: tempId,
      display_name: cleanName,
      user_id: userId,
      total_files: filesToUpload.length,
      documents: filesToUpload.map((f, i) => ({
        document_id: `doc_temp_${i}`,
        file_name: f.name,
        file_size: f.size,
      })),
      created_at: new Date().toISOString(),
      status: "processing",
    };

    // Prepend new processing folder to UI immediately
    setCollections((prev) => [optimisticColl, ...prev]);

    // Close modal right away so user sees the folder processing below
    closeCreateModal();

    // Prepare multipart FormData
    const formData = new FormData();
    formData.append("user_id", userId);
    formData.append("display_name", cleanName);
    filesToUpload.forEach((file) => {
      formData.append("file", file);
    });

    try {
      const response = await fetchWithAuth(`${API_BASE_URL}/api/documents/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Document upload and indexing failed.");
      }

      const result = await response.json();

      // Update card status to 'completed' with real collection_id and documents
      setCollections((prev) =>
        prev.map((c) =>
          c.collection_id === tempId
            ? {
              ...c,
              collection_id: result.collection_id,
              display_name: result.display_name || cleanName,
              total_files: result.total_files || filesToUpload.length,
              documents: result.documents || c.documents,
              status: "completed",
            }
            : c
        )
      );

      // If active collection popup happens to be open for this temp collection, update it
      setActiveCollection((prev) =>
        prev && prev.collection_id === tempId
          ? {
            ...prev,
            collection_id: result.collection_id,
            display_name: result.display_name || cleanName,
            total_files: result.total_files || filesToUpload.length,
            documents: result.documents || prev.documents,
            status: "completed",
          }
          : prev
      );
    } catch (err: any) {
      console.error("Upload error:", err);
      setCollections((prev) =>
        prev.map((c) =>
          c.collection_id === tempId
            ? {
              ...c,
              status: "failed",
              errorMessage: err.message || "Failed to process and index documents.",
            }
            : c
        )
      );
    }
  };

  // Open Collection Details Popup
  const handleOpenCollectionDetails = (coll: CollectionItem) => {
    setActiveCollection(coll);
    setSelectedPdf(coll.documents && coll.documents.length > 0 ? coll.documents[0] : null);
    setShowDeleteCollConfirm(false);
  };

  // Close Collection Details Popup
  const handleCloseCollectionDetails = () => {
    setActiveCollection(null);
    setSelectedPdf(null);
    setShowDeleteCollConfirm(false);
  };

  // Delete Collection
  const handleDeleteCollection = async () => {
    if (!activeCollection) return;
    const collectionId = activeCollection.collection_id;
    setIsDeletingCollection(true);
    const userId = getUserId();
    if (!userId) {
      setIsDeletingCollection(false);
      return;
    }

    try {
      const res = await fetchWithAuth(
        `${API_BASE_URL}/api/documents/collections/${collectionId}?user_id=${userId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setCollections((prev) => prev.filter((c) => c.collection_id !== collectionId));
        handleCloseCollectionDetails();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "Failed to delete collection.");
      }
    } catch (err) {
      console.error("Delete collection error:", err);
      alert("Error deleting collection.");
    } finally {
      setIsDeletingCollection(false);
      setShowDeleteCollConfirm(false);
    }
  };

  // Delete PDF Document inside Popup
  const handleDeletePdf = async (docId: string) => {
    if (!activeCollection) return;
    setIsDeletingPdf(docId);

    try {
      const res = await fetchWithAuth(
        `${API_BASE_URL}/api/documents/document/${docId}?collection_id=${activeCollection.collection_id}`,
        { method: "DELETE" }
      );

      if (res.ok) {
        const updatedDocs = activeCollection.documents.filter((d) => d.document_id !== docId);

        // Update active collection state
        const updatedActive: CollectionItem = {
          ...activeCollection,
          documents: updatedDocs,
          total_files: updatedDocs.length,
        };
        setActiveCollection(updatedActive);

        // Update selected PDF view
        if (selectedPdf && selectedPdf.document_id === docId) {
          setSelectedPdf(updatedDocs.length > 0 ? updatedDocs[0] : null);
        }

        // Update collections list
        setCollections((prev) =>
          prev.map((c) => (c.collection_id === activeCollection.collection_id ? updatedActive : c))
        );
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "Failed to delete document.");
      }
    } catch (err) {
      console.error("Delete PDF error:", err);
      alert("Error deleting document.");
    } finally {
      setIsDeletingPdf(null);
    }
  };

  // Add new PDF(s) to existing collection via POST /api/documents/modify
  const handleAppendPdfFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeCollection || !e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (files.length === 0) {
      alert("Please select .pdf files only.");
      return;
    }

    setIsAppendingPdf(true);
    const userId = getUserId();
    if (!userId) {
      setIsAppendingPdf(false);
      return;
    }
    const formData = new FormData();
    formData.append("collection_id", activeCollection.collection_id);
    formData.append("user_id", userId);
    files.forEach((file) => {
      formData.append("file", file);
    });

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/documents/modify`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to add PDF to collection.");
      }

      const data = await res.json();
      const newDocs: DocumentItem[] = data.added_documents || [];

      // Update active collection in popup
      const updatedDocs = [...(activeCollection.documents || []), ...newDocs];
      const updatedCollection: CollectionItem = {
        ...activeCollection,
        documents: updatedDocs,
        total_files: updatedDocs.length,
      };
      setActiveCollection(updatedCollection);

      // Select the first newly added PDF
      if (newDocs.length > 0) {
        setSelectedPdf(newDocs[0]);
      }

      // Update main dashboard collections list
      setCollections((prev) =>
        prev.map((c) => (c.collection_id === activeCollection.collection_id ? updatedCollection : c))
      );
    } catch (err: any) {
      console.error("Modify collection error:", err);
      alert(err.message || "Failed to add PDF to collection.");
    } finally {
      setIsAppendingPdf(false);
      if (appendFileInputRef.current) {
        appendFileInputRef.current.value = "";
      }
    }
  };


  return {
    collections,
    loading,
    createModalOpen,
    displayName,
    setDisplayName,
    selectedFiles,
    setSelectedFiles,
    dragActive,
    setDragActive,
    formError,
    setFormError,
    activeCollection,
    setActiveCollection,
    selectedPdf,
    setSelectedPdf,
    isDeletingCollection,
    isDeletingPdf,
    showDeleteCollConfirm,
    setShowDeleteCollConfirm,
    isAppendingPdf,
    fileInputRef,
    appendFileInputRef,
    formatFileSize,
    formatDate,
    fetchCollections,
    handleDrag,
    handleDrop,
    handleFileInputChange,
    openCreateModal,
    closeCreateModal,
    handleUploadSubmit,
    handleOpenCollectionDetails,
    handleCloseCollectionDetails,
    handleDeleteCollection,
    handleDeletePdf,
    handleAppendPdfFiles,
  };
}

export type UseCollectionsReturn = ReturnType<typeof useCollections>;
