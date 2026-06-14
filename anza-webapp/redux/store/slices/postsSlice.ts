// redux/slices/postsSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Post, PostImage } from "@/utils/types";
import { VeerificationDocumentType } from "@/utils/enum";

interface VerificationDocument {
  type: VeerificationDocumentType;
  temporaryUrl: string;
}

interface PostsState {
  posts: Post[];
  verificationDocuments: VerificationDocument[];
}

const initialState: PostsState = {
  posts: [],
  verificationDocuments: [],
};

const postsSlice = createSlice({
  name: "posts",
  initialState,
  reducers: {
    setPosts(state, action: PayloadAction<Post[]>) {
      state.posts = action.payload;
    },
    addPost(state, action: PayloadAction<Post>) {
      // prepend new post
      state.posts = [action.payload, ...state.posts];
    },
    updatePostMedia(
      state,
      action: PayloadAction<{ postId: string; index: number; image: PostImage }>
    ) {
      const { postId, index, image } = action.payload;
      state.posts.forEach((post) => {
        if (post.id !== postId || !post.images) return;
        const images = [...post.images];
        if (index >= 0 && index < images.length) {
          images[index] = {
            ...images[index],
            ...image,
            order: image.order ?? index,
          };
        } else {
          images.push({ ...image, order: image.order ?? images.length });
        }
        post.images = images;
      });
    },
    updatePostProcessed(
      state,
      action: PayloadAction<{ postId: string; processed: boolean }>
    ) {
      const post = state.posts.find((p) => p.id === action.payload.postId);
      if (post) post.processed = action.payload.processed;
    },
    /** Merge server post (e.g. after edit mutation) into feed item so UI updates without refresh */
    mergePostUpdate(state, action: PayloadAction<Post>) {
      const incoming = action.payload;
      const idx = state.posts.findIndex((p) => p.id === incoming.id);
      if (idx < 0) return;
      const prev = state.posts[idx];
      state.posts[idx] = {
        ...prev,
        ...incoming,
        author: {
          ...prev.author,
          ...incoming.author,
        },
        images:
          incoming.images !== undefined ? incoming.images : prev.images,
      };
    },
    addVerificationDocument(state, action: PayloadAction<VerificationDocument>) {
      state.verificationDocuments.push(action.payload);
    },
    updateOrAddVerificationDocument(state, action: PayloadAction<VerificationDocument>) {
      const existingIndex = state.verificationDocuments.findIndex(
        (doc) => doc.type === action.payload.type
      );
      if (existingIndex >= 0) {
        // Update existing document
        state.verificationDocuments[existingIndex] = action.payload;
      } else {
        // Add new document
        state.verificationDocuments.push(action.payload);
      }
    },
    removeVerificationDocument(state, action: PayloadAction<VeerificationDocumentType>) {
      state.verificationDocuments = state.verificationDocuments.filter(
        (doc) => doc.type !== action.payload
      );
    },
    clearVerificationDocuments(state) {
      state.verificationDocuments = [];
    },
  },
});

export const {
  setPosts,
  addPost,
  updatePostMedia,
  updatePostProcessed,
  mergePostUpdate,
  addVerificationDocument,
  updateOrAddVerificationDocument,
  removeVerificationDocument,
  clearVerificationDocuments,
} = postsSlice.actions;
export default postsSlice.reducer;
