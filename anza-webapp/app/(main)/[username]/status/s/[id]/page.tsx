"use client";
import SinglePostDetails from "@/components/homeComponents/status/SinglePostDetail";
import { useSearchParams } from "next/navigation";
import { useParams } from "next/navigation";
import { Suspense } from "react";

function SharedPostPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const sig = searchParams.get("sig"); // Get signature from query params
  const mode = searchParams.get("mode"); // "alt" or null
  const { id } = params as any;

  return (
    <>
      {mode === "alt" ? (
        <div>Alternative Screen</div>
      ) : (
        // Legacy shared links still use the sharePost query.
        <SinglePostDetails isShared={true} signature={sig || undefined} slugOverride={id as any} />
      )}
    </>
  );
}

export default function SharedPostPage() {
  return (
    <Suspense fallback={<SinglePostDetails isShared={true} />}>
      <SharedPostPageContent />
    </Suspense>
  );
}
