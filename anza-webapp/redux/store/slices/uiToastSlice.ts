import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface PendingPostProcessedWatch {
  postId: string;
  slug: string;
  /** PUBLIC | PRIVATE | FOLLOWERS_ONLY (from composer). */
  visibility: string;
}

interface UiToastState {
  /** After create: listen for PostProcessed until this post is done (works off profile). */
  pendingPostProcessedWatch: PendingPostProcessedWatch | null;
  postAvailableToast: { slug: string; visibility: string } | null;
  /** After repost with media: show ProcessingModal even when repost dialog unmounted. */
  repostProcessingSlug: string | null;
}

const initialState: UiToastState = {
  pendingPostProcessedWatch: null,
  postAvailableToast: null,
  repostProcessingSlug: null,
};

const uiToastSlice = createSlice({
  name: "uiToast",
  initialState,
  reducers: {
    watchPostUntilProcessed(
      state,
      action: PayloadAction<PendingPostProcessedWatch>,
    ) {
      state.pendingPostProcessedWatch = action.payload;
    },
    clearPendingPostProcessedWatch(state) {
      state.pendingPostProcessedWatch = null;
    },
    showPostAvailableToast(
      state,
      action: PayloadAction<{ slug: string; visibility?: string }>,
    ) {
      state.postAvailableToast = {
        slug: action.payload.slug,
        visibility: (action.payload.visibility ?? "PUBLIC").toUpperCase(),
      };
    },
    dismissPostAvailableToast(state) {
      state.postAvailableToast = null;
    },
    openRepostProcessingModal(state, action: PayloadAction<string>) {
      state.repostProcessingSlug = action.payload;
    },
    dismissRepostProcessingModal(state) {
      state.repostProcessingSlug = null;
    },
  },
});

export const {
  watchPostUntilProcessed,
  clearPendingPostProcessedWatch,
  showPostAvailableToast,
  dismissPostAvailableToast,
  openRepostProcessingModal,
  dismissRepostProcessingModal,
} = uiToastSlice.actions;

export default uiToastSlice.reducer;
