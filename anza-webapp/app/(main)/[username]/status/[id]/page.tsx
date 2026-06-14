"use client";
import SinglePostDetails from "@/components/homeComponents/status/SinglePostDetail";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function PostPageContent() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode"); // "alt" or null

  return (
    <div className="h-full min-h-0 flex flex-col">
      {mode === "alt" ? <div>Alternative Screen</div> : <SinglePostDetails />}
    </div>
  );
}

export default function PostPage() {
  return (
    <Suspense fallback={<SinglePostDetails />}>
      <PostPageContent />
    </Suspense>
  );
}
