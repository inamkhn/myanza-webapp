"use client";

import { useSubscription } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { POST_PROCESSED_SUBSCRIPTION } from "@/lib/graphql/apis";
import type { PostProcessedData, PostProcessedVars } from "@/utils/types";
import { RootState } from "@/redux/store";
import { updatePostProcessed } from "@/redux/store/slices/postsSlice";
import { updatePostProcessed as updateSinglePostProcessed } from "@/redux/store/slices/singlePostSlice";
import {
  clearPendingPostProcessedWatch,
  dismissPostAvailableToast,
  showPostAvailableToast,
} from "@/redux/store/slices/uiToastSlice";
import Toast from "@/components/common/TostComponent";

function normalizeVisibility(v: string | undefined): string {
  return (v ?? "PUBLIC").trim().toUpperCase().replace(/-/g, "_");
}

/** Toast copy after media processing, based on who can see the post. */
export function getPostLiveToastCopy(visibility: string | undefined): {
  message: string;
  description: string;
  buttonText: string;
} {
  const vis = normalizeVisibility(visibility);
  if (vis === "PRIVATE") {
    return {
      message: "Post saved",
      description: "Only you can see this post.",
      buttonText: "View post",
    };
  }
  if (vis === "FOLLOWERS_ONLY") {
    return {
      message: "Your post is live",
      description: "Only your followers can see it.",
      buttonText: "View post",
    };
  }
  return {
    message: "Your post is live",
    description: "It's now visible to everyone.",
    buttonText: "View post",
  };
}

/**
 * Subscribes to `postProcessed` for the post the user just created (any route),
 * syncs Redux, then shows the global toast in brand colors.
 */
export default function GlobalPostProcessedToast() {
  const dispatch = useDispatch();
  const router = useRouter();
  const watch = useSelector(
    (s: RootState) => s.uiToast.pendingPostProcessedWatch,
  );
  const toast = useSelector((s: RootState) => s.uiToast.postAvailableToast);

  useSubscription<PostProcessedData, PostProcessedVars>(
    POST_PROCESSED_SUBSCRIPTION,
    {
      variables: { postId: watch?.postId ?? "" },
      skip: !watch?.postId,
      onData({ data: result }) {
        const payload = result?.data?.postProcessed;
        if (!watch?.postId || !payload || payload.postId !== watch.postId) {
          return;
        }
        if (payload.processed) {
          dispatch(
            updatePostProcessed({
              postId: watch.postId,
              processed: true,
            }),
          );
          dispatch(
            updateSinglePostProcessed({
              postId: watch.postId,
              processed: true,
            }),
          );
          dispatch(
            showPostAvailableToast({
              slug: watch.slug,
              visibility: watch.visibility,
            }),
          );
          dispatch(clearPendingPostProcessedWatch());
        }
      },
    },
  );

  if (!toast?.slug) return null;

  const { message, description, buttonText } = getPostLiveToastCopy(
    toast.visibility,
  );

  return (
    <Toast
      message={message}
      description={description}
      type="brand"
      duration={7000}
      position="fixed"
      onClose={() => dispatch(dismissPostAvailableToast())}
      onClick={() => {
        router.push(`/status/${toast.slug}`);
        dispatch(dismissPostAvailableToast());
      }}
      buttonText={buttonText}
    />
  );
}
