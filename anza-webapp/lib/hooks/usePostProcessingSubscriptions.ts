"use client";

import { useRef } from "react";
import { useDispatch } from "react-redux";
import { useSubscription } from "@apollo/client/react";
import {
  POST_MEDIA_PROCESSED_SUBSCRIPTION,
  POST_PROCESSED_SUBSCRIPTION,
} from "@/lib/graphql/apis";
import type {
  PostMediaProcessedData,
  PostMediaProcessedVars,
  PostProcessedData,
  PostProcessedVars,
  PostImage,
} from "@/utils/types";
import { updatePostMedia, updatePostProcessed } from "@/redux/store/slices/postsSlice";
import {
  updatePostMedia as updateSinglePostMedia,
  updatePostProcessed as updateSinglePostProcessed,
} from "@/redux/store/slices/singlePostSlice";

/** If your backend sends 1-based index (1 = first image), set to true to normalize to 0-based. */
const MEDIA_INDEX_ONE_BASED = true;

export function usePostProcessingSubscriptions(
  postId: string | null,
  options?: {
    onMediaProcessed?: (args?: {
      postId: string;
      index: number;
      image: PostImage;
    }) => void;
    onProcessed?: (args?: { postId: string; processed: boolean }) => void;
  }
) {
  const dispatch = useDispatch();
  const onProcessedRef = useRef(options?.onProcessed);
  const onMediaProcessedRef = useRef(options?.onMediaProcessed);
  onProcessedRef.current = options?.onProcessed;
  onMediaProcessedRef.current = options?.onMediaProcessed;

  useSubscription<PostMediaProcessedData, PostMediaProcessedVars>(
    POST_MEDIA_PROCESSED_SUBSCRIPTION,
    {
      variables: { postId: postId ?? "" },
      skip: !postId,
      onData({ data: result }) {
        const payload = result?.data?.postMediaProcessed;
        if (!postId || !payload) return;
        const rawIndex = payload.index;
        const index = MEDIA_INDEX_ONE_BASED && rawIndex >= 1 ? rawIndex - 1 : rawIndex;
        const m = payload.media;
        const image: PostImage = {
          id: m.id,
          order: m.order,
          largeUrl: m.largeUrl ?? "",
          mediumUrl: m.mediumUrl ?? "",
          smallUrl: m.smallUrl ?? "",
          orientation: (m.orientation as PostImage["orientation"]) ?? undefined,
          originalUrl: m.originalUrl ?? undefined,
          thumbnailUrl: m.thumbnailUrl ?? undefined,
          status: m.status ?? undefined,
        };
        dispatch(updatePostMedia({ postId, index, image }));
        dispatch(updateSinglePostMedia({ postId, index, image }));
        onMediaProcessedRef.current?.({ postId, index, image });
      },
    }
  );

  useSubscription<PostProcessedData, PostProcessedVars>(
    POST_PROCESSED_SUBSCRIPTION,
    {
      variables: { postId: postId ?? "" },
      skip: !postId,
      onData({ data: result }) {
        const payload = result?.data?.postProcessed;
        if (!postId || !payload) return;
        const { processed } = payload;
        dispatch(updatePostProcessed({ postId, processed }));
        dispatch(updateSinglePostProcessed({ postId, processed }));
        if (processed) onProcessedRef.current?.({ postId, processed });
      },
    }
  );
}
