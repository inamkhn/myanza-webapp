// store/postSlice.ts
import { Post, PostImage } from "@/utils/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface PostState {
  posts: Post[];
  selectedPost: Post | null;
}

const initialState: PostState = {
  posts: [],
  selectedPost: null,
};

const postSlice = createSlice({
  name: "post",
  initialState,
  reducers: {
    setPosts(state, action: PayloadAction<Post[]>) {
      state.posts = action.payload;
    },
    addPost(state, action: PayloadAction<Post>) {
      state.posts.unshift(action.payload);
    },
    updatePostMedia(
      state,
      action: PayloadAction<{ postId: string; index: number; image: PostImage }>
    ) {
      const { postId, index, image } = action.payload;
      const updateOne = (p: Post) => {
        if (p.id !== postId || !p.images) return;
        const next = [...p.images];
        if (index >= 0 && index < next.length) {
          next[index] = { ...next[index], ...image, order: image.order ?? index };
        } else {
          next.push({ ...image, order: image.order ?? next.length });
        }
        p.images = next.sort((a, b) => a.order - b.order);
      };
      state.posts.forEach(updateOne);
      if (state.selectedPost) updateOne(state.selectedPost);
    },
    updatePostProcessed(
      state,
      action: PayloadAction<{ postId: string; processed: boolean }>
    ) {
      const { postId, processed } = action.payload;
      const setProcessed = (post: Post) => {
        if (post.id === postId) post.processed = processed;
      };
      state.posts.forEach(setProcessed);
      if (state.selectedPost?.id === postId)
        state.selectedPost.processed = processed;
    },
    setSelectedPost(state, action: PayloadAction<Post | null>) {
      state.selectedPost = action.payload;
    },
    clearSelectedPost(state) {
      state.selectedPost = null;
    },
    mergePostUpdate(state, action: PayloadAction<Post>) {
      const incoming = action.payload;
      const mergeOne = (p: Post): Post => ({
        ...p,
        ...incoming,
        author: { ...p.author, ...incoming.author },
        images:
          incoming.images !== undefined ? incoming.images : p.images,
      });
      state.posts = state.posts.map((p) =>
        p.id === incoming.id ? mergeOne(p) : p,
      );
      if (state.selectedPost?.id === incoming.id) {
        state.selectedPost = mergeOne(state.selectedPost);
      }
    },
  },
});

export const {
  setPosts,
  addPost,
  updatePostMedia,
  updatePostProcessed,
  setSelectedPost,
  clearSelectedPost,
  mergePostUpdate,
} = postSlice.actions;

export default postSlice.reducer;