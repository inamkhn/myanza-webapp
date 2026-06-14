"use client";

import { useDispatch, useSelector } from "react-redux";
import ProcessingModal from "@/components/homeComponents/Model/ProcessingModal";
import { RootState } from "@/redux/store";
import { dismissRepostProcessingModal } from "@/redux/store/slices/uiToastSlice";

/**
 * Shows the same “processing / check status” flow as create post after a repost
 * with media, while the repost dialog may already be closed (unmounted).
 */
export default function GlobalRepostProcessingModal() {
  const dispatch = useDispatch();
  const slug = useSelector((s: RootState) => s.uiToast.repostProcessingSlug);

  if (!slug) return null;

  return (
    <ProcessingModal
      postSlug={slug}
      onClose={() => dispatch(dismissRepostProcessingModal())}
    />
  );
}
