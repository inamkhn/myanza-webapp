"use client";

import { useEffect, useState } from "react";
import { formatPostTime } from "@/utils/Helper";

/**
 * Renders relative time (e.g. "2 min ago") only after mount to avoid
 * server/client hydration mismatch (formatPostTime uses timezone + "now").
 */
export default function ClientFormattedTime({
  createdAt,
  className,
}: {
  createdAt: string;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <span className={className}>...</span>;
  }
  return (
    <span className={className}>{formatPostTime(createdAt || "")}</span>
  );
}
