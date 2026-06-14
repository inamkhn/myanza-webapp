import { PostService } from "./post.service";
import { pubsub } from "../../common/pubsub";
import {
  COLLECTION_ADDED,
  COMMENT_DELETED,
  COMMENT_LIKE_TOGGLED,
  DEFAULT_LIMIT,
  COLLECTION_UPDATED,
  MAX_LIMIT,
  POST_COMMENT_REPLIED,
  POST_COMMENTED,
  POST_LIKE_TOGGLED,
  POST_MEDIA_PROCESSED,
  POST_PROCESSED,
} from "./post.constants";
import { Post } from "@prisma/client";
import { EntityType, PostLikeQuery } from "../../common/enums/entity-type.enum";
import { withFilter } from "graphql-subscriptions";
import { GraphQLError } from "graphql";
import { consumeRateLimit } from "../../common/rateLimiter";
import { markPostAsViewed } from "./post.helper";
const postService = new PostService();

export const postResolvers = {
  Query: {
    postLikes: async (
      _: any,
      { postId, query = PostLikeQuery.ALL, cursor, limit = DEFAULT_LIMIT }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const entityId = user ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
        ? session?.activeCompanyId
        : user.id
        : guestId;
      const entityType: EntityType = user ? session?.activeProfile === "COMPANY"
        ? EntityType.COMPANY
        : EntityType.USER
        : EntityType.GUEST;
      return postService.postLikes(postId, entityId, entityType, query, cursor, limit);
    },
    personalizedFeed: async (
      _: any,
      { cursor, limit = DEFAULT_LIMIT }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const entityId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : guestId;

      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)

          : DEFAULT_LIMIT;
      const entityType: EntityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return postService.getPersonalizedFeed(entityId, entityType, cursor, safeLimit);
    },
    searchPosts: async (
      _: any,
      { query, cursor, limit = DEFAULT_LIMIT }: any,
      { user, req, session }: any
    ) => {
      const entityId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const entityType: EntityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;

      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)
          : DEFAULT_LIMIT;

      const result = await postService.searchPosts(entityId, entityType, query, cursor, safeLimit);
      return result;
    },
    profilePosts: async (
      _: any,
      { entityId, entityType, cursor, limit }: any,
      { req, user, session }: any
    ) => {
      const viewerId = user ?
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const viewerType =
        user ? session?.activeProfile === EntityType.COMPANY
          ? EntityType.COMPANY
          : EntityType.USER
          : EntityType.GUEST;

      return postService.profilePosts(
        entityId || viewerId,
        entityType || viewerType,
        viewerId,
        viewerType,
        cursor,
        limit
      );
    },
    profilePostReplies: async (
      _: any,
      { entityId, entityType, cursor, limit }: any,
      { req, user, session }: any
    ) => {
      const viewerId = user ?
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const viewerType = user ?
        session?.activeProfile === EntityType.COMPANY
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return postService.profilePostReplies(
        entityId || viewerId,
        entityType || viewerType,
        viewerId,
        viewerType,
        cursor,
        limit
      );
    },
    profilePostMedia: async (
      _: any,
      { entityId, entityType, cursor, limit }: any,
      { req, user, session }: any
    ) => {
      const viewerId = user ?
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const viewerType = user ?
        session?.activeProfile === EntityType.COMPANY
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return postService.profilePostMedia(
        entityId || viewerId,
        entityType || viewerType,
        viewerId,
        viewerType,
        cursor,
        limit
      );
    },
    post: async (_: any, { slug }: any, { user, req, session }: any) => {
      const guestId = req.cookies?.guestId || null;
      const entityId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : guestId;
      const entityType: EntityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;

      if (typeof slug === "string" && slug.includes("?")) {
        const [postSlugRaw, qs] = slug.split("?", 2);
        const normalizedPath = postSlugRaw.replace(/^\/+/, "");
        const postSlug = normalizedPath.startsWith("status/")
          ? normalizedPath.slice("status/".length)
          : normalizedPath;
        const params = new URLSearchParams(qs || "");

        const s = params.get("s");
        const sigParam = params.get("sig");

        if (s) {
          const dotIdx = s.indexOf(".");
          const shareId = dotIdx >= 0 ? s.slice(0, dotIdx) : s;
          const sig = dotIdx >= 0 ? s.slice(dotIdx + 1) : sigParam;
          if (shareId && sig) {
            return postService.sharePost(
              entityId,
              entityType,
              shareId,
              postSlug,
              sig,
            );
          }
        }

        // If query params are present but incomplete, fall back to normal post by slug part.
        return postService.post(entityId, entityType, postSlug);
      }

      const normalizedSlug =
        typeof slug === "string" ? slug.replace(/^\/+/, "").replace(/^status\//, "") : slug;
      return postService.post(entityId, entityType, normalizedSlug);
    },
    sharePost: async (
      _: any,
      { slug, postSlug, sig }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const actorId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : guestId;
      const actorType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      const post = await postService.sharePost(
        actorId,
        actorType,
        slug,
        postSlug,
        sig,
      );
      return post;
    },
    trendingPosts: async (_: any, { limit }: any, { user, session }: any) => {
      const userId = user && session?.activeProfile !== "COMPANY" ? user.id : null;
      const companyId = user && session?.activeProfile === "COMPANY" ? session?.activeCompanyId : null;

      return postService.trendingPosts(userId, companyId, limit);
    },
    getPostComments: async (
      _: any,
      { postId, cursor, limit = DEFAULT_LIMIT }: any,
      { req, user, session }: any
    ) => {
      const entityId = user ?
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const entityType = user ?
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)
          : DEFAULT_LIMIT;
      return postService.getPostComments(
        entityId,
        entityType,
        postId,
        cursor,
        safeLimit
      );
    },
    getCommentReplies: async (
      _: any,
      { commentId, cursor, limit = DEFAULT_LIMIT }: any,
      { req, user, session }: any
    ) => {
      const entityId = user ?
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const entityType = user ?
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)
          : DEFAULT_LIMIT;
      return postService.getCommentReplies(
        entityId,
        entityType,
        commentId,
        cursor,
        safeLimit
      );
    },
    searchUsersForMention: async (
      _: any,
      { query, limit }: any,
      { user }: any
    ) => {
      return postService.searchUsersForMention(user.id, query, limit);
    },
    trashedPosts: async (_: any, { cursor, limit }: any, { user }: any) => {
      return postService.trashedPosts(user.id, cursor, limit);
    },
    // hashtags
    hashTags: async (_: any, { prefix, cursor, limit }: any, { user }: any) => {
      return postService.getHashTags(prefix || "", cursor, limit);
    },
    savedPosts: async (_: any, { cursor, limit }: any, { user }: any) => {
      return await postService.savedPosts(user.id, cursor, limit);
    },
    collections: async (_: any, { cursor, limit }: any, { user }: any) => {
      return await postService.collections(user.id, cursor, limit);
    },
    collectionItems: async (
      _: any,
      { collectionId, cursor, limit }: any,
      { user }: any
    ) => {
      return await postService.collectionItems(
        user.id,
        collectionId,
        cursor,
        limit
      );
    },
  },
  Post: {
    viewerCanEdit: (post: Post, _: any, { user }: any) => {
      if (!user) return false;
      return post.authorId === user.id;
    },
    location: async (parent: any, _: any) => {
      let location = null;
      if (parent?.location) { 
        location = parent.location;
      } else if (parent?.author?.location) {
        try {
          const jsonLocation = JSON.parse(parent.author.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`;
        } catch (error) {
          location = null;
        }
      }else {
        location = null;
      }
      return location;
    },
  },
  OriginalPost: {
    location: async (parent: any, _: any) => {
      let location = null;
      if (parent?.location) {
        location = parent.location;
      } else if (parent?.author?.location) {
        try {
          const jsonLocation = JSON.parse(parent.author.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`;
        } catch (error) {
          location = null;
        }
      }else {
        location = null;
      }
      return location;
    },
  },

  Mutation: {
    searchSuggestions: async (
      _: any,
      { prefix, page, limit }: any,
      { user, req }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const userId = user ? user.id : null;
      return postService.searchSuggestions(
        userId,
        guestId,
        prefix,
        page,
        limit
      );
    },
    searchResults: async (
      _: any,
      { query, cursor, limit = DEFAULT_LIMIT }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const userId = user ? user.id : null;
      const companyId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : null;
      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)
          : DEFAULT_LIMIT;
      return postService.searchResults(
        userId,
        companyId,
        guestId,
        query,
        cursor,
        safeLimit
      );
    },
    createPost: async (
      _: any,
      { content, visibility, files }: any,
      ctx: { req: any; res: Response; user: any; session: any }
    ) => {
      const { session, user } = ctx;

      const companyId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : null;

      const { post, mentionedEntities } = await postService.createPost({
        content,
        visibility,
        files,
        authorId: user.id,
        companyId,
        username: user.username,
      });
      // push to trending profile
      // for (const mentionedUser of mentionedEntities) {
      //   await trendingService.updateTrend(
      //     mentionedUser,
      //     "mention",
      //     "increment"
      //   );
      // }
      // index post to ES
      return post;
    },
    repost: async (
      _: any,
      { postId, content, visibility, files }: any,
      ctx: { req: any; res: Response; user: any; session: any }
    ) => {
      const { user, session, req } = ctx;
      const companyId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : null;
      return postService.repost(
        user.username,
        user.id,
        companyId,
        postId,
        content,
        visibility,
        files
      );
    },
    toggleLikePost: async (
      _: any,
      { postId }: any,
      ctx: { req: Request; res: Response; user: any; session: any }
    ) => {
      const { user, session } = ctx;
      const actorId =
        session?.activeProfile === "COMPANY" && session.activeCompanyId
          ? session.activeCompanyId
          : user.id;
      const actorType: EntityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return postService.toggleLikePost(user.username, postId, actorId, actorType);
    },
    notInterestedPost: async (
      _: any,
      { postId }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const actorId = user
        ? session?.activeProfile === "COMPANY" && session.activeCompanyId
          ? session.activeCompanyId
          : user.id
        : guestId;
      const actorType: EntityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return await postService.notInterestedPosts(actorId, actorType, postId);
    },
    addComment: async (
      _: any,
      { postId, content, parentId, files }: any,
      ctx: { req: any; res: Response; user: any; session: any }
    ) => {
      const { user, session } = ctx;
      const actorId =
        session?.activeProfile === "COMPANY"
          ? session.activeCompanyId
          : user.id;
      const actorType: EntityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;

      return postService.addComment({
        username: user.username,
        postId,
        content,
        files,
        parentId,
        actorId,
        actorType,
      });
    },
    deleteComment: async (_: any, { commentId }: any, { user, session }: any) => {
      if (!commentId) {
        throw new GraphQLError("Comment ID is required", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      const actorId =
        session?.activeProfile === "COMPANY"
          ? session.activeCompanyId
          : user.id;
      const actorType: EntityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await postService.deleteComment(actorId, actorType, commentId);
    },
    deletePost: async (_: any, { postId }: any, { user }: any) => {
      return postService.deletePost(postId, user.id);
    },
    restorePosts: async (_: any, { postIds }: any, { user }: any) => {
      return postService.restorePosts(postIds, user.id);
    },
    deletePostsPermanently: async (_: any, { postIds }: any, { user }: any) => {
      return postService.deletePostsPermanently(user.id, postIds);
    },
    recordPostView: async (
      _: any,
      { input }: any,
      { user, req, session }: any
    ) => {
      const entityId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : req.cookies?.guestId;

      // For guests, ensure we have a valid entityId for post view tracking
      if (!user && !entityId) {
        throw new GraphQLError("Guest session not found. Please refresh the page.", {
          extensions: { code: "GUEST_SESSION_REQUIRED" },
        });
      }

      const entityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;

      // rate limit recordPostView        
      const key = `${entityType}:${entityId}`;
      const viewRes = await consumeRateLimit(key, "recordPostView");
      if (!viewRes.allowed) {
        throw new GraphQLError(`Too many post views. Try again in ${viewRes.retryAfter} seconds.`, {
          extensions: { code: "TOO_MANY_REQUESTS" },
        });
      }
      const result = await postService.recordPostView(entityId, entityType, input.events);
      if (result && process.env.NODE_ENV !== "local") {
        await markPostAsViewed(entityId, input.events);
      }
      return result;
    },
    updatePost: async (
      _: any,
      { postId, content, visibility, files, deleteImageIds }: any,
      { user }: any
    ) => {
      return postService.updatePost({
        postId,
        content,
        visibility,
        files,
        deleteImageIds,
        authorId: user.id,
      });
    },
    clearSearchHistory: async (_: any, __: any, { user, req }: any) => {
      const guestId = req.cookies?.guestId || null;
      const userId = user ? user.id : null;
      return postService.clearSearchHistory(userId, guestId);
    },
    savePost: async (_: any, { postId }: any, { user, session }: any) => {
      const entityId = session?.activeProfile === "COMPANY" && session?.activeCompanyId
        ? session?.activeCompanyId
        : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await postService.savePost(entityId, entityType, postId);
    },
    createCollection: async (
      _: any,
      { name, description }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY"
          ? session.activeCompanyId
          : user.id;
      const entityType: EntityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await postService.createCollection(entityId, entityType, name, description);
    },
    addPostToCollection: async (
      _: any,
      { savedPostId, collectionId }: any,
    ) => {
      return await postService.addPostToCollection(savedPostId, collectionId);
    },
    removePostFromCollection: async (
      _: any,
      { savedPostId, collectionId }: any,
      { user }: any
    ) => {
      return await postService.removePostFromCollection(
        user.id,
        savedPostId,
        collectionId
      );
    },
    editCollection: async (
      _: any,
      { collectionId, name, description }: any,
      { user }: any
    ) => {
      return await postService.editCollection(
        user.id,
        collectionId,
        name,
        description
      );
    },
    removeSavedPost: async (_: any, { savedPostId }: any, { user, session }: any) => {
      const entityId = session?.activeProfile === "COMPANY" && session?.activeCompanyId
        ? session?.activeCompanyId
        : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await postService.removeSavedPost(entityId, entityType, savedPostId);
    },
    deleteCollection: async (_: any, { collectionId }: any, { user }: any) => {
      return await postService.deleteCollection(user.id, collectionId);
    },
    sharePostLink: async (
      _: any,
      { postId, platform, recipients }: any,
      { user, req, session }: any
    ) => {
      // const ipAddress: string | null =
      //   req.headers["x-forwarded-for"] || req.socket.remoteAddress || null;
      // const userAgent: string | null = req.headers["user-agent"] || null;
      // const referrer: string | null = req.headers["referer"] || null;

      const guestId = req.cookies?.guestId || null;
      const actorId = user
        ? session?.activeProfile === "COMPANY" && session.activeCompanyId
          ? session.activeCompanyId
          : user.id
        : guestId;
      const actorType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return await postService.sharePostLink(
        actorId,
        actorType,
        postId,
        platform,
        recipients
      );
    },
    toggleCommentLike: async (
      _: any,
      { commentId }: any,
      { user, session }: any
    ) => {
      const actorId =
        session?.activeProfile === "COMPANY"
          ? session.activeCompanyId
          : user.id;
      const actorType: EntityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await postService.toggleCommentPost(actorId, actorType, commentId);
    },
  },
  Subscription: {
    postMediaProcessed: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(POST_MEDIA_PROCESSED),
        (payload: any, args: any) =>

          payload?.postMediaProcessed?.postId === args.postId
      ),
      resolve: (payload: any) => payload?.postMediaProcessed ?? null,
    },
    postProcessed: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(POST_PROCESSED),
        (payload: any, args: any) =>
          payload?.postProcessed?.postId === args.postId
      ),
      resolve: (payload: any) => payload?.postProcessed ?? null,
    },
    collectionUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(COLLECTION_UPDATED),
        (payload, args) => {
          return payload.collectionUpdated?.collectionId === args.collectionId;
        }
      ),
      resolve: (payload: any, args: any) => {
        const data = payload?.collectionUpdated;
        return {
          collectionId: data?.collectionId ?? args?.collectionId ?? "",
          posts: data?.posts ?? 0,
        };
      },
    },
    collectionAdded: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(COLLECTION_ADDED),
        (payload, args) => {
          return payload.collectionAdded.entityId === args.entityId && payload.collectionAdded.entityType === args.entityType;
        }
      ),
      resolve: (payload: any) => payload.collectionAdded.collection,
    },
    commentDeleted: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(COMMENT_DELETED),
        (payload, args) => {
          return payload.commentDeleted.commentId === args.commentId;
        }
      ),
      resolve: (payload: any) => payload.commentDeleted,
    },
    postLikeToggled: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(POST_LIKE_TOGGLED),
        (payload, args) => {
          return payload.postLiked.postId === args.postId;
        }
      ),
      resolve: (payload: any) => ({
        liked: payload.postLiked.liked,
        likedBy: payload.postLiked.likedBy,
        likeCount: payload.postLiked.likeCount,
      }),
    },
    postCommented: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(POST_COMMENTED),
        (payload, args) => {
          return payload.postCommented.postId === args.postId;
        }
      ),
      resolve: (payload: any) => payload.postCommented.comment,
    },
    postCommentReplied: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(POST_COMMENT_REPLIED),
        (payload, args) => {
          return payload.postCommentReplied.commentId === args.commentId;
        }
      ),
      resolve: (payload: any) => payload.postCommentReplied.comment,
    },
    commentLikeToggled: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(COMMENT_LIKE_TOGGLED),
        (payload, variables) =>
          payload.commentLikeToggled.commentId === variables.commentId
      ),
      resolve: (payload: any) => ({
        liked: payload.commentLikeToggled.liked,
        likeCount: payload.commentLikeToggled.likeCount,
      }),
    },
  },
  SearchUser: {
    verifiedBadge: async (parent: any, _: any) => {
      if (typeof parent?.verifiedBadge === "boolean") return parent.verifiedBadge;
      if (typeof parent?.verifiedBadge === "string") {
        return parent.verifiedBadge.toLowerCase() === "true";
      }
      return parent?.verified ? true : false;
    },
  },
  MentionSuggestion: {
    verifiedBadge: async (parent: any, _: any) => {
      if (typeof parent?.verifiedBadge === "boolean") return parent.verifiedBadge;
      if (typeof parent?.verifiedBadge === "string") {
        return parent.verifiedBadge.toLowerCase() === "true";
      }
      return parent?.verified ? true : false;
    },
  },
  Comment: {
    content: (parent: any, _: any) => {
      if (parent.isDeleted) {
        return "This comment was removed";
      }
      return parent.content;
    },
  },
  PostLikeEntity: {
    __resolveType(obj: any) {
      return obj?.__typename ?? (obj?.username != null ? "PostLikeUser" : "PostLikeCompany");
    },
    
  },
  PostLikeUser: {
    bio: async (parent: any) => {
      const raw =
        typeof parent?.bio === "string"
          ? parent.bio
          : typeof parent?.location === "string"
            ? parent.location
            : "";
      const oneLine = raw.replace(/\s+/g, " ").trim();
      return oneLine || null;
    },
    verifiedBadge: async (parent: any, _: any) => {
      if (typeof parent?.verifiedBadge === "boolean") return parent.verifiedBadge;
      return parent?.verified ? true : false;
    },
  },
  PostLikeCompany: {
    verifiedBadge: async (parent: any, _: any) => {
      if (typeof parent?.verifiedBadge === "boolean") return parent.verifiedBadge;
      return parent?.verified ? true : false;
    },
    bio: async (parent: any) => {
      const raw =
        typeof parent?.bio === "string"
          ? parent.bio
          : typeof parent?.location === "string"
            ? parent.location
            : "";
      const oneLine = raw.replace(/\s+/g, " ").trim();
      return oneLine || null;
    },
  },
  
};
