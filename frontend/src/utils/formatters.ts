export interface FormatDateOptions {
  withTime?: boolean;
  fallback?: string;
}

export function formatDate(
  isoStr?: string,
  { withTime = false, fallback = "Just now" }: FormatDateOptions = {}
): string {
  if (!isoStr) return fallback;
  try {
    const d = new Date(isoStr);
    return d.toLocaleDateString(
      "en-US",
      withTime
        ? { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }
        : { month: "short", day: "numeric", year: "numeric" }
    );
  } catch {
    return isoStr;
  }
}

export function getEngineInfo(type: string): { name: string; icon: string } {
  const norm = (type || "").toLowerCase().trim();
  if (norm === "mysql") {
    return { name: "MySQL", icon: "/mysql.png" };
  }
  if (norm === "oracle_sql" || norm === "oracle") {
    return { name: "Oracle SQL", icon: "/oracle.png" };
  }
  return { name: "PostgreSQL", icon: "/postgres.png" };
}

export function getInitials(name?: string): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

export function resolveUserId(
  preferred?: string | null,
  fallback?: string | null
): string {
  if (preferred && preferred.trim()) return preferred.trim();
  return fallback || "";
}
