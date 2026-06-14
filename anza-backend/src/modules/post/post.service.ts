import { PostRepository } from "./post.repository";
import { generateShortSlug } from "../../utils/slug";
import { uploadService } from "../upload/upload.service";
import { prisma } from "../../prisma";
import {
  CollectionSchema,
  createPostSchema,
  getSinglePost,
  RepostSchema,
  updatePostSchema,
} from "./post.validation";
import { pubsub, redisClient } from "../../common/pubsub";
import {
  COLLECTION_ADDED,
  COMMENT_DELETED,
  COMMENT_LIKE_TOGGLED,
  COLLECTION_UPDATED,
  POST_COMMENT_REPLIED,
  POST_COMMENTED,
  POST_LIKE_TOGGLED,
} from "./post.constants";

import { GraphQLError } from "graphql";
import {
  CompanyStatus,
  EntityStatus,
  LikeStatus,
  MentionEntityType,
} from "@prisma/client";
import { Notification } from "../../common/notification";
import { extractHashtags } from "../../utils/hashtag";
import { UserService } from "../user/user.service";
import { trendingTopic } from "../../services/trending/trendingTopics";
import {
  AccountStatus,
  ActivityActionType,
  ActivityEntityType,
  ActorType,
  EntityType,
  PostLikeQuery,
  PostTypeEnum,
} from "../../common/enums/entity-type.enum";
import {
  extractMentionedEntities,
  getExistingPostMentions,
  mapToIdSet,
  removeMentionsFromContent,
  generateShareId,
  signPayload,
  signPayloadShort,
  verifySignature,
} from "./post.helper";
import { InterestScore } from "../../common/InterestScore";
import { TopicRepository } from "../topic/topic.repository";
import { PostsElasticRepository } from "./es.post";
import crypto from "crypto";
import { checkText } from "../../common/profanity/profanity";
import { UsersElasticRepository } from "../user/es.user";
import { FollowRepository } from "../follow/follow.repository";
import { UserRepository } from "../user/user.repository";
import { processPostDocumentQueue } from "../../jobs/worker";
import { ActivityLogService } from "../activitylog/activitylog.service";
import { CompanyRepository } from "../company/company.repository";

const MAX_SUGGESTION_FETCH = 200;
const MAX_TRENDING_TERMS = 2000;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class PostService {
  private postRepository = new PostRepository();
  private notification = new Notification();
  private userService = new UserService();
  private interestScore = new InterestScore();
  private topicRepository = new TopicRepository();
  private postElasticRepository = new PostsElasticRepository();
  private userElasticRepository = new UsersElasticRepository();
  private followRepository = new FollowRepository();
  private userRepository = new UserRepository();
  private activityLogService = new ActivityLogService();
  private companyRepository = new CompanyRepository();

  async postLikes(
    postId: string,
    entityId: string,
    entityType: EntityType,
    query: PostLikeQuery,
    cursor: any,
    limit: any,
  ) {
    const { data, nextCursor, hasMore } = await this.postRepository.postLikes(
      postId,
      query,
      cursor,
      limit,
    );

    const isGuest = !entityId || entityType === EntityType.GUEST;
    let followedUserSet = new Set<string>();
    let followedCompanySet = new Set<string>();

    if (!isGuest) {
      const userIds = data.map((like: any) => like.user?.id).filter(Boolean);
      const companyIds = data
        .map((like: any) => like.company?.id)
        .filter(Boolean);
      const { followedUserIds, followedCompanyIds } =
        await this.followRepository.getFollowedIdsByActor(
          entityId,
          entityType,
          userIds,
          companyIds,
        );
      followedUserSet = new Set(followedUserIds);
      followedCompanySet = new Set(followedCompanyIds);
    }

    const likes = data
      .map((like: any) => {
        if (like.user) {
          const rawBio = typeof like.user.bio === "string" ? like.user.bio : "";
          const bio = rawBio.replace(/\s+/g, " ").trim();
          return {
            __typename: "PostLikeUser" as const,
            entityType: "USER",
            id: like.user.id,
            username: like.user.username,
            name: like.user.name,
            profileImage: like.user.profileImage,
            verifiedBadge: like.user.verified ?? false,
            isFollowing: followedUserSet.has(like.user.id),
            bio,
          };
        }
        if (like.company) {
          const rawBio =
            typeof like.company.bio === "string" ? like.company.bio : "";
          const bio = rawBio.replace(/\s+/g, " ").trim();
          return {
            __typename: "PostLikeCompany" as const,
            entityType: "COMPANY",
            id: like.company.id,
            name: like.company.name,
            displayName: like.company.displayName,
            logo: like.company.logo,
            verifiedBadge: like.company.verified ?? false,
            isFollowing: followedCompanySet.has(like.company.id),
            bio,
          };
        }
        return null;
      })
      .filter(Boolean);

    return { likes, nextCursor, hasMore };
  }
  async deleteComment(
    actorId: string,
    actorType: EntityType,
    commentId: string,
  ) {
    const comment = await this.postRepository.findCommentById(commentId);
    if (!comment) {
      throw new GraphQLError(
        "This comment may have been deleted or no longer accessible.",
        {
          extensions: { code: "NOT_FOUND" },
        },
      );
    }
    if (comment.isDeleted) {
      throw new GraphQLError(
        "This comment may have been deleted or no longer accessible.",
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }
    const isCommentAuthor =
      (actorType === EntityType.USER && comment.authorUserId === actorId) ||
      (actorType === EntityType.COMPANY && comment.authorCompanyId === actorId);

    let removedBy: "POST_OWNER" | "COMMENT_OWNER" | null = null;

    if (!isCommentAuthor) {
      const post = await this.postRepository.findPostById(comment.postId);
      if (!post) {
        throw new GraphQLError(
          "You are not authorized to perform this action.",
          {
            extensions: { code: "UNAUTHORIZED" },
          },
        );
      }
      const isPostOwner =
        (actorType === EntityType.USER && post.author.id === actorId) ||
        (actorType === EntityType.COMPANY && post.postedFor?.id === actorId);
      if (isPostOwner) {
        removedBy = "POST_OWNER";
      } else if (comment.parentId) {
        const parentComment = await this.postRepository.findCommentById(
          comment.parentId,
        );
        const isParentCommentAuthor =
          parentComment &&
          ((actorType === EntityType.USER &&
            parentComment.authorUserId === actorId) ||
            (actorType === EntityType.COMPANY &&
              parentComment.authorCompanyId === actorId));
        if (!isParentCommentAuthor) {
          throw new GraphQLError(
            "You are not authorized to perform this action.",
            {
              extensions: { code: "UNAUTHORIZED" },
            },
          );
        }
        removedBy = "COMMENT_OWNER";
      } else {
        throw new GraphQLError(
          "You are not authorized to perform this action.",
          {
            extensions: { code: "UNAUTHORIZED" },
          },
        );
      }
    }

    await this.postRepository.deleteComment(commentId, actorId);
    pubsub.publish(COMMENT_DELETED, {
      commentDeleted: {
        comment: "This comment has been removed.",
        commentId,
      },
    });

    if (removedBy !== null) {
      await this.notification.notifyIdentityWhenCommentRemoved(
        null,
        "SYSTEM",
        comment.postId,
        "POST",
        {
          removedBy,
          slug: comment.post.slug,
          commentId: comment.parentId ? comment.id : null,
          parentCommentId: !comment.parentId ? comment.id : comment.parentId,
          receiverId: comment.authorUserId ?? comment.authorCompanyId ?? null,
          receiverType: comment.authorUserId
            ? EntityType.USER
            : EntityType.COMPANY,
        },
      );
    }

    return { success: true, message: "This comment has been removed." };
  }
  async sharePost(
    actorId: string,
    actorType: EntityType,
    slug: string,
    postSlug: string | null | undefined,
    sig: string,
  ) {
    const postShare = await this.postRepository.findPostShareRecord(slug);
    if (!postShare) {
      console.warn("[sharePost] shareId not found", {
        shareId: slug,
        postSlug,
        sigLen: sig?.length,
        actorType,
      });
      throw new GraphQLError(
        "This post may have been deleted by the author or is no longer accessible.",
        { extensions: { code: "BAD_USER_INPUT" } },
      );
    }

    // Validate against DB post slug, and verify signature against (shareId + postSlug).
    const post = await this.postRepository.findPostById(postShare.postId);
    const dbPostSlug = post?.slug;
    if (!dbPostSlug) {
      console.warn("[sharePost] post missing for shareId", {
        shareId: slug,
        postId: postShare.postId,
      });
      throw new GraphQLError(
        "This post may have been deleted by the author or is no longer accessible.",
        { extensions: { code: "BAD_USER_INPUT" } },
      );
    }
    if (postSlug && postSlug !== dbPostSlug) {
      console.warn("[sharePost] postSlug mismatch", {
        shareId: slug,
        urlPostSlug: postSlug,
        dbPostSlug,
        postId: postShare.postId,
      });
      throw new GraphQLError(
        "This post may have been deleted by the author or is no longer accessible.",
        { extensions: { code: "BAD_USER_INPUT" } },
      );
    }

    // Verify signature against (shareId + postSlug).
    // Accept new short signature (first 16 chars) and legacy full signature.
    const fullOk = signPayload(slug, dbPostSlug) === sig;
    const shortOk = signPayloadShort(slug, dbPostSlug) === sig;
    if (!fullOk && !shortOk) {
      // Backward compatibility for very old links that only signed (shareId)
      const legacyOk = verifySignature(slug, sig);
      if (!legacyOk) {
        console.warn("[sharePost] signature mismatch", {
          shareId: slug,
          postId: postShare.postId,
          dbPostSlug,
          sigLen: sig?.length,
          fullOk,
          shortOk,
          legacyOk,
        });
        throw new GraphQLError(
          "This post may have been deleted by the author or is no longer accessible.",
          { extensions: { code: "BAD_USER_INPUT" } },
        );
      }
    }

    if (!postShare.viewed) {
      try {
        await this.postRepository.markPostShareViewed(postShare.id);
        try {
          await this.postElasticRepository.updateEngagementScoreInES(
            postShare.postId,
            "SHARE",
          );
        } catch (e) {
        }
      } catch (e) {
      }
    }
    return await this.postRepository.sharePost(
      postShare.postId,
      actorId,
      actorType,
    );
  }
  async toggleCommentPost(
    actorId: string,
    actorType: EntityType,
    commentId: string,
  ) {
    let commentLiked = false;
    const comment = await this.postRepository.findCommentById(commentId);
    if (!comment) {
      throw new GraphQLError("Comment not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const targetId = comment.authorUserId
      ? comment.authorUserId
      : comment.authorCompanyId!;
    const targetType = comment.authorUserId
      ? EntityType.USER
      : EntityType.COMPANY;
    // check if user aleady liked the comment
    const alreadyLiked = await this.postRepository.findCommentLike(
      commentId,
      actorId,
      actorType,
    );
    if (alreadyLiked) {
      // delete comment like
      await this.postRepository.deleteCommentLike(alreadyLiked.id);
      await this.interestScore.commentUnliked({
        actorId,
        actorType,
        targetId,
        targetType,
        extras: {},
      });
      commentLiked = false;
    } else {
      await this.postRepository.createCommentLike(
        commentId,
        actorId,
        actorType,
      );
      await this.interestScore.commentLiked({
        actorId,
        actorType,
        targetId,
        targetType,
        extras: {},
      });
      commentLiked = true;
    }
    const totalLikes = await this.postRepository.countCommentLikes(commentId);
    pubsub.publish(COMMENT_LIKE_TOGGLED, {
      commentLikeToggled: {
        commentId,
        liked: commentLiked,
        likeCount: totalLikes,
      },
    });
    return {
      success: true,
      message: commentLiked
        ? "You liked this comment."
        : "You removed your like from this comment.",
      liked: commentLiked,
      likeCount: totalLikes,
    };
  }
  async sharePostLink(
    actorId: string,
    actorType: EntityType,
    postId: string,
    platform: string,
    recipients: string[],
  ) {
    const post = await this.postRepository.findPostById(postId);
    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const recentShare = await this.postRepository.findPostShareByActor(
      actorId,
      actorType,
      postId,
    );
    // if (recentShare) {
    //   throw new GraphQLError("Please wait before sharing again", {
    //     extensions: { code: "TOO_MANY_REQUESTS" },
    //   });
    // }
    const shareId = generateShareId();
    const postSlug = post.slug;
    await this.postRepository.createPostShare(
      actorId,
      actorType,
      postId,
      shareId,
      platform,
      recipients,
    );

    await this.interestScore.postShared({
      actorId,
      actorType,
      targetId: post.postedForId ? post.postedForId : post.authorId,
      targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
      extras: { postId: postId },
    });
    const sig = signPayloadShort(shareId, postSlug);
    // Use a non-conflicting route in Next.js (root slug conflicts with /[username]).
    return `/status/${postSlug}?s=${shareId}.${sig}`;
  }
  async deleteCollection(userId: string, collectionId: string) {
    const collection =
      await this.postRepository.findCollectionById(collectionId);
    if (!collection) {
      throw new GraphQLError("Collection not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    // if collection belongs to this user
    if (collection.userId !== userId) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    await this.postRepository.deleteCollection(collectionId);
    return { success: true, collectionId, message: "Collection deleted" };
  }
  async removeSavedPost(
    entityId: string,
    entityType: EntityType,
    savedPostId: string,
  ) {
    const savedPost = await this.postRepository.findSavedPostById(savedPostId);
    if (!savedPost) {
      throw new GraphQLError("Post is not on your saved list", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    if (
      (entityType === EntityType.USER && savedPost.userId !== entityId) ||
      (entityType === EntityType.COMPANY && savedPost.companyId !== entityId)
    ) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    await this.postRepository.removeSavedPost(savedPostId);
    await this.interestScore.postUnsaved({
      actorId: entityId,
      actorType: entityType,
      targetId: savedPost.post.postedForId ?? savedPost.post.authorId,
      targetType: savedPost.post.postedForId
        ? EntityType.COMPANY
        : EntityType.USER,
      extras: { postId: savedPost.post.id },
    });
    return { success: true, message: "Post removed from saved list" };
  }
  async editCollection(
    userId: string,
    collectionId: string,
    name: string,
    description: string,
  ) {
    const validatedData = CollectionSchema.safeParse({ name, description });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }
    const collection =
      await this.postRepository.findCollectionById(collectionId);
    if (!collection) {
      throw new GraphQLError("Collection not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    // if collection belongs to this user
    if (collection.userId !== userId) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    return await this.postRepository.editCollection(
      collectionId,
      name,
      description,
    );
  }
  async collectionItems(
    userId: string,
    collectionId: string,
    cursor: string,
    limit: number,
  ) {
    const collection =
      await this.postRepository.findCollectionById(collectionId);
    if (!collection) {
      throw new GraphQLError("Collection not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    // if collection belongs to this user
    if (collection.userId !== userId) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const result = await this.postRepository.collectionItems(
      collectionId,
      cursor,
      limit,
    );
    const collectionPostsCount =
      await this.postRepository.collectionPostsCount(collectionId);
    let nextCursor = null;
    if (result.length > limit) {
      nextCursor = result[limit].id;
      result.pop();
    }
    const formatted = result.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      collection: { ...row.collection, posts: collectionPostsCount },

      post: {
        id: row.post.id,
        content: row.post.content,
        slug: row.post.slug,
        deletedAt: row.post.deletedAt,
        createdAt: row.post.createdAt,
        updatedAt: row.post.updatedAt,
        author: row.post.author,
        images: row.post.images,
      },
    }));
    return {
      savedPosts: formatted,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async removePostFromCollection(
    userId: string,
    savedPostId: string,
    collectionId: string,
  ) {
    const collection =
      await this.postRepository.findCollectionById(collectionId);
    if (!collection) {
      throw new GraphQLError("Collection not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    // if collection belongs to this user
    if (collection.userId !== userId) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const result =
      await this.postRepository.removePostFromCollection(savedPostId);
    if (!result) {
      return { status: false, collection: null };
    }
    const postsCount = Math.max(0, (collection._count?.posts ?? 0) - 1);
    pubsub.publish(COLLECTION_UPDATED, {
      collectionUpdated: { collectionId, posts: postsCount },
    });
    return {
      status: true,
      collection: { ...collection, posts: postsCount },
    };
  }
  async addPostToCollection(savedPostId: string, collectionId: string) {
    // check if post is saved
    const postId = await this.postRepository.isPostSaved(savedPostId);
    if (!postId) {
      throw new GraphQLError("Post not saved", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const collection =
      await this.postRepository.findCollectionById(collectionId);
    if (!collection) {
      throw new GraphQLError("Collection not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const alreadyInCollection = await this.postRepository.isPostInCollection(
      savedPostId,
      collectionId,
    );
    if (alreadyInCollection) {
      throw new GraphQLError("Post is already in this collection", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const savedPost = await this.postRepository.addPostToCollection(
      savedPostId,
      collectionId,
    );
    if (!savedPost) {
      return { status: false, collection: null };
    }

    pubsub.publish(COLLECTION_UPDATED, {
      collectionUpdated: {
        collectionId,
        posts: (collection._count?.posts ?? 0) + 1,
      },
    });
    return {
      status: true,
      collection: { ...collection, posts: (collection._count?.posts ?? 0) + 1 },
    };
  }
  async collections(userId: string, cursor: string, limit: number) {
    const collections = await this.postRepository.collections(
      userId,
      cursor,
      limit,
    );
    let nextCursor = null;
    if (collections.length > limit) {
      const nextItem = collections[limit];
      nextCursor = nextItem?.id || null;
      collections.pop();
    }
    const formattedCollections = collections.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      posts: c._count?.posts ?? 0,
      createdAt: c.createdAt,
    }));
    return {
      collections: formattedCollections,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async createCollection(
    entityId: string,
    entityType: EntityType,
    name: string,
    description: string,
  ) {
    const validatedData = CollectionSchema.safeParse({ name, description });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }
    const collection = await this.postRepository.createCollection(
      entityId,
      entityType,
      name,
      description,
    );
    if (!collection) {
      throw new GraphQLError("Failed to create collection", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
    pubsub.publish(COLLECTION_ADDED, {
      collectionAdded: {
        entityId,
        entityType,
        collection: { ...collection, posts: 0 },
      },
    });
    return collection;
  }
  async savedPosts(userId: string, cursor: string, limit: number) {
    const savedPosts = await this.postRepository.savedPosts(
      userId,
      cursor,
      limit,
    );
    let nextCursor = null;
    if (savedPosts.length > limit) {
      nextCursor = savedPosts[limit].id;
      savedPosts.pop();
    }
    const formatted = savedPosts.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      collection: row.collection,
      post: {
        id: row.post.id,
        content: row.post.content,
        slug: row.post.slug,
        deletedAt: row.post.deletedAt,
        createdAt: row.post.createdAt,
        author: row.post.author,
        images: row.post.images,
      },
    }));
    return {
      savedPosts: formatted,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async savePost(entityId: string, entityType: EntityType, postId: string) {
    const post = await this.postRepository.findPostById(postId);
    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const exists = await this.postRepository.savedPost(
      entityId,
      entityType,
      postId,
    );
    if (exists)
      throw new GraphQLError("Post already saved", {
        extensions: { code: "ALREADY_SAVED" },
      });
    await this.postRepository.markPostSaved(entityId, entityType, postId);

    await this.interestScore.postSaved({
      actorId: entityId,
      actorType: entityType,
      targetId: post.postedForId ?? post.authorId,
      targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
      extras: { postId },
    });

    return {
      success: true,
      postId: postId,
    };
  }
  async notInterestedPosts(
    actorId: string,
    actorType: EntityType,
    postId: string,
  ) {
    const post = await this.postRepository.findPostById(postId);
    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const exists = await this.postRepository.notInterestedPost(
      actorId,
      actorType,
      postId,
    );

    if (exists)
      return {
        success: false,
        postId: postId,
        message: "Post already marked as not interested",
      };

    const result = await this.postRepository.markPostNotInterested(
      actorId,
      actorType,
      postId,
    );
    await this.interestScore.postNotInterested({
      actorId,
      actorType,
      targetId: post.postedForId ?? post.authorId,
      targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
      extras: { postId },
    });
    return result;
  }
  async getHashTags(prefix: string, cursor: string | null, limit: number) {
    const hashtags = await this.postRepository.getHashTags(
      prefix,
      cursor,
      limit,
    );
    let nextCursor = null;
    if (hashtags.length > limit) {
      nextCursor = hashtags[limit].id;
      hashtags.pop();
    }

    return {
      hashTags: hashtags,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  private async ensureListKey(key: string) {
    const type = await redisClient.type(key);
    if (type !== "list" && type !== "none") {
      await redisClient.del(key);
    }
  }
  async searchResults(
    userId: string | null,
    companyId: string | null,
    guestId: string | null,
    query: string,
    cursor: any,
    limit: number,
  ) {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return true;

    const multi = redisClient.multi();

    const hashtagRegex = /#(\w+)/g;
    const userRegex = /@(\w+)/g;

    const trendingTerms = new Set<string>();
    const historyTerms: string[] = [];
    const usernamesToCache = new Set<string>();

    // Extract hashtags
    let match: RegExpExecArray | null;
    while ((match = hashtagRegex.exec(normalized)) !== null) {
      trendingTerms.add(`#${match[1]}`);
      historyTerms.push(`#${match[1]}`);
    }

    // Extract usernames
    while ((match = userRegex.exec(normalized)) !== null) {
      const handle = `@${match[1]}`;
      trendingTerms.add(handle);
      historyTerms.push(handle);
      usernamesToCache.add(match[1]);
    }

    // Extract keywords (NO full sentence)
    const words = normalized.split(/\s+/);
    for (const word of words) {
      if (word.length > 2 && !word.startsWith("#") && !word.startsWith("@")) {
        trendingTerms.add(word);
        historyTerms.push(word);
      }
    }

    // --- Add full query to history (plain text) ---
    if (!normalized.startsWith("#") && !normalized.startsWith("@")) {
      historyTerms.push(normalized);
    }
    // Increment trending (ONLY clean tokens)
    for (const term of trendingTerms) {
      multi.zincrby("search:trending", 1, term);
    }

    // Trim trending size
    multi.zremrangebyrank("search:trending", 0, -(MAX_TRENDING_TERMS + 1));

    // Store search history (deduped, ordered)
    const historyKey = userId
      ? `search:history:${userId}`
      : guestId
        ? `search:history:${guestId}`
        : null;

    if (historyKey) {
      await this.ensureListKey(historyKey);

      for (const term of historyTerms) {
        multi.lrem(historyKey, 0, term);
        multi.lpush(historyKey, term);
      }

      multi.ltrim(historyKey, 0, 19);
    }

    // Cache user profiles (OUTSIDE parsing)
    if (usernamesToCache.size > 0) {
      const users = await this.userService.findByUsernames(
        Array.from(usernamesToCache),
      );

      for (const user of users) {
        const key = `user:profile:${user.username.toLowerCase()}`;
        multi.hset(key, {
          id: user.id,
          username: user.username,
          name: user.name || user.username,
          verified: user.verified ? "true" : "false",
          profileImage: user.profileImage || "",
          bio: user.bio || "",
        });
        multi.expire(key, 60 * 60 * 24 * 7);
      }
    }

    await multi.exec();

    const cleanQueryForTopics = query
      .replace(/^#/, "")
      .replace(/^@/, "")
      .trim();
    const topics = await this.topicRepository.queryTopics({
      userId,
      companyId,
      query: cleanQueryForTopics,
    });
    const cleanQueryForUsers = query.replace(/^#/, "").replace(/^@/, "").trim();
    const usersResponse = await this.userElasticRepository.searchUsers(
      cleanQueryForUsers,
      3,
      null,
    );
    const usersHits = usersResponse.hits?.hits ?? [];

    const slicedUsersHits = usersHits.slice(0, 3);
    const users = slicedUsersHits.map((hit: any) => hit._source);

    const actorId = userId || companyId;
    let isFollowingMap = new Map<string, boolean>();

    if (actorId) {
      const actorType = userId ? EntityType.USER : EntityType.COMPANY;
      const isFollowing = await this.followRepository.isFollowing(
        actorId,
        actorType,
        users.map((user) => user.id),
      );
      isFollowingMap = new Map(
        isFollowing.map((f) => [f.followingUserId!, true]),
      );
    }

    const formattedUsers = users.map((user) => ({
      id: user.id,
      username: user.username,
      name: user.name,
      verifiedBadge:user.verifiedBadge,
      profileImage: user.profileImage,
      bio: user.bio,
      isFollowing: isFollowingMap.get(user.id) ?? false,
    }));

    const formattedTopics = topics.map((topic) => ({
      id: topic.id,
      topic: topic.name || "",
      isFollowing:
        userId || companyId
          ? topic.hashtagFollowers?.length > 0 || false
          : false,
    }));

    const decodedCursor = cursor
      ? JSON.parse(Buffer.from(cursor, "base64").toString())
      : null;

    const searchCursor = decodedCursor
      ? {
          createdAt: decodedCursor.createdAt,
          id: decodedCursor.id,
        }
      : undefined;

    const entityId = userId || companyId;
    const entityType = userId ? EntityType.USER : EntityType.COMPANY;
    const entityFollowingIds = await this.getEntityFollowings(
      entityId as string,
      entityType,
    );
    const viewerId =
      entityType === EntityType.USER || entityType === EntityType.COMPANY
        ? (entityId as string)
        : null;
    const postResponses = await this.postElasticRepository.searchPosts(
      query,
      limit + 1,
      searchCursor,
      entityFollowingIds,
      viewerId,
    );
    const hits = postResponses.hits?.hits ?? [];
    const hasMore = hits.length > limit;
    const slicedHits = hasMore ? hits.slice(0, limit) : hits;
    const posts = slicedHits.map((hit: any) => hit._source);

    let nextCursor: string | null = null;

    if (hasMore) {
      const lastHit = slicedHits[slicedHits.length - 1];
      if (lastHit.sort) {
        const [createdAt, id] = lastHit.sort;

        nextCursor = Buffer.from(JSON.stringify({ createdAt, id })).toString(
          "base64",
        );
      }
    }
    const postIds = posts.map((post) => post.id);

    const dbPostMediaAndLikeStatus =
      await this.postRepository.getPostMediaAndLikeStatus(
        postIds,
        entityId,
        entityType,
      );
      console.log('dbbbbb',dbPostMediaAndLikeStatus);
    const dbPostMap = new Map(dbPostMediaAndLikeStatus.map((p) => [p.id, p]));

    const formattedPosts = posts.map((post) => {
      const row = dbPostMap.get(post.id);
      const postLocation = row?.location ?? null;
      return {
        ...post,
        images: row?.images ?? [],
        createdAt: row?.createdAt ?? null,
        location: postLocation ?? row?.author?.location ?? null,
        liked: (row?.likes?.length ?? 0) > 0,
        likesCount: post.counts?.likes ?? 0,
        commentsCount: post.counts?.comments ?? 0,
        repostsCount: post.counts?.reposts ?? 0,
        shareCount: post.counts?.shares ?? 0,
        originalPost: row?.originalPost?.author ? row.originalPost : null,
        postedFor: row?.postedFor ?? null,
      };
    });
    return {
      posts: {
        posts: formattedPosts,
        nextCursor,
        hasMore,
      },
      topics: formattedTopics,
      users: formattedUsers.slice(0, 3),
    };
  }
  async searchSuggestions(
    userId: string | null,
    guestId: string | null,
    prefix: string,
    page: number,
    limit: number,
  ) {
    const normalized = prefix.trim().toLowerCase();
    const offset = (page - 1) * limit;

    const historyKey = userId
      ? `search:history:${userId}`
      : guestId
        ? `search:history:${guestId}`
        : null;

    if (!normalized) {
      if (!historyKey) {
        return {
          results: [],
          profiles: [],
          page,
          nextPage: null,
          totalResults: 0,
        };
      }

      await this.ensureListKey(historyKey);

      const [history, totalHistory] = await Promise.all([
        redisClient.lrange(historyKey, offset, offset + limit - 1),
        redisClient.llen(historyKey),
      ]);

      const usernames = history
        .filter((t) => t.startsWith("@"))
        .map((t) => t.slice(1));

      const profiles = usernames.length
        ? await this.fetchTopProfilesByHistory(userId, guestId, usernames)
        : [];

      return {
        results: history,
        profiles,
        page,
        nextPage: offset + limit < totalHistory ? page + 1 : null,
        totalResults: totalHistory,
      };
    }

    const isAt = normalized.startsWith("@");
    const isHash = normalized.startsWith("#");
    const searchText = isAt || isHash ? normalized.slice(1) : normalized;

    const fetchSize = Math.min(limit * 10, MAX_SUGGESTION_FETCH);

    // Read trending terms
    let trending = await redisClient.zrevrange(
      "search:trending",
      0,
      fetchSize - 1,
    );

    // Filter by intent
    if (isAt) {
      trending = trending.filter((t) => t.startsWith("@"));
    } else if (isHash) {
      trending = trending.filter((t) => t.startsWith("#"));
    } else {
      trending = trending.filter(
        (t) => !t.startsWith("@") && !t.startsWith("#"),
      );
    }

    // Prefix match (fast + predictable)
    trending = trending.filter((t) =>
      t.replace(/^[@#]/, "").startsWith(searchText),
    );

    let history: string[] = [];
    if (historyKey) {
      await this.ensureListKey(historyKey);
      history = await redisClient.lrange(historyKey, 0, 20);
    }

    const boosted = [
      ...trending.filter((t) => history.includes(t)),
      ...trending.filter((t) => !history.includes(t)),
    ];

    const totalResults = boosted.length;
    const paged = boosted.slice(offset, offset + limit);
    const nextPage = offset + limit < totalResults ? page + 1 : null;

    const usernames = paged
      .filter((t) => t.startsWith("@"))
      .map((t) => t.slice(1));

    const profiles = usernames.length
      ? await this.fetchTopProfilesByHistory(userId, guestId, usernames)
      : [];

    return {
      results: paged,
      profiles,
      page,
      nextPage,
      totalResults,
    };
  }
  private async fetchTopProfilesByHistory(
    userId: string | null,
    guestId: string | null,
    usernames: string[],
  ) {
    if (usernames.length === 0) return [];

    const historyKey = userId
      ? `search:history:${userId}`
      : guestId
        ? `search:history:guest:${guestId}`
        : null;

    let history: string[] = [];
    if (historyKey) {
      history = await redisClient.lrange(historyKey, 0, 19);
    }

    const profiles = await Promise.all(
      usernames.map(async (username) => {
        const data = await redisClient.hgetall(
          `user:profile:${username.toLowerCase()}`,
        );
        if (!data || Object.keys(data).length === 0) return null;

        return {
          id: data.id || null,
          username: data.username || username,
          name: data.name || username,
          verified: data.verified === "true",
          profileImage: data.profileImage || null,
          type: "user",
          bio: data.bio || null,
        };
      }),
    );

    const validProfiles = profiles.filter(
      (p) => p !== null,
    ) as (typeof profiles)[0][];

    validProfiles.sort((a, b) => {
      if (!a || !b) return 0;

      const aIndex = history.findIndex(
        (h) => h.toLowerCase() === `@${a.username.toLowerCase()}`,
      );
      const bIndex = history.findIndex(
        (h) => h.toLowerCase() === `@${b.username.toLowerCase()}`,
      );

      return (
        (aIndex === -1 ? Infinity : aIndex) -
        (bIndex === -1 ? Infinity : bIndex)
      );
    });

    // Return top 3
    return validProfiles.slice(0, 3);
  }
  async updatePost({
    postId,
    content,
    visibility,
    files,
    deleteImageIds,
    authorId,
  }: any) {
    const filesCount = Array.isArray(files) ? files.length : 0;
    const validated = updatePostSchema.safeParse({
      postId,
      content,
      visibility,
      deleteImageIds,
      filesCount,
    });
    if (!validated.success) {
      const issue = validated.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }

    const post = await this.postRepository.findPostWithImages(postId);
    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    if (post.authorId !== authorId) {
      throw new GraphQLError("You are not authorized to perform this action", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }

    const actorId = post.postedForId ?? post.authorId;
    const actorType = post.postedForId ? EntityType.COMPANY : EntityType.USER;

    const deleteIds = Array.isArray(deleteImageIds) ? deleteImageIds : [];
    const incomingCount = filesCount;

    if (deleteIds.length > 0) {
      const imagesToDelete = await this.postRepository.getPostImagesByIds(
        postId,
        deleteIds,
      );
      if (imagesToDelete.length > 0) {
        const urlsToRemove = imagesToDelete.flatMap((img: Record<string, string | null>) =>
          [
            img.temporaryUrl,
            img.originalUrl,
            img.largeUrl,
            img.mediumUrl,
            img.smallUrl,
            img.thumbnailUrl,
          ].filter((u): u is string => Boolean(u)),
        );
        await Promise.all(
          urlsToRemove.map((u) => uploadService.deleteFile(u)),
        );
      }
      await this.postRepository.deletePostImages(postId, deleteIds);
    }

    let uploadedTempPaths: string[] = [];
    if (incomingCount > 0) {
      const postAfterDeletes =
        await this.postRepository.findPostWithImages(postId);
      const existingImages = postAfterDeletes?.images ?? [];
      const remainingSlots = Math.max(0, 5 - existingImages.length);

      if (remainingSlots > 0) {
        const resolvedFiles = await Promise.all(files);
        const limitedFiles = resolvedFiles.slice(0, remainingSlots);

        if (limitedFiles.length > 0) {
          const maxOrder =
            existingImages.length > 0
              ? Math.max(
                  ...existingImages.map((im: { order: number | null }) =>
                    im.order ?? 0,
                  ),
                )
              : 0;

          try {
            const raw = await uploadService.handleTemporaryUpload(
              limitedFiles,
              "post/media",
            );
            uploadedTempPaths = raw.map((r) => r.path);

            const items: { order: number; path: string; preview: string }[] =
              raw.map((row, i) => ({
                order: maxOrder + i + 1,
                path: row.path,
                preview: row.preview,
              }));

            await this.postRepository.addTemporaryPostImages(postId, items);

            await processPostDocumentQueue.add("process-post-document-queue", {
              postId,
            });
          } catch (err) {
            await this.cleanupUploadedImages(uploadedTempPaths);
            throw err;
          }
        }
      }
    }

    const contentForText =
      content !== undefined && content !== null
        ? String(content)
        : (post.content ?? "");

    const mentionedEntities = contentForText
      ? await extractMentionedEntities(contentForText)
      : new Map();

    const hashTags = extractHashtags(contentForText);
    const postExistingHashtags =
      await this.postRepository.getPostHashtags(postId);

    const existingTags = postExistingHashtags.map((h) => h.name);

    const tagsToAdd = hashTags.filter((t) => !existingTags.includes(t));
    const tagsToRemove = existingTags.filter((t) => !hashTags.includes(t));

    if (tagsToRemove.length > 0) {
      await this.postRepository.removeHashtagsFromPost(postId, tagsToRemove);
    }

    if (tagsToAdd.length > 0) {
      await this.postRepository.addHashtagsToPost(postId, tagsToAdd);
    }

    if (content !== undefined || visibility !== undefined) {
      await this.postRepository.updatePostFields(postId, {
        content,
        visibility,
      });

      const mentionsToCreate = new Map<MentionEntityType, any[]>();
      const existingPostMentions = await getExistingPostMentions(postId);

      const TYPES: MentionEntityType[] = ["USER", "COMPANY"];

      for (const type of TYPES) {
        const newIds = mapToIdSet(mentionedEntities, type);
        const existingIds = mapToIdSet(existingPostMentions, type);

        const idsToAdd = [...newIds].filter((id) => !existingIds.has(id));

        if (idsToAdd.length > 0) {
          const entitiesToAdd =
            mentionedEntities
              .get(type)
              ?.filter((e: { id: string }) => idsToAdd.includes(e.id)) ?? [];

          mentionsToCreate.set(type, entitiesToAdd);
        }

        const idsToRemove = [...existingIds].filter((id) => !newIds.has(id));

        if (idsToRemove.length > 0) {
          await this.postRepository.deleteMentions(postId, type, idsToRemove);
        }
      }
      if (mentionsToCreate.size > 0) {
        await this.postRepository.createMentions(
          actorId,
          actorType,
          null,
          postId,
          mentionsToCreate,
        );
      }
      if (mentionsToCreate.size > 0) {
        await this.notification.mentionPostNotification(
          actorId,
          actorType,
          post.id,
          "POST",
          {
            slug: post.slug,
            postId: post.id,
            snippet:
              removeMentionsFromContent(contentForText)?.substring(0, 150) +
              "...",
          },
        );
      }
    }
    const updated = await this.postRepository.findPostWithImages(postId);
    const postHashtagsForEs = await this.postRepository.postHashtags(postId);
    try {
      const viewedShareCount =
        await this.postRepository.getViewedShareCount(postId);
      await this.postElasticRepository.updatePostInES({
        ...updated!,
        hashtags: postHashtagsForEs,
        viewedShareCount,
      });
    } catch (err) {
      console.error("⚠️ Failed to update post in Elasticsearch", {
        postId,
        error: err,
      });
    }

    return {
      id: updated!.id,
      content: updated!.content,
      slug: updated!.slug,
      author: updated!.author,
      images: updated!.images,
      likesCount: updated!._count.likes,
      commentsCount: updated!._count.comments,
      repostsCount: updated!._count.repost,
      liked: false,
      createdAt: updated!.createdAt,
      updatedAt: updated!.updatedAt,
      originalPost: updated!.originalPost,
      processed: updated!.processed,
    };
  }
  async recordPostView(
    entityId: string,
    entityType: EntityType,
    events: { postId: string; readMs: number }[],
  ) {
    return this.postRepository.recordPostViews(entityId, entityType, events);
  }
  async deletePostsPermanently(id: string, postIds: string[]) {
    const posts = await this.postRepository.findPostsByIds(postIds);
    console.log("posts to delete", posts);
    const validPosts = posts.filter((post) => {
      if (post.authorId !== id) return false;
      return true;
    });
    console.log("validPosts", validPosts);
    const validPostIds = validPosts.map((p) => p.id);
    if (validPostIds.length > 0) {
      try {
        console.log("Deleting posts from DB...", validPostIds);
        await this.postRepository.deletePostsPermanently(validPostIds);
        console.log("DB delete finished");
      } catch (err) {
        console.error("DB delete failed:", err);
      }
    }
    try {
      for (const postId of validPostIds) {
        console.log("looping through postIds", postId);
        await this.postElasticRepository.deletePostPermanentlyFromES(postId);
      }
    } catch (error) {
      console.error("Error deleting post permanently from ES", error);
    }
    return {
      success: true,
      postIds: validPostIds,
    };
  }
  async trashedPosts(userId: string, cursor: string, limit: number) {
    return this.postRepository.trashedPosts(userId, cursor, limit);
  }
  async restorePosts(postIds: Array<string>, userId: string) {
    const posts = await this.postRepository.findPostsByIds(postIds);
    const validPosts = posts.filter((post) => {
      if (post.authorId !== userId) return false;
      if (!post.deletedAt) return false;
      return true;
    });
    const validPostIds = validPosts.map((p) => p.id);
    if (validPostIds.length > 0) {
      await this.postRepository.restorePosts(validPostIds);
    }
    try {
      await Promise.all(
        validPostIds.map((postId) =>
          this.postElasticRepository.setPostDeleteAtInES(postId, null),
        ),
      );
    } catch (error) {
      console.error("Error setting post delete at in ES", error);
    }
    return {
      success: true,
      postIds: validPostIds,
    };
  }
  async deletePost(postId: string, userId: string) {
    try {
      const post = await this.postRepository.findPostById(postId);
      if (!post) {
        throw new GraphQLError("Post not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }
      if (post.authorId !== userId) {
        throw new GraphQLError(
          "You are not authorized to perform this action",
          {
            extensions: { code: "UNAUTHORIZED" },
          },
        );
      }
      await this.postRepository.softDeletePost(postId);
      try {
        await this.postElasticRepository.setPostDeleteAtInES(
          postId,
          new Date(),
        );
      } catch (error) {
        console.error("Error setting post delete at in ES", error);
      }
      return {
        success: true,
        postId: postId,
      };
    } catch (error) {
      throw new GraphQLError("Error occurred while deleting post", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
  async repost(
    username: string,
    authorId: any,
    companyId: any,
    postId: any,
    content: any,
    visibility: any,
    files: any,
  ) {
    const validatedData = RepostSchema.safeParse({
      content,
      visibility,
      postId,
    });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }
    const actorId = companyId ?? authorId;
    const actorType = companyId ? EntityType.COMPANY : EntityType.USER;

    const author =
      actorType === EntityType.COMPANY
        ? await this.companyRepository.findCompanyById(actorId)
        : await this.userRepository.findUserById(actorId);

    const location = author?.location ? JSON.parse(author.location) : null;
    const locationString = location
      ? `${location.city}, ${location.country}`
      : null;

    const post = await this.postRepository.findPostById(postId);
    if (!post) {
      throw new GraphQLError("Original post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    let processedImages: any[] = [];
    let temporaryImages: any[] = [];

    // check profanity
    try {
      content = checkText(content).processedText;
    } catch (error) {
      console.error("Error checking profanity", error);
    }

    if (files && files.length > 0) {
      const resolvedFiles = await Promise.all(files);

      const limitedFiles = resolvedFiles.slice(0, 5);

      temporaryImages =
        await uploadService.handleTemporaryUpload(limitedFiles, "post/media");
    }
    console.log("temporaryImages", temporaryImages);
    const mentionedEntities = content
      ? await extractMentionedEntities(content)
      : new Map();
    const hashTags = extractHashtags(content);

    const slug = generateShortSlug(content);
    const result = await this.postRepository.repost(
      content,
      visibility,
      temporaryImages,
      postId,
      authorId,
      companyId,
      slug,
      locationString,
    );

    if (mentionedEntities.size > 0) {
      await this.postRepository.createMentions(
        actorId,
        actorType,
        null,
        post.id,
        mentionedEntities,
      );
    }
    if (hashTags.length > 0) {
      // create hashtags
      await this.postRepository.createHashtagsForPost(post.id, hashTags);
      // get all hashtag ids
      const hashTagsWithIds =
        await this.postRepository.getHashtagsWithIds(hashTags);
      const hashTagIds = hashTagsWithIds.map((h) => ({ id: h.id }));
      // push to trending topics
      await trendingTopic.updateTopicTrend(hashTagsWithIds, "post");
      // link hashtag to post
      await this.postRepository.linkHashtagsToPost(post.id, hashTagIds);
    }
    // find post linked hashtags
    const postHashtags = await this.postRepository.postHashtags(post.id);

    // apply author score
    try {
      const viewedShareCount = await this.postRepository.getViewedShareCount(
        result.id,
      );
      await this.postElasticRepository.indexPostToES({
        ...result,
        hashtags: postHashtags,
        viewedShareCount,
      });
    } catch (err) {
      console.error("⚠️ Failed to index post to Elasticsearch", {
        postId: post.id,
        error: err,
      });
    }
    await this.interestScore.postReposted({
      actorId: actorId,
      actorType: actorType,
      targetId: post.postedForId ?? post.authorId,
      targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
      extras: { postId: post.id, parentPostId: result.originalPostId },
    });

    const skipRepostFanoutUntilProcessed =
      temporaryImages && temporaryImages.length > 0;
    if (!skipRepostFanoutUntilProcessed) {
      if (mentionedEntities.size > 0) {
        await this.notification.mentionPostNotification(
          actorId,
          actorType,
          post.id,
          "POST",
          {
            slug: post.slug,
            postId: post.id,
            snippet: post?.content
              ? removeMentionsFromContent(post.content)?.substring(0, 150) +
                "..."
              : "",
          },
        );
      }
      await this.notification.createPostNotification(
        actorId,
        actorType,
        post.id,
        "POST",
        {
          displayName: username,
          slug: post.slug,
          snippet: post?.content
            ? removeMentionsFromContent(post.content)?.substring(0, 150) +
              "..."
            : "",
        },
      );

      await this.notification.postRepostNotification(
        actorId,
        actorType,
        result.id,
        "POST",
        {
          displayName: username,
          slug: slug,
          originalPostId: postId,
          snippet: result?.content
            ? removeMentionsFromContent(result.content)?.substring(0, 150) +
              "..."
            : "",
        },
      );
    }

    try {
      await this.activityLogService.createActivityLog({
        actorId,
        actorType:
          actorType === EntityType.COMPANY ? ActorType.COMPANY : ActorType.USER,
        entityId: result.id,
        entityType: ActivityEntityType.POST,
        targetId: result.id,
        targetType: ActivityEntityType.POST,
        action: ActivityActionType.POST_REPOSTED,
        metadata: {
          slug: slug,
          postAuthor: post.author?.username ?? "anonymous",
          snippet: result?.content
            ? removeMentionsFromContent(result.content)?.substring(0, 200) +
              "..."
            : "",
        },
      });
    } catch (error) {
      console.error("Failed to create activity log", error);
    }
    if (temporaryImages && temporaryImages.length > 0) {
      await processPostDocumentQueue.add("process-post-document-queue", {
        postId: result.id,
      });
    }
    return {
      ...result,
      likesCount: 0,
      commentsCount: 0,
      repostsCount: 0,
      liked: false,
    };
  }
  async profilePostReplies(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: string | null,
    limit: number,
  ) {
    return this.postRepository.profilePostReplies(
      entityId,
      entityType,
      viewerId,
      viewerType,
      cursor,
      limit,
    );
  }
  async trendingPosts(
    userId: string | null,
    companyId: string | null,
    limit: number,
  ) {
    return this.postRepository.trendingPosts(userId, companyId, limit);
  }
  async profilePostMedia(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: any,
    limit: any,
  ) {
    return this.postRepository.profilePostMedia(
      entityId,
      entityType,
      viewerId,
      viewerType,
      cursor,
      limit,
    );
  }
  async getPostOwner(postId: string) {
    return this.postRepository.getPostOwner(postId);
  }
  async profilePosts(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: any,
    limit: any,
  ) {
    const profilePosts = await this.postRepository.profilePosts(
      entityId,
      entityType,
      viewerId,
      viewerType,
      cursor,
      limit,
    );

    const isOwnProfile = viewerId === entityId && viewerType === entityType;
    const blockedEntities =
      viewerType !== EntityType.GUEST
        ? await this.userRepository.findBlocksInvolingEntity(
            viewerId,
            viewerType,
          )
        : [];

    const ownerBlockedViewer = blockedEntities.some(
      (b) => b.blockerId === entityId && b.targetId === viewerId,
    );
    if (ownerBlockedViewer) {
      throw new GraphQLError("This profile is unavailable.", {
        extensions: { code: "FORBIDDEN" },
      });
    }

    const blockedByViewerSet = new Set<string>();
    const blockedByTargetSet = new Set<string>();
    for (const b of blockedEntities) {
      if (b.blockerId === viewerId) {
        blockedByViewerSet.add(b.targetId as string);
      }
      if (b.targetId === viewerId) {
        blockedByTargetSet.add(b.blockerId as string);
      }
    }

    const posts = profilePosts.posts.map((post: any) => {
      const original = post.originalPost;
      if (!original) {
        return {
          ...post,
          originalPostUnavailable: false,
          originalPostUnavailableMessage: null,
        };
      }

      const originalAuthorId = original.author?.id ?? original.authorId ?? null;
      const originalPostedForId = original.postedForId ?? null;
      const hideOriginalPost = isOwnProfile
        ? (!!originalAuthorId && blockedByTargetSet.has(originalAuthorId)) ||
          (!!originalPostedForId && blockedByTargetSet.has(originalPostedForId))
        : (!!originalAuthorId &&
            (blockedByViewerSet.has(originalAuthorId) ||
              blockedByTargetSet.has(originalAuthorId))) ||
          (!!originalPostedForId &&
            (blockedByViewerSet.has(originalPostedForId) ||
              blockedByTargetSet.has(originalPostedForId)));

      if (!hideOriginalPost) {
        return {
          ...post,
          originalPostUnavailable: false,
          originalPostUnavailableMessage: null,
        };
      }

      return {
        ...post,
        originalPost: null,
        originalPostUnavailable: true,
        originalPostUnavailableMessage: "Original content is unavailable.",
      };
    });

    return {
      ...profilePosts,
      posts,
    };
  }
  async createPost({
    content,
    visibility,
    files,
    authorId,
    companyId,
    username,
  }: any) {
    const validatedData = createPostSchema.safeParse({ content, visibility });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }

    let limitedFiles: any[] = [];
    let temporaryMedia: { order: number; path: string }[] = [];

    try {
      content = checkText(content).processedText;
    } catch (error) {
      console.error("Error checking profanity", error);
    }

    if (files && files.length > 0) {
      const resolvedFiles = await Promise.all(files);

      limitedFiles = resolvedFiles.slice(0, 5);

      temporaryMedia = await uploadService.handleTemporaryUpload(
        limitedFiles,
        "post/media",
      );
    }
    const actorId = companyId ?? authorId;
    const actorType = companyId ? EntityType.COMPANY : EntityType.USER;

    const author =
      actorType === EntityType.COMPANY
        ? await this.companyRepository.findCompanyById(actorId)
        : await this.userRepository.findUserById(actorId);

    const location = author?.location ? JSON.parse(author.location) : null;
    const locationString = location
      ? `${location.city}, ${location.country}`
      : null;

    const mentionedEntities = content
      ? await extractMentionedEntities(content)
      : new Map();
    const hashTags = extractHashtags(content);
    const slug = generateShortSlug(content);
    let post;

    try {
      post = await prisma.$transaction(async (tx) => {
        const createdPost = await this.postRepository.createPost({
          content,
          visibility,
          temporaryMedia,
          authorId: authorId,
          slug,
          companyId,
          location: locationString,
        });

        await this.postRepository.createMentions(
          actorId,
          actorType,
          null,
          createdPost.id,
          mentionedEntities,
        );

        if (hashTags.length > 0) {
          await this.postRepository.createHashtagsForPost(
            createdPost.id,
            hashTags,
          );
          const hashTagsWithIds =
            await this.postRepository.getHashtagsWithIds(hashTags);
          const hashTagIds = hashTagsWithIds.map((h) => ({ id: h.id }));
          await trendingTopic.updateTopicTrend(hashTagsWithIds, "post");
          await this.postRepository.linkHashtagsToPost(
            createdPost.id,
            hashTagIds,
          );
        }
        /** Follower + mention push: only after media is processed (see ProcessPostDocumentJob). */
        const skipFanoutUntilProcessed = temporaryMedia.length > 0;
        if (!skipFanoutUntilProcessed && visibility !== PostTypeEnum.PRIVATE) {
          await this.notification.createPostNotification(
            actorId,
            actorType,
            createdPost.id,
            "POST",
            {
              displayName: username,
              postId: createdPost.id,
              slug: createdPost.slug,
              userId: authorId,
              companyId: companyId,
              snippet: createdPost?.content
                ? removeMentionsFromContent(createdPost.content)?.substring(
                    0,
                    150,
                  ) + "..."
                : "",
            },
          );
        }

        if (!skipFanoutUntilProcessed && mentionedEntities.size > 0) {
          await this.notification.mentionPostNotification(
            actorId,
            actorType,
            createdPost.id,
            "POST",
            {
              displayName: username,
              slug: createdPost.slug,
              postId: createdPost.id,
              snippet: createdPost.content?.substring(0, 100),
            },
          );
        }

        try {
          await this.activityLogService.createActivityLog({
            actorId,
            actorType:
              actorType === EntityType.COMPANY
                ? ActorType.COMPANY
                : ActorType.USER,
            entityId: createdPost.id,
            entityType: ActivityEntityType.POST,
            targetId: createdPost.id,
            targetType: ActivityEntityType.POST,
            action: ActivityActionType.POST_CREATED,
            metadata: {
              slug: createdPost.slug,
              snippet: createdPost?.content
                ? removeMentionsFromContent(createdPost.content)?.substring(
                    0,
                    200,
                  ) + "..."
                : "",
            },
          });
        } catch (error) {
          console.error("Failed to create activity log", error);
        }
        if (temporaryMedia.length > 0) {
          await processPostDocumentQueue.add("process-post-document-queue", {
            postId: createdPost.id,
          });
        }
        return createdPost;
      });
    } catch (error) {
      console.error(
        "❌ Post creation transaction failed, cleaning up uploaded images",
        error,
      );
      try {
        await this.cleanupUploadedImages(temporaryMedia.map((m) => m.path));
      } catch (cleanupError) {
        console.error(
          "⚠️ Failed to cleanup uploaded images after transaction failure",
          cleanupError,
        );
      }
      throw error;
    }

    const postHashtags = await this.postRepository.postHashtags(post.id);
    try {
      const viewedShareCount = await this.postRepository.getViewedShareCount(
        post.id,
      );
      const result = await this.postElasticRepository.indexPostToES({
        ...post,
        hashtags: postHashtags,
        processed: post.processed,
        viewedShareCount,
      });
      console.log("result", result);
    } catch (err) {
      console.error("⚠️ Failed to index post to Elasticsearch", {
        postId: post.id,
        error: err,
      });
    }
    return {
      mentionedEntities,
      post: {
        ...post,
        likesCount: 0,
        commentsCount: 0,
        repostsCount: 0,
        liked: false,
        shareCount: 0,
      },
    };
  }
  async getPersonalizedFeed(
    entityId: string,
    entityType: EntityType,
    cursor?: string,
    limit: number = 20,
  ) {
    const startTime = Date.now();

    const cacheKey = `feed_data:${entityType}:${entityId}`;
    let cachedData = await redisClient.get(cacheKey);

    let interests,
      followingUserIds,
      followingCompanyIds,
      blockedEntities,
      blockedEntityIds: string[] = [];

    if (cachedData) {
      const parsed = JSON.parse(cachedData);
      interests = parsed.interests;
      followingUserIds = parsed.followingUserIds;
      followingCompanyIds = parsed.followingCompanyIds;
      blockedEntityIds = parsed.blockedEntityIds || [];
    } else {
      // Fetch from database
      const interestsPromise = this.interestScore.getInterestScores(
        entityId,
        entityType,
      );
      const followingUsersPromise =
        this.postRepository.getFollowingUserIds(entityId);
      const followingCompaniesPromise =
        this.postRepository.getFollowingCompanyIds(entityId);
      const blockedEntitiesPromise =
        entityType !== EntityType.GUEST
          ? this.userRepository.findBlocksInvolingEntity(entityId, entityType)
          : Promise.resolve([]);

      [interests, followingUserIds, followingCompanyIds, blockedEntities] =
        await Promise.all([
          interestsPromise,
          followingUsersPromise,
          followingCompaniesPromise,
          blockedEntitiesPromise,
        ]);

      for (const b of blockedEntities) {
        const otherId = b.blockerId === entityId ? b.targetId : b.blockerId;
        blockedEntityIds.push(otherId as string);
      }

      // Cache the results
      await redisClient.setex(
        cacheKey,
        180,
        JSON.stringify({
          interests,
          followingUserIds,
          followingCompanyIds,
          blockedEntityIds,
        }),
      );
      console.log("Feed data cached for 3 minutes");
    }

    const personalizedFeed =
      await this.postElasticRepository.getPersonalizedFeed(
        limit,
        interests,
        followingUserIds,
        followingCompanyIds,
        (blockedEntityIds as string[]) || [],
        entityId,
        entityType,
        cursor ?? null,
      );
    console.log(
      "total posts in personalized feed",
      personalizedFeed.postIds.length,
    );

    const dbQueryStart = Date.now();
    const posts = await this.postRepository.getPersonalizedFeed(
      personalizedFeed.postIds,
      entityId,
      entityType,
      blockedEntityIds,
    );
    const targetIds: string[] = [];

    for (const p of posts) {
      if (p.postedForId) {
        targetIds.push(p.postedForId);
      }
      if (p.authorId) {
        targetIds.push(p.authorId);
      }
    }

    const blocks =
      entityType !== EntityType.GUEST
        ? await this.userRepository.findBlocks(targetIds, entityId, entityType)
        : [];

    const blockedByViewer = new Set<string>();
    const blockedMe = new Set<string>();

    for (const b of blocks) {
      if (b.blockerId === entityId) {
        blockedByViewer.add(b.targetId);
      }
      if (b.targetId === entityId) {
        blockedMe.add(b.blockerId);
      }
    }

    const dbQueryTime = Date.now() - dbQueryStart;
    const totalTime = Date.now() - startTime;

    console.log(
      `Feed performance - ES: ${totalTime - dbQueryTime}ms, DB: ${dbQueryTime}ms, Total: ${totalTime}ms`,
    );

    const blockedByViewerSet = new Set(blockedByViewer);
    const blockedMeSet = new Set(blockedMe);
    const shareCounts = await this.postRepository.getViewedShareCounts(
      posts.map((p) => p.id),
    );
    const formattedPosts = posts.map((post) => {
      const authorBlocked =
        blockedByViewerSet.has(post.authorId ?? "") ||
        blockedMeSet.has(post.authorId ?? "");
      const postedForBlocked =
        blockedByViewerSet.has(post.postedForId ?? "") ||
        blockedMeSet.has(post.postedForId ?? "");
      return {
        ...post,
        likesCount: post._count.likes,
        commentsCount: post._count.comments,
        repostsCount: post._count.repost,
        liked: post.likes.length > 0,
        originalPost: post.originalPost,
        shareCount: shareCounts.get(post.id) ?? 0,
        viewerCanEdit:
          post.authorId === entityId ||
          (entityType === EntityType.COMPANY &&
            post.postedFor?.id === entityId),
        isFollowing: post.author.followers.length > 0,
        canFollow: !authorBlocked && !postedForBlocked,
      };
    });

    return {
      posts: formattedPosts,
      nextCursor: personalizedFeed.nextCursor,
      hasMore: personalizedFeed.hasMore,
    };
  }
  async searchPosts(
    entityId: string,
    entityType: EntityType,
    query: string,
    cursor: any,
    limit: number,
  ) {
    const decodedCursor = cursor
      ? JSON.parse(Buffer.from(cursor, "base64").toString())
      : null;

    const searchCursor = decodedCursor
      ? {
          createdAt: decodedCursor.createdAt,
          id: decodedCursor.id,
        }
      : undefined;

    const entityFollowingIds = await this.getEntityFollowings(
      entityId as string,
      entityType,
    );
    const viewerId =
      entityType === EntityType.USER || entityType === EntityType.COMPANY
        ? (entityId as string)
        : null;
    const postResponses = await this.postElasticRepository.searchPosts(
      query,
      limit + 1,
      searchCursor,
      entityFollowingIds,
      viewerId,
    );
    const hits = postResponses.hits?.hits ?? [];
    const hasMore = hits.length > limit;
    const slicedHits = hasMore ? hits.slice(0, limit) : hits;
    const posts = slicedHits.map((hit: any) => hit._source);

    const postIds = posts.map((post) => post.id);
    const dbPostMediaAndLikeStatus =
      await this.postRepository.getPostMediaAndLikeStatus(
        postIds,
        entityId,
        entityType,
      );

    const dbPostMap = new Map(dbPostMediaAndLikeStatus.map((p) => [p.id, p]));

    let nextCursor: string | null = null;

    if (hasMore) {
      const lastHit = slicedHits[slicedHits.length - 1];
      if (lastHit.sort) {
        const [createdAt, id] = lastHit.sort;

        nextCursor = Buffer.from(JSON.stringify({ createdAt, id })).toString(
          "base64",
        );
      }
    }

    const formattedPosts = posts.map((post) => {
      const row = dbPostMap.get(post.id);
      const postLocation = row?.location ?? null;
      return {
        ...post,
        createdAt: row?.createdAt ?? null,
        images: row?.images ?? [],
        location: postLocation ?? row?.author?.location ?? null,
        liked: (row?.likes?.length ?? 0) > 0,
        likesCount: post.counts?.likes ?? 0,
        commentsCount: post.counts?.comments ?? 0,
        repostsCount: post.counts?.reposts ?? 0,
        shareCount: post.counts?.shares ?? 0,
        originalPost: row?.originalPost ?? null,
        postedFor: row?.postedFor ?? null,
      };
    });
    return {
      posts: formattedPosts,
      nextCursor,
      hasMore,
    };
  }
  async personalizedFeed(
    userId: string | null,
    guestId: string | null,
    cursor?: string,
    limit: number = 10,
  ) {
    const createdBefore = cursor
      ? (await this.postRepository.getPostByIdLite(cursor))?.createdAt || null
      : null;

    let candidates = await this.postRepository.getCandidatePosts({
      userId,
      guestId,
      createdBefore,
      take: limit,
    });

    if (candidates.length < limit) {
      const needed = limit - candidates.length;
      const fallback = await this.postRepository.getFallbackPosts({
        take: needed * 2,
      });
      const existingIds = new Set(candidates.map((p: any) => p.id));
      const topUp = fallback
        .filter((p: any) => !existingIds.has(p.id))
        .slice(0, needed);
      candidates = candidates.concat(topUp);
    }

    // Rank: for auth users, prioritize followed authors, then engagement, then recency
    // for guests: engagement then recency
    let followingIds: string[] = [];
    if (userId) {
      followingIds = await this.postRepository.getFollowingIds(userId);
    }

    const now = Date.now();
    const scored = candidates.map((p: any) => {
      const engagementScore =
        p._count.likes + p._count.comments + p._count.repost;
      const hours = (now - new Date(p.createdAt).getTime()) / 36e5;
      const recencyPenalty = hours; // simple decay
      const base = engagementScore - recencyPenalty;
      const priorityBoost =
        userId && followingIds.includes(p.author.id) ? 1000 : 0;
      const score = base + priorityBoost;
      return { post: p, score, priority: priorityBoost > 0 ? 0 : 1 };
    });

    scored.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (b.score !== a.score) return b.score - a.score;
      return (
        new Date(b.post.createdAt).getTime() -
        new Date(a.post.createdAt).getTime()
      );
    });

    const page = scored.slice(0, limit).map((s) => s.post);
    const hasMore = scored.length > limit;
    const nextCursor = hasMore ? page[page.length - 1].id : null;

    const formatted = page.map((post: any) => ({
      ...post,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      liked: false,
      viewerCanEdit: userId ? post.author.id === userId : false,
    }));

    return {
      posts: formatted,
      nextCursor,
      hasMore,
    };
  }
  async post(entityId: string, entityType: EntityType, slug: string) {
      
    const validatedData = getSinglePost.safeParse({ slug });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }

    const blockedEntities =
      entityType !== EntityType.GUEST
        ? await this.userRepository.findBlocksInvolingEntity(
            entityId,
            entityType,
          )
        : [];

    const blockedEntityIds: string[] = [];

    for (const b of blockedEntities) {
      const otherId = b.blockerId === entityId ? b.targetId : b.blockerId;
      blockedEntityIds.push(otherId as string);
    }

    const post = await this.postRepository.post(entityId, entityType, slug);
    if (!post) {
      throw new GraphQLError(`Post with slug ${slug} not found`, {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }

    if (post.author.status !== EntityStatus.ACTIVE) {
      throw new GraphQLError(
        `This post may have been deleted by the author or is no longer accessible.`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }

    const blocks =
      entityType !== EntityType.GUEST
        ? await this.userRepository.findBlocks(
            [post.authorId ?? "", post.postedForId ?? ""] as string[],
            entityId,
            entityType,
          )
        : [];
    const blockedByViewerSet = new Set(
      blocks.filter((b) => b.blockerId === entityId).map((b) => b.targetId),
    );

    const blockedByTargetSet = new Set(
      blocks.filter((b) => b.targetId === entityId).map((b) => b.blockerId),
    );

    const canFollow =
      !(
        blockedByViewerSet.has(post.authorId ?? "") ||
        blockedByViewerSet.has(post.postedForId ?? "")
      ) &&
      !(
        blockedByTargetSet.has(post.authorId ?? "") ||
        blockedByTargetSet.has(post.postedForId ?? "")
      );

    if (!canFollow) {
      throw new GraphQLError(
        `This post may have been deleted by the author or is no longer accessible`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        },
      );
    }

    const originalAuthorId = post.originalPost?.author?.id ?? null;
    const originalPostedForId = post.originalPost?.postedFor?.id ?? null;
    const originalOwnerIsActive = (() => {
      const original = post.originalPost as any;
      if (!original) return true;

      if (original.postedFor) {
        return original.postedFor.status === CompanyStatus.APPROVED;
      }

      return original.author?.status === EntityStatus.ACTIVE;
    })();

    const hideOriginalPost =
      !originalOwnerIsActive ||
      (!!originalAuthorId && blockedEntityIds.includes(originalAuthorId)) ||
      (!!originalPostedForId && blockedEntityIds.includes(originalPostedForId));

    const shareCount = await this.postRepository.getViewedShareCount(post.id);

    return {
      id: post.id,
      content: post.content,
      slug: post.slug,
      author: post.author,
      images: post.images,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      shareCount,
      liked: entityId ? post.likes.length > 0 : false,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      originalPost: hideOriginalPost ? null : post.originalPost,
      originalPostUnavailable: hideOriginalPost,
      originalPostUnavailableMessage: hideOriginalPost
        ? "Original content is unavailable."
        : null,
      postedFor: post.postedFor,
      canFollow: canFollow,
      isFollowing:
        post.author.followers.length > 0 ||
        (post.postedFor ? post.postedFor.followers.length > 0 : false),
    };
  }
  async toggleLikePost(
    username: string,
    postId: string,
    actorId: string,
    actorType: EntityType,
  ) {
    const post = await this.postRepository.findPostById(postId);
    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const like = await this.postRepository.findLike(postId, actorId, actorType);

    if (like && like.status === LikeStatus.LIKED) {
      await this.postRepository.updateLikeStatus(like.id, LikeStatus.UNLIKED);
      const likeCount = await this.postRepository.likeCount(postId);

      // Update Elasticsearch immediately
      try {
        await this.postElasticRepository.updateEngagementScoreInES(
          postId,
          "UNLIKE",
        );
      } catch (error) {
        console.error("⚠️ Failed to update Elasticsearch for unlike:", error);
      }

      await this.interestScore.postUnliked({
        actorId,
        actorType,
        targetId: post.postedForId ? post.postedForId : post.authorId,
        targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
        extras: { postId: postId },
      });

      await pubsub.publish(POST_LIKE_TOGGLED, {
        postLiked: { liked: false, likeCount, postId, likedBy: actorId },
      });
      return {
        success: true,
        message: "Post unliked successfully",
        liked: false,
        likeCount,
      };
    } else if (like && like.status === LikeStatus.UNLIKED) {
      await this.postRepository.updateLikeStatus(like.id, LikeStatus.LIKED);
      const likeCount = await this.postRepository.likeCount(postId);

      // Update Elasticsearch immediately
      try {
        await this.postElasticRepository.updateEngagementScoreInES(
          postId,
          "LIKE",
        );
      } catch (error) {
        console.error("⚠️ Failed to update Elasticsearch for like:", error);
      }

      await this.interestScore.postLiked({
        actorId,
        actorType,
        targetId: post.postedForId ? post.postedForId : post.authorId,
        targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
        extras: { postId: postId },
      });
      await pubsub.publish(POST_LIKE_TOGGLED, {
        postLiked: { liked: true, likeCount, postId, likedBy: actorId },
      });
      try {
        await this.activityLogService.createActivityLog({
          actorId,
          actorType:
            actorType === EntityType.COMPANY
              ? ActorType.COMPANY
              : ActorType.USER,
          entityId: postId,
          entityType: ActivityEntityType.POST,
          targetId: postId,
          targetType: ActivityEntityType.POST,
          action: ActivityActionType.POST_LIKED,
          metadata: {
            slug: post.slug,
            postAuthor: post.author?.username ?? "anonymous",
            snippet: post?.content
              ? post.content?.substring(0, 200) + "..."
              : "",
          },
        });
      } catch (error) {
        console.error("Failed to create activity log", error);
      }
      return {
        success: true,
        message: "Post liked successfully",
        liked: true,
        likeCount,
      };
    } else {
      await this.postRepository.createLike(postId, actorId, actorType);
      const likeCount = await this.postRepository.likeCount(postId);

      // Update Elasticsearch immediately
      try {
        await this.postElasticRepository.updateEngagementScoreInES(
          postId,
          "LIKE",
        );
      } catch (error) {
        console.error("⚠️ Failed to update Elasticsearch for like:", error);
      }

      // apply author score
      await this.interestScore.postLiked({
        actorId,
        actorType,
        targetId: post.postedForId ? post.postedForId : post.authorId,
        targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
        extras: { postId: postId },
      });
      // Publish simplified event
      await pubsub.publish(POST_LIKE_TOGGLED, {
        postLiked: { liked: true, likeCount, postId },
      });

      // send post like notification to the post owner
      await this.notification.likePostNotification(
        actorId,
        actorType,
        postId,
        "POST",
        {
          displayName: username,
          slug: post.slug,
          postId: postId,
          snippet: post?.content ? post.content?.substring(0, 150) + "..." : "",
        },
      );
      try {
        await this.activityLogService.createActivityLog({
          actorId,
          actorType:
            actorType === EntityType.COMPANY
              ? ActorType.COMPANY
              : ActorType.USER,
          entityId: postId,
          entityType: ActivityEntityType.POST,
          targetId: postId,
          targetType: ActivityEntityType.POST,
          action: ActivityActionType.POST_LIKED,
          metadata: {
            slug: post.slug,
            postAuthor: post.author?.username ?? "anonymous",
            snippet: post?.content
              ? post.content?.substring(0, 200) + "..."
              : "",
          },
        });
      } catch (error) {
        console.error("Failed to create activity log", error);
      }
      return {
        success: true,
        message: "Post liked successfully",
        liked: true,
        likeCount: likeCount,
      };
    }
  }
  async addComment({
    username,
    postId,
    content,
    files,
    parentId,
    actorId,
    actorType,
  }: any) {
    // Check if post exists
    const post = await this.postRepository.findPostById(postId);

    if (!post) {
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    let parentComment = null;
    if (parentId) {
      parentComment = await this.postRepository.findCommentById(parentId);
      if (!parentComment) throw new Error("Parent comment not found");
      if (parentComment.postId !== postId)
        throw new Error("Parent comment does not belong to the same post");
    }

    // Ignore frontend-prefilled reply mention (e.g. "@username ...") for mention notifications.
    let contentForMentionParsing = content;
    if (parentComment && content) {
      const parentMentionToken =
        parentComment.authorUser?.username ??
        parentComment.authorCompany?.displayName ??
        null;
      if (parentMentionToken) {
        const startsWithParentMention = new RegExp(
          `^\\s*@${escapeRegex(parentMentionToken)}(?=\\s|$|[,:])`,
          "i",
        );
        contentForMentionParsing = content
          .replace(startsWithParentMention, "")
          .trimStart();
      }
    }

    const mentionedEntities = contentForMentionParsing
      ? await extractMentionedEntities(contentForMentionParsing)
      : new Map();

    let processedImages: any[] = [];
    if (files && files.length > 0) {
      const resolvedFiles = await Promise.all(files);

      const limitedFiles = resolvedFiles.slice(0, 4);

      processedImages =
        await uploadService.handleCommentImagesUpload(limitedFiles);
    }

    const comment = await this.postRepository.createComment({
      postId,
      content,
      parentId,
      actorId,
      actorType,
      processedImages,
    });

    if (mentionedEntities.size > 0) {
      await this.postRepository.createMentions(
        actorId,
        actorType,
        comment.id,
        null,
        mentionedEntities,
      );
      this.notification.mentionCommentNotification(
        actorId,
        actorType,
        comment.id,
        "COMMENT",
        {
          displayName: username,
          postId: postId,
          slug: post.slug,
          commentId: comment.id,
          parentCommentId: parentComment?.id ?? null,
          snippet:
            removeMentionsFromContent(
              parentComment?.content ?? comment.content,
            )?.substring(0, 150) + "...",
        },
      );
    }

    if (comment.parentId) {
      await pubsub.publish(POST_COMMENT_REPLIED, {
        postCommentReplied: {
          comment: { ...comment, repliesCount: 0, replies: [] },
          commentId: comment.parentId,
        },
      });

      const targetId =
        parentComment!.authorUserId ?? parentComment!.authorCompanyId;
      const targetType = parentComment!.authorUserId
        ? EntityType.USER
        : EntityType.COMPANY;
      if (targetId) {
        await this.interestScore.commentedOnComment({
          actorId,
          actorType,
          targetId,
          targetType,
          extras: { commentId: parentComment!.id, postId: postId },
        });
        const recipientId =
          parentComment?.authorUserId ?? parentComment?.authorCompanyId ?? "";
        if (recipientId) {
          await this.notification.commentReplyNotification(
            actorId,
            actorType,
            parentComment!.id,
            "COMMENT",
            {
              displayName: username,
              postId: postId,
              slug: post.slug,
              parentCommentId: parentComment!.id,
              commentId: comment.id,
              snippet: parentComment!.content?.substring(0, 150) + "...",
            },
          );
        }
      }
      try {
        await this.activityLogService.createActivityLog({
          actorId,
          actorType,
          entityId: comment.id,
          entityType: ActivityEntityType.COMMENT,
          targetId: post.id,
          targetType: ActivityEntityType.POST,
          action: ActivityActionType.COMMENT_REPLIED,
          metadata: {
            slug: post.slug,
            commentAuthor:
              parentComment?.authorUser?.username ??
              parentComment?.authorCompany?.displayName ??
              "anonymous",
            snippet: comment.content?.substring(0, 200) + "...",
          },
        });
      } catch (error) {
        console.error("Failed to create activity log", error);
      }
    } else {
      const targetId = post.postedForId ?? post.authorId;
      const targetType = post.postedForId
        ? EntityType.COMPANY
        : EntityType.USER;

      await pubsub.publish(POST_COMMENTED, {
        postCommented: {
          comment: { ...comment, repliesCount: 0, replies: [] },
          postId: postId,
        },
      });

      if (targetId) {
        await this.interestScore.commentedOnPost({
          actorId,
          actorType,
          targetId,
          targetType,
          extras: { postId: postId },
        });
      }
      // send notification to the post owner only for top-level comments
      await this.notification.commentPostNotification(
        actorId,
        actorType,
        postId,
        "POST",
        {
          displayName: username,
          postId: postId,
          commentId: comment.id,
          slug: post.slug,
          snippet: post.content?.substring(0, 150) + "...",
        },
      );
      try {
        await this.activityLogService.createActivityLog({
          actorId,
          actorType,
          entityId: comment.id,
          entityType: ActivityEntityType.COMMENT,
          targetId: post.id,
          targetType: ActivityEntityType.POST,
          action: ActivityActionType.COMMENT_ADDED,
          metadata: {
            slug: post.slug,
            postAuthor: post.author?.username ?? "anonymous",
            snippet: comment.content?.substring(0, 200) + "...",
          },
        });
      } catch (error) {
        console.error("Failed to create activity log", error);
      }
    }
    return comment;
  }
  async getPostComments(
    entityId: string,
    entityType: EntityType,
    postId: string,
    cursor?: string,
    limit: number = 5,
  ) {
    const post = await this.postRepository.findPostById(postId);
    if (!post)
      throw new GraphQLError("Post not found", {
        extensions: { code: "NOT_FOUND" },
      });

    // Fetch one extra record for pagination check
    const comments = await this.postRepository.getPostComments(
      postId,
      cursor,
      limit + 1,
    );

    const formatted = await Promise.all(
      comments.slice(0, limit).map(async (comment) => {
        const authorDeleted =
          comment.authorUser?.status === AccountStatus.DEACTIVATED ||
          comment.authorUser?.status === AccountStatus.DELETED ||
          comment.authorCompany?.status === CompanyStatus.DEACTIVATED ||
          comment.authorCompany?.status === CompanyStatus.DELETED;
        const repliesCount = await this.postRepository.countCommentReplies(
          comment.id,
        );
        const liked =
          entityType === EntityType.USER
            ? comment.commentLikes.some((like) => like.userId === entityId)
            : comment.commentLikes.some((like) => like.companyId === entityId);
        return {
          ...comment,
          content: authorDeleted ? null : comment.content,
          authorUser: authorDeleted ? null : comment.authorUser,
          authorCompany: authorDeleted ? null : comment.authorCompany,
          repliesCount,
          replies: [],
          likesCount: comment.commentLikes.length,
          liked: liked,
          authorDeleted: authorDeleted,
        };
      }),
    );
    const hasMore = comments.length > limit;
    const nextCursor = hasMore ? (comments[limit]?.id ?? null) : null;

    return {
      parentComment: null,
      comments: formatted,
      nextCursor,
      hasMore,
    };
  }

  async getCommentReplies(
    entityId: string,
    entityType: EntityType,
    commentId: any,
    cursor: any,
    limit: any,
  ) {
    const parentComment =
      await this.postRepository.findCommentByIdWithEngagement(commentId);
    if (!parentComment)
      throw new GraphQLError("Comment not found", {
        extensions: { code: "NOT_FOUND" },
      });
    const parentCommentAuthorDeleted =
      parentComment.authorUser?.status === AccountStatus.DEACTIVATED ||
      parentComment.authorUser?.status === AccountStatus.DELETED ||
      parentComment.authorCompany?.status === CompanyStatus.DEACTIVATED ||
      parentComment.authorCompany?.status === CompanyStatus.DELETED;
    const replies = await this.postRepository.getCommentReplies(
      commentId,
      cursor,
      limit + 1,
    );

    const parentRepliesCount =
      await this.postRepository.countCommentReplies(commentId);
    const parentLiked =
      entityType === EntityType.USER
        ? parentComment.commentLikes.some(
            (like: any) => like.userId === entityId,
          )
        : parentComment.commentLikes.some(
            (like: any) => like.companyId === entityId,
          );
    const formattedParent = {
      ...parentComment,
      content: parentCommentAuthorDeleted ? null : parentComment.content,
      authorUser: parentCommentAuthorDeleted ? null : parentComment.authorUser,
      authorCompany: parentCommentAuthorDeleted
        ? null
        : parentComment.authorCompany,
      repliesCount: parentRepliesCount,
      likesCount: parentComment.commentLikes.length,
      liked: parentLiked,
      authorDeleted: parentCommentAuthorDeleted,
      replies: [],
    };

    const formatted = await Promise.all(
      replies.slice(0, limit).map(async (reply) => {
        const repliesCount = await this.postRepository.countCommentReplies(
          reply.id,
        );
        const authorDeleted =
          reply.authorUser?.status === AccountStatus.DEACTIVATED ||
          reply.authorUser?.status === AccountStatus.DELETED ||
          reply.authorCompany?.status === CompanyStatus.DEACTIVATED ||
          reply.authorCompany?.status === CompanyStatus.DELETED;
        const liked =
          entityType === EntityType.USER
            ? reply.commentLikes.some((like) => like.userId === entityId)
            : reply.commentLikes.some((like) => like.companyId === entityId);
        return {
          ...reply,
          content: authorDeleted ? null : reply.content,
          authorUser: authorDeleted ? null : reply.authorUser,
          authorCompany: authorDeleted ? null : reply.authorCompany,
          repliesCount,
          likesCount: reply.commentLikes.length,
          liked: liked,
          authorDeleted: authorDeleted,
          replies: [],
        };
      }),
    );
    return {
      parentComment: formattedParent,
      comments: formatted,
      nextCursor: replies.length > limit ? replies[limit].id : null,
      hasMore: replies.length > limit,
    };
  }
  async searchUsersForMention(userId: string, query: string, limit: number) {
    return await this.postRepository.searchUsersForMention(
      userId,
      query,
      limit,
    );
  }
  async clearSearchHistory(userId: string | null, guestId: string | null) {
    const historyKey = userId
      ? `search:history:${userId}`
      : guestId
        ? `search:history:${guestId}`
        : null;
    if (!historyKey) {
      return { success: false, message: "No user or guest id provided." };
    }

    await this.ensureListKey(historyKey);
    const history = await redisClient.lrange(historyKey, 0, -1);
    if (history.length > 0) {
      const counts = new Map<string, number>();
      for (const term of history) {
        counts.set(term, (counts.get(term) || 0) + 1);
      }
      for (const [term, count] of counts.entries()) {
        const newScoreStr = await redisClient.zincrby(
          "search:trending",
          -count,
          term,
        );
        const newScore = Number(newScoreStr);
        if (!Number.isFinite(newScore) || newScore <= 0) {
          await redisClient.zrem("search:trending", term);
        }
      }
    }

    await redisClient.del(historyKey);
    return { success: true };
  }
  private async cleanupUploadedImages(temporaryUrls: string[]): Promise<void> {
    if (!temporaryUrls || temporaryUrls.length === 0) return;
    for (const url of temporaryUrls) {
      if (url) {
        try {
          await uploadService.deleteFile(url);
        } catch (error) {
          console.warn(`⚠️ Could not delete image file: ${url}`, error);
        }
      }
    }
  }
  private async getEntityFollowings(
    entityId: string,
    entityType: EntityType,
  ): Promise<string[]> {
    const cacheKey = `following:${entityId}:${entityType}`;
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as string[];
    }
    const followings = await this.followRepository.getEntityFollowings(
      entityId,
      entityType,
    );
    const followingIds = followings
      .map(
        (following) =>
          following.followingUser?.id ?? following.followingCompany?.id,
      )
      .filter((id): id is string => id != null);
    await redisClient.set(cacheKey, JSON.stringify(followingIds), "EX", 3600);
    return followingIds;
  }
}
