"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { hasActiveSession } from "@/services/apiClient";

/**
 * Checks localStorage for an active refresh/access token when visiting `/`
 * and redirects straight to `/home` until the user explicitly logs out.
 */
export default function AuthRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (hasActiveSession()) {
      router.replace("/home");
    }
  }, [router]);

  return null;
}
