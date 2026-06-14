import { GraphQLError } from "graphql";
import { prisma } from "../../prisma";
import { EntityStatus, EntityType, PostLikeQuery, PostMediaStatus } from "../../common/enums/entity-type.enum";
import { LikeStatus, MentionEntityType } from "@prisma/client";

export interface ProcessedImageUrls {
  order: number;
  orientation: "PORTRAIT" | "LANDSCAPE" | "SQUARE";
  urls: {
    original: string;
    large: string;
    medium: string;
    small: string;
    thumbnail: string;
  };
}

export interface ProcessedCommentImageUrls {
  order: number;
  urls: {
    original: string;
    preview: string;
  };
}
export class PostRepository {
  async postLikes(postId: string, query: PostLikeQuery, cursor: any, limit: number) {
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 50);
    const where: any = {
      postId,
      status: LikeStatus.LIKED,
    };
    if (query === PostLikeQuery.USERS) {
      where.userId = { not: null };
    } else if (query === PostLikeQuery.COMPANIES) {
      where.companyId = { not: null };
    }
    const rows = await prisma.like.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            displayName: true,
            logo: true,
            verified: true,
            description:true
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: safeLimit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
    });
    const hasMore = rows.length > safeLimit;
    const data = rows.slice(0, safeLimit);
    const nextCursor = hasMore ? data[data.length - 1]?.id : null;
    return { data, nextCursor, hasMore };
  }
  async findPostBySlug(slug: string) {
    return await prisma.post.findUnique({
      where: { slug },
      include: {
        author: true,
        images: true,
      },  
    });
  }
  async countPosts() {
    return await prisma.post.count({ where: { deletedAt: null } });
  }
  async updateLikeStatus(id: string, status: LikeStatus) {
    return await prisma.like.update({
      where: {
        id,
      },
      data: {
        status,
      },
    });
  }
  async findCommentMentioned(entityId: string) {
    const mention = await prisma.comment.findUnique({
      where: {
        id: entityId,
      },
      include: {
        Mention: {
          select: {
            mentionedToId: true,
            mentionedToType: true,
          },
        },
      }
    });
    return mention && mention.Mention ? mention.Mention : [];
  }
  async getPostMediaAndLikeStatus(postIds: any[], entityId: string | null, entityType: EntityType | null) {
    const postMediaAndLikeStatus = await prisma.post.findMany({
      where: {
        id: { in: postIds },
      },
      include: {
        author: {
          select: {
            location: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
                location: true
              },
            },
            images: true,
          },
        },
        postedFor: {
          select: {
            id: true,
            name: true,
            displayName: true,
            logo: true,
            verified: true,
            status: true,
          },
        },
        images: true,
        likes: {
          where: entityType === EntityType.USER
            ? { userId: entityId }
            : { companyId: entityId },
          select: {
            id: true,
          },
        },
      },
    });
    return postMediaAndLikeStatus;
  }
  async getPostHashtags(postId: string) {
    const hashtags = await prisma.hashtag.findMany({
      where: {
        posts: {
          some: {
            postId,
          },
        },
      },
      select: {
        id: true,
        name: true,
      },
    });
    return hashtags
  }
  async getPostMentions(postId: string) {
    const mentions = await prisma.mention.findMany({
      where: {
        postId,
      },
    });
    return mentions

  }
  async cleanupZeroInterestScores(MIN_SCORE: number) {
    await prisma.interestScore.deleteMany({
      where: {
        score: { lt: MIN_SCORE },
      },
    });
  }
  async applyInterestScoreDecay(
    MIN_SCORE: number,
    DECAY_FACTOR: number,
    cutoffDate: Date
  ) {
    await prisma.interestScore.updateMany({
      where: {
        score: { gt: MIN_SCORE },
        lastInteractionAt: { lt: cutoffDate },
      },
      data: {
        score: {
          multiply: DECAY_FACTOR,
        },
      },
    });
  }
  async getPersonalizedFeed(
    postIds: string[],
    entityId: string,
    entityType: EntityType,
    blockedEntityIds: string[] = []
  ) {

    if (postIds.length === 0) return [];

    const whereClause: any = {
      id: { in: postIds },
      deletedAt: null,
    };


    const posts = await prisma.post.findMany({
      where: whereClause,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            location: true,
            createdAt: true,
            followers: {
              where: {
                OR: [
                  entityType === EntityType.USER
                    ? { followerUserId: entityId }
                    : { followerCompanyId: entityId },
                ],
              },
              select: { id: true },
            },
          },
        },
        postedFor: true,
        images: true,
        _count: {
          select: {
            likes: {
              where: {
                status: LikeStatus.LIKED,
              },
            },
            comments: true,
            repost: true,
            postShares: {
              where: {
                viewed: true,
              },
            },
          },
        },
        likes: {
          where: {
            status: LikeStatus.LIKED,
            OR: [
              entityType === EntityType.USER
                ? { userId: entityId }
                : { companyId: entityId },
            ],
          },
          select: {
            id: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
                createdAt: true,
                status: true,
                location: true,
              },
            },
            postedFor: {
              select: {
                id: true,
                name: true,
                displayName: true,
                logo: true,
                verified: true,
                status: true,
              },
            },
            images: true,
          },
        },
      },
    });
    const sanitizedPosts =
      posts.map((post) => {
          const original = post.originalPost as any;
          if (!original) {
            return {
              ...post,
              originalPostUnavailable: false,
              originalPostUnavailableMessage: null,
            };
          }

          const originalAuthorId = original.author?.id ?? original.authorId ?? null;
          const originalPostedForId = original.postedForId ?? null;
           
          const authorIsActive =
           original.postedForId ? original.postedFor?.status === EntityStatus.ACTIVE : original.author?.status === EntityStatus.ACTIVE;          
          const hideOriginalPost =
           !authorIsActive ||
            (!!originalAuthorId && blockedEntityIds.includes(originalAuthorId)) ||
            (!!originalPostedForId && blockedEntityIds.includes(originalPostedForId));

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
        })
        

    // Preserve order from postIds array by creating a map and sorting
    const postMap = new Map(sanitizedPosts.map(post => [post.id, post]));
    const orderedPosts = postIds
      .map(id => postMap.get(id))
      .filter((post): post is typeof sanitizedPosts[0] => post !== undefined);

    return orderedPosts;
  }
  async getInterestScores(entityId: string, entityType: EntityType) {
    return await prisma.interestScore.findMany({
      where: { actorId: entityId, actorType: entityType },
    });
  }
  async deleteComment(commentId: string, deletedById: string) {
    return await prisma.comment.update({
      where: { id: commentId },
      data: {
        isDeleted: true,
        deletedById,
      },
    });
  }
  async updatePostEngagementScore(postId: string, update: any) {
    return await prisma.post.update({
      where: { id: postId },
      data: update,
    });
  }
  async sharePost(postId: string, actorId: string, actorType: EntityType) {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: {
        author: true,
        images: true,
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
            postShares: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
              },
            },
            images: true,
          },
        },
        likes: {
          where: {
            OR: [{ userId: actorId }, { companyId: actorId }],
          },
        },
      },
    });

    if (!post) {
      throw new GraphQLError(
        `This post may have been deleted by the author or is no longer accessible.`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }

    return {
      id: post.id,
      content: post.content,
      slug: post.slug,
      author: post.author,
      images: post.images,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      shareCount: await this.getViewedShareCount(post.id),
      liked: actorId ? post.likes.length > 0 : false,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      originalPost: post.originalPost,
    };
  }
  async findPostShareByActor(
    actorId: string,
    actorType: EntityType,
    postId: string
  ) {
    const recentShare = await prisma.postShare.findFirst({
      where: {
        postId,
        actorType: actorType as any,
        actorId,
        sharedAt: { gte: subMinutes(new Date(), 1) },
      },
    });
    return recentShare;
  }
  async findPostShareRecord(slug: string) {
    const postShare = await prisma.postShare.findFirst({
      where: {
        slug,
      },
    });
    return postShare;
  }
  async createPostShare(
    actorId: string,
    actorType: EntityType,
    postId: string,
    slug: string,
    platform: string,
    recipients: string[]
  ) {
    return await prisma.postShare.create({
      data: {
        postId,
        slug,
        actorType: actorType as any,
        actorId,
        // A share link should count only when someone opens it.
        viewed: false,
        platform,
        recipients,
      },
    });
  }

  async markPostShareViewed(postShareId: string) {
    return prisma.postShare.update({
      where: { id: postShareId },
      data: { viewed: true },
    });
  }

  async getViewedShareCount(postId: string): Promise<number> {
    return prisma.postShare.count({
      where: { postId, viewed: true },
    });
  }

  async getViewedShareCounts(postIds: string[]): Promise<Map<string, number>> {
    if (!postIds.length) return new Map();
    const rows = await prisma.postShare.groupBy({
      by: ["postId"],
      where: {
        postId: { in: postIds },
        viewed: true,
      },
      _count: { _all: true },
    });
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.postId, r._count._all);
    return m;
  }
  async collectionPostsCount(collectionId: string) {
    return await prisma.savedPost.count({ where: { collectionId } });
  }
  async postHashtags(postId: string) {
    return prisma.hashtag.findMany({
      where: {
        posts: {
          some: {
            postId,
          },
        },
      },
      select: {
        id: true,
        name: true,
      },
    });
  }
  async queryPosts(input: {
    userId: string | null;
    companyId: string | null;
    query: string;
    cursor: string | null;
    limit: number;
  }) {
    const normalized = input.query.trim().toLowerCase();
    if (!normalized) return [];

    return await prisma.post.findMany({
      where: {
        OR: [
          { content: { contains: normalized, mode: "insensitive" } },
          {
            hashtags: {
              some: {
                hashtag: {
                  name: { contains: normalized, mode: "insensitive" },
                },
              },
            },
          },
          // {
          //   author: {
          //     OR: [
          //       { username: { contains: normalized, mode: "insensitive" } },
          //       { name: { contains: normalized, mode: "insensitive" } },
          //     ],
          //   },
          // },
          // {
          //   postedFor: {
          //     name: { contains: normalized, mode: "insensitive" },
          //     displayName: { contains: normalized, mode: "insensitive" },
          //   },
          // },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: input.limit + 1,
      skip: input.cursor ? 1 : 0,
      cursor: input.cursor ? { id: input.cursor } : undefined,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            createdAt: true,
          },
        },
        postedFor: true,
        images: true,
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
          },
        },
        likes: {
          where: {
            OR: [
              { userId: input.userId || undefined },
              { companyId: input.companyId || undefined },
            ],
          },
          select: {
            id: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
                createdAt: true,
              },
            },
            images: true,
          },
        },
      },
    });
  }
  async countCommentLikes(commentId: string) {
    return await prisma.commentLike.count({
      where: { commentId },
    });
  }

  async deleteCommentLike(id: string) {
    return await prisma.commentLike.delete({
      where: { id },
    });
  }
  async findCommentLike(
    commentId: string,
    actorId: string,
    actorType: EntityType
  ) {
    if (actorType === EntityType.USER) {
      return await prisma.commentLike.findFirst({
        where: {
          commentId,
          userId: actorId,
        },
      });
    }
    return await prisma.commentLike.findFirst({
      where: {
        commentId,
        companyId: actorId,
      },
    });
  }
  async createCommentLike(
    commentId: string,
    actorId: string,
    actorType: EntityType
  ) {
    return await prisma.commentLike.create({
      data: {
        comment: { connect: { id: commentId } },
        user:
          actorType === EntityType.USER
            ? { connect: { id: actorId } }
            : undefined,
        company:
          actorType === EntityType.COMPANY
            ? { connect: { id: actorId } }
            : undefined,
      },
    });
  }
  async deleteCollection(collectionId: string) {
    return await prisma.collection.delete({
      where: { id: collectionId },
    });
  }
  async removeSavedPost(savedPostId: string) {
    return await prisma.savedPost.delete({
      where: { id: savedPostId },
    });
  }
  async findSavedPostById(savedPostId: string) {
    return await prisma.savedPost.findUnique({
      where: { id: savedPostId },
      include: {
        post: true,
      },
    });
  }
  async editCollection(
    collectionId: string,
    name: string,
    description: string
  ) {
    return await prisma.collection.update({
      where: { id: collectionId },
      data: {
        name,
        description,
      },
    });
  }
  async collectionItems(collectionId: string, cursor: string, limit: number) {
    const collectionItems = await prisma.savedPost.findMany({
      where: {
        collectionId,
      },
      take: limit,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        post: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
              },
            },
            images: {
              select: {
                order: true,
                smallUrl: true,
                orientation: true,
              },
            },
          },
        },
        collection: {
          select: {
            id: true,
            name: true,
            description: true,
            createdAt: true,
          },
        },
      },
    });
    return collectionItems;
  }
  async isPostSaved(savedPostId: string) {
    const savedPost = await prisma.savedPost.findUnique({
      where: {
        id: savedPostId,
      },
    });
    return savedPost?.postId || null;
  }
  async isPostInCollection(savedPostId: string, collectionId: string) {
    const savedPost = await prisma.savedPost.findFirst({
      where: {
        id: savedPostId, // SavedPost record ID
        collectionId: collectionId, // target collection
      },
    });
    return !!savedPost;
  }
  async removePostFromCollection(savedPostId: string) {
    return await prisma.savedPost.update({
      where: { id: savedPostId },
      data: {
        collectionId: null,
      },
    });
  }
  async addPostToCollection(savedPostId: string, collectionId: string) {
    return await prisma.savedPost.update({
      where: { id: savedPostId },
      data: { collectionId },
    });
  }
  async findCollectionById(collectionId: string) {
    return await prisma.collection.findUnique({
      where: { id: collectionId },
      include: {
        _count: {
          select: {
            posts: true,
          },
        },
      },
    });
  }
  async collections(userId: string, cursor: string, limit: number) {
    const collections = await prisma.collection.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      include: {
        _count: {
          select: {
            posts: true,
          },
        },
      },
    });
    return collections;
  }
  async createCollection(entityId: string, entityType: EntityType, name: string, description: string) {
    return await prisma.collection.create({
      data: {
        userId: entityType === EntityType.USER ? entityId : null,
        companyId: entityType === EntityType.COMPANY ? entityId : null,
        name,
        description,
      },
    });
  }
  async savedPosts(userId: string, cursor: string, limit: number) {
    const posts = await prisma.savedPost.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      include: {
        post: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
              },
            },
            images: {
              select: {
                order: true,
                smallUrl: true,
                orientation: true,
              },
            },
          },
        },
        collection: {
          select: {
            id: true,
            name: true,
            description: true,
            createdAt: true,
          },
        },
      },
    });
    return posts;
  }
  async markPostSaved(
    entityId: string,
    entityType: EntityType,
    postId: string
  ) {
    return await prisma.savedPost.create({
      data: {
        postId,
        userId: entityType === EntityType.USER ? entityId : null,
        companyId: entityType === EntityType.COMPANY ? entityId : null,
      },
    });
  }
  async savedPost(entityId: string, entityType: EntityType, postId: string) {
    return await prisma.savedPost.findFirst({
      where: {
        postId,
        ...(entityType === EntityType.USER
          ? { userId: entityId }
          : { companyId: entityId }),
      },
    });
  }
  async markPostNotInterested(
    actorId: string,
    actorType: EntityType,
    postId: string
  ) {
    await prisma.notInterestedPost.create({
      data: {
        postId,
        actorId,
        actorType: actorType as any,
        reason: "Not relevant",
        weight: -2.5,
      },
    });
    return {
      success: true,
      postId: postId,
    };
  }
  async notInterestedPost(
    actorId: string,
    actorType: EntityType,
    postId: string
  ) {
    return await prisma.notInterestedPost.findFirst({
      where: {
        postId,
        actorId,
        actorType: actorType as any,
      },
    });
  }
  async getHashtagsWithIds(hashTags: string[]) {
    return await prisma.hashtag.findMany({
      where: { name: { in: hashTags } },
      select: { id: true, name: true },
    });
  }
  async getHashTags(prefix: string, cursor: string | null, limit: number) {
    const where = prefix
      ? {
        name: {
          startsWith: prefix.toLowerCase(),
          mode: "insensitive" as const,
        },
      }
      : {};
    const hashtags = await prisma.hashtag.findMany({
      where,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: {
        name: "asc",
      },
    });
    return hashtags;
  }
  async linkHashtagsToPost(id: string, hashTagIds: { id: string }[]) {
    await prisma.hashtagOnPosts.createMany({
      data: hashTagIds.map((h) => ({
        postId: id,
        hashtagId: h.id,
      })),
      skipDuplicates: true,
    });
  }

  async addHashtagsToPost(postId: string, tags: string[]) {

    await prisma.hashtag.createMany({
      data: tags.map(tag => ({ name: tag })),
      skipDuplicates: true,
    });

    const hashtags = await prisma.hashtag.findMany({
      where: { name: { in: tags } },
      select: { id: true },
    });

    await prisma.hashtagOnPosts.createMany({
      data: hashtags.map(h => ({
        postId,
        hashtagId: h.id,
      })),
      skipDuplicates: true,
    });
  }

  async removeHashtagsFromPost(postId: string, tags: string[]) {
    await prisma.hashtagOnPosts.deleteMany({
      where: {
        postId,
        hashtag: {
          name: { in: tags },
        },
      },
    });
  }
  async getHashtagIds(hashTags: string[]) {
    return await prisma.hashtag.findMany({
      where: { name: { in: hashTags } },
      select: { id: true },
    });
  }
  async createHashtagsForPost(id: string, hashTags: string[]) {
    await prisma.hashtag.createMany({
      data: hashTags.map((name) => ({ name })),
      skipDuplicates: true,
    });
  }
  async findPostWithImages(postId: string) {
    return prisma.post.findUnique({
      where: { id: postId },
      include: {
        images: true,
        author: true,
        postedFor: true,
        _count: { select: { likes: true, comments: true, repost: true } },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
              },
            },
            images: true,
          },
        },
      },
    });
  }
  async getPostByIdLite(id: string) {
    return prisma.post.findUnique({
      where: { id },
      select: { id: true, createdAt: true },
    });
  }
  async getCandidatePosts({
    userId,
    guestId,
    createdBefore,
    take,
  }: {
    userId: string | null;
    guestId: string | null;
    createdBefore?: Date | null;
    take: number;
  }) {
    const viewedFilter = {
      none: {
        OR: [
          ...(userId ? [{ viewerId: userId }] : []),
          ...(guestId ? [{ guestId: guestId }] : []),
        ],
      },
    } as any;

    return prisma.post.findMany({
      where: {
        deletedAt: null,
        createdAt: createdBefore ? { lt: createdBefore } : undefined,
        PostView: viewedFilter,
      },
      take: Math.min(200, take * 5),
      orderBy: { createdAt: "desc" },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
          },
        },
        images: true,
        _count: { select: { likes: true, comments: true, repost: true } },
      },
    });
  }
  async getFallbackPosts({ take }: { take: number }) {
    return prisma.post.findMany({
      where: { deletedAt: null },
      take: Math.min(200, take * 5),
      orderBy: { createdAt: "desc" },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
          },
        },
        images: true,
        _count: { select: { likes: true, comments: true, repost: true } },
      },
    });
  }
  async getFollowingUserIds(userId: string) {
    const follows = await prisma.follow.findMany({
      where: { followerUserId: userId },
      select: { followingUserId: true },
    });
    return follows.map((f) => f.followingUserId).filter(Boolean) as string[];
  }
  async getFollowingCompanyIds(companyId: string) {
    const follows = await prisma.follow.findMany({
      where: { followerCompanyId: companyId },
      select: { followingUserId: true },
    });
    return follows.map((f) => f.followingUserId).filter(Boolean) as string[];
  }
  async getFollowingIds(userId: string) {
    const follows = await prisma.follow.findMany({
      where: { followerUserId: userId },
      select: { followingUserId: true },
    });
    return follows.map((f) => f.followingUserId).filter(Boolean) as string[];
  }
  async deletePostImages(postId: string, imageIds: string[]) {
    return prisma.postMedia.deleteMany({
      where: { id: { in: imageIds }, postId },
    });
  }
  async getPostImagesByIds(postId: string, imageIds: string[]) {
    return prisma.postMedia.findMany({
      where: { id: { in: imageIds }, postId },
      select: {
        id: true,
        temporaryUrl: true,
        originalUrl: true,
        largeUrl: true,
        mediumUrl: true,
        smallUrl: true,
        thumbnailUrl: true,
      },
    });
  }
  async addPostImages(postId: string, processedImages: any[]) {
    return prisma.post.update({
      where: { id: postId },
      data: {
        images: {
          create: processedImages.map((image) => ({
            order: image.order,
            orientation: image.orientation.toUpperCase(),
            originalUrl: image.urls.original,
            largeUrl: image.urls.large,
            mediumUrl: image.urls.medium,
            smallUrl: image.urls.small,
            thumbnailUrl: image.urls.thumbnail,
          })),
        },
      },
      include: { images: true },
    });
  }

  async addTemporaryPostImages(
    postId: string,
    items: { order: number; path: string; preview: string }[],
  ) {
    if (items.length === 0) return null;
    return prisma.post.update({
      where: { id: postId },
      data: {
        images: {
          create: items.map((item) => ({
            order: item.order,
            temporaryUrl: item.path,
            preview: item.preview,
            status: PostMediaStatus.PROCESSING,
          })),
        },
      },
      include: {
        images: true,
        author: true,
        _count: { select: { likes: true, comments: true, repost: true } },
      },
    });
  }
  async updatePostFields(postId: string, data: any) {
    return prisma.post.update({
      where: { id: postId },
      data: {
        ...(data.content !== undefined ? { content: data.content as any } : {}),
        ...(data.visibility !== undefined
          ? { visibility: data.visibility as any }
          : {}),
        ...(data.processed !== undefined ? { processed: data.processed as any } : {}),
      },
    });
  }
  async recordPostViews(
    entityId: string,
    entityType: EntityType,
    events: { postId: string; readMs: number }[]
  ) {
    await prisma.$transaction(
      events
        .filter((event) => event.readMs > 0 && event.postId)
        .map((e) =>
          prisma.postView.upsert({
            where: {
              postId_viewerType_viewerId: {
                postId: e.postId,
                viewerType: entityType as any,
                viewerId: entityId,
              },
            },
            create: {
              postId: e.postId,
              viewerType: entityType as any,
              viewerId: entityId,
              readMs: e.readMs,
              views: 1,
              lastSeen: new Date(),
            },
            update: {
              readMs: { increment: e.readMs },
              views: { increment: 1 },
              lastSeen: new Date(),
            },
          })
        )
    );
    return true;
  }
  async trashedPosts(userId: string, cursor: string, limit: number) {
    const posts = await prisma.post.findMany({
      where: { authorId: userId, deletedAt: { not: null } },
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
          },
        },
        images: true,
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
          },
        },
        likes: {
          where: {
            userId: userId,
          },
          select: {
            id: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
              },
            },
            images: true,
          },
        },
      },
    });

    let nextCursor = null;
    if (posts.length > limit) {
      nextCursor = posts[limit].id;
      posts.pop();
    }
    const postsWithCounts = posts.map((post) => ({
      ...post,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      liked: post.likes.length > 0,
      originalPost: post.originalPost,
    }));

    return {
      posts: postsWithCounts,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async restorePosts(postIds: string[]) {
    return prisma.post.updateMany({
      where: { id: { in: postIds } },
      data: { deletedAt: null },
    });
  }
  async findPostsByIds(postIds: string[]) {
    return prisma.post.findMany({
      where: { id: { in: postIds } },
      select: { id: true, authorId: true, deletedAt: true },
    });
  }
  async deletePostsPermanently(postIds: string[]) {
    await prisma.$transaction(async (tx) => {
      // 1. Delete child tables for all posts
      await tx.like.deleteMany({ where: { postId: { in: postIds } } });
      await tx.comment.deleteMany({ where: { postId: { in: postIds } } });
      await tx.postMedia.deleteMany({ where: { postId: { in: postIds } } });
      await tx.mention.deleteMany({ where: { postId: { in: postIds } } });
      await tx.postView.deleteMany({ where: { postId: { in: postIds } } });
      await tx.report.deleteMany({ where: { postId: { in: postIds } } });
      await tx.postShare.deleteMany({ where: { postId: { in: postIds } } });
      await tx.savedPost.deleteMany({ where: { postId: { in: postIds } } });
      await tx.notInterestedPost.deleteMany({ where: { postId: { in: postIds } } });

      // 2. Finally delete the posts
      await tx.post.deleteMany({ where: { id: { in: postIds } } });
    });

  }
  async softDeletePost(postId: string) {
    return prisma.post.update({
      where: { id: postId },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async createMentionsForPost(
    postId: string,
    actorId: string,
    actorType: MentionEntityType,
    mentionedEntities: any[]
  ) {
    await prisma.mention.createMany({
      data: mentionedEntities.map((entity) => ({
        postId,
        mentionedById: actorId,
        mentionedByType: actorType,
        mentionedToId: entity.id,
        mentionedToType: 'USER' as MentionEntityType,
      })),
      skipDuplicates: true,
    });
  }
  async deleteMentions(
    postId: string,
    mentionedToType: MentionEntityType,
    mentionedToIds: string[]
  ) {
    await prisma.mention.deleteMany({
      where: {
        postId,
        mentionedToType,
        mentionedToId: {
          in: mentionedToIds,
        },
      },
    });
  }
  async deleteMentionsForPost(postId: string) {
    await prisma.mention.deleteMany({
      where: {
        postId,
      },
    });
  }
  async findMentionsByPostId(postId: string) {
    return prisma.mention.findMany({
      where: {
        postId,
      },
    });
  }
  async repost(
    content: any,
    visibility: any,
    temporaryImages: any,
    postId: any,
    authorId: any,
    entityId: any,
    slug: any,
    locationString: any
  ) {
    const hasRepostMedia = (temporaryImages || []).length > 0;
    const repost = await prisma.post.create({
      data: {
        content,
        slug,
        visibility,
        location: locationString,
        processed: !hasRepostMedia,
        author: {
          connect: { id: authorId },
        },
        originalPost: {
          connect: { id: postId },
        },
        postedFor: entityId ? { connect: { id: entityId } } : undefined,
        images: {
          create: (temporaryImages || []).map(
            (item: { order: number; path: string; preview?: string }) => ({
              temporaryUrl: item.path,
              preview: item.preview ?? null,
              status: PostMediaStatus.PROCESSING,
              order: item.order,
            })
          ),
        },
      },
      include: {
        author: true,
        postedFor: true,
        hashtags: true,
        images: {
          orderBy: {
            order: "asc",
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
            postShares: true,
          },
        },
        originalPost: {
          include: {
            postedFor: true,
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
              },
            },
            images: true,
            _count: {
              select: {
                likes: true,
                comments: true,
                repost: true,
                postShares: true,
              },
            },
          },
        },
      },
    });
    return repost;
  }
  async profilePostReplies(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: string | null,
    limit: number
  ) {
    let isFollowing = false;
    if (viewerId && viewerType === EntityType.USER) {
      if (entityType === EntityType.USER) {
        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingUserId: entityId,
          },
        });
        isFollowing = !!follow;
      } else {
        // Check if user is following the company
        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingCompanyId: entityId,
          },
        });
        isFollowing = !!follow;
      }
    }

    const baseWhere =
      entityType === EntityType.COMPANY
        ? { authorCompanyId: entityId }
        : { authorUserId: entityId };

    let where: any = { ...baseWhere };

    if (!(viewerId === entityId && viewerType === entityType)) {
      const allowedVisibilities: ("PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE")[] = ["PUBLIC"];
      if (isFollowing) {
        allowedVisibilities.push("FOLLOWERS_ONLY");
      }

      where.post = {
        visibility: { in: allowedVisibilities },
      };
    }

    const replies = await prisma.comment.findMany({
      where,
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],
      take: limit + 1,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: {
        id: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        isDeleted: true,
        media: true,
        commentLikes: viewerId
          ? viewerType === EntityType.USER
            ? {
              where: { userId: viewerId },
              select: { id: true },
            }
            : {
              where: { companyId: viewerId },
              select: { id: true },
            }
          : false,
        post: {
          select: {
            id: true,
            content: true,
            slug: true,
            location: true,
            createdAt: true,
            updatedAt: true,
            deletedAt: true,
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
                status: true,
                location: true,
              },
            },
            likes:
              viewerId && viewerType === EntityType.USER
                ? {
                  where: { userId: viewerId },
                  select: { id: true },
                }
                : viewerId && viewerType === EntityType.COMPANY
                  ? {
                    where: { companyId: viewerId },
                    select: { id: true },
                  }
                  : false,
            postedFor: true,
            images: true,
            _count: { select: { likes: { where: { status: LikeStatus.LIKED } }, comments: true, repost: true, postShares: true } },
          },
        },
        parent: {
          select: {
            id: true,
            content: true,
            parentId: true,
            createdAt: true,
            updatedAt: true,
            isDeleted: true,
            media: true,
            authorUser: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
                status: true,
              },
            },
            commentLikes:
              viewerId && viewerType === EntityType.USER
                ? {
                  where: { userId: viewerId },
                  select: { id: true },
                }
                : viewerId && viewerType === EntityType.COMPANY
                  ? {
                    where: { companyId: viewerId },
                    select: { id: true },
                  }
                  : undefined,
            authorCompany: {
              select: {
                id: true,
                name: true,
                displayName: true,
                verified: true,
                logo: true,
              },
            },
            _count: { select: { replies: true, commentLikes: true } },
          },
        },
        authorUser: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            status: true,
            location: true,
          },
        },
        authorCompany: {
          select: {
            id: true,
            name: true,
            displayName: true,
            verified: true,
            logo: true,
          },
        },
        _count: { select: { replies: true, commentLikes: true } },
      },
    });

    const hasMore = replies.length > limit;
    const slicedReplies = replies.slice(0, limit);
    const nextCursor = hasMore
      ? slicedReplies[slicedReplies.length - 1].id
      : null;
    const deletedAuthorPlaceholder = (id: string, status: string) => ({
      id,
      username: "deleted_account",
      name: "Deleted Account",
      profileImage: null,
      verified: false,
      accountStatus: status,
    });

    return {
      replies: slicedReplies.map((reply) => {
        const postAuthor = reply.post.author;
        const authorIsUnavailable =
          postAuthor &&
          "status" in postAuthor &&
          postAuthor.status !== EntityStatus.ACTIVE;
        const author = postAuthor
          ? authorIsUnavailable
            ? deletedAuthorPlaceholder(
                postAuthor.id,
                (postAuthor as { status: string }).status
              )
            : {
                ...postAuthor,
                accountStatus: (postAuthor as { status?: string }).status ?? "ACTIVE",
              }
          : null;

        const contentUnavailable =
          reply.post.deletedAt !== null || authorIsUnavailable;

        const commentDeleted = !!reply.isDeleted;
        const withAccountStatus = (u: { status?: string } | null) =>
          u ? { ...u, accountStatus: u.status ?? "ACTIVE" } : null;
        return {
          comment: {
            id: reply.id,
            content: commentDeleted ? null : reply.content,
            authorUser: withAccountStatus(reply.authorUser),
            authorCompany: reply.authorCompany,
            postId: reply.post.id,
            parentId: reply.parent?.id || null,
            repliesCount: reply._count.replies,
            shareCount: reply.post._count.postShares,
            liked: reply.commentLikes ? reply.commentLikes.length > 0 : false,
            likesCount: reply._count.commentLikes,
            createdAt: reply.createdAt,
            updatedAt: reply.updatedAt,
            media: commentDeleted ? [] : (reply.media ?? []),
            isDeleted: reply.isDeleted,
          },
          post: {
            id: reply.post.id,
            content: contentUnavailable ? null : reply.post.content,
            slug: reply.post.slug,
            location: reply.post.location,
            author,
            postedFor: reply.post.postedFor,
            images: contentUnavailable ? [] : reply.post.images,
            likesCount: contentUnavailable ? 0 : reply.post._count.likes,
            commentsCount: contentUnavailable ? 0 : reply.post._count.comments,
            repostsCount: contentUnavailable ? 0 : reply.post._count.repost,
            repliesCount: contentUnavailable ? 0 : reply._count.replies,
            shareCount: contentUnavailable ? 0 : reply.post._count.postShares,
            liked: contentUnavailable ? false : (reply.post.likes ? reply.post.likes.length > 0 : false),
            viewerCanEdit: reply.post.author.id === entityId,
            createdAt: reply.post.createdAt,
            updatedAt: reply.post.updatedAt,
            deletedAt: reply.post.deletedAt,
            originalPostUnavailable: contentUnavailable,
            originalPostUnavailableMessage: contentUnavailable ? "Content unavailable." : null,
          },
        parentComment: reply.parent
          ? (() => {
              const p = reply.parent;
              const parentDeleted = !!p.isDeleted;
              return {
                id: p.id,
                content: parentDeleted ? null : p.content,
                authorUser: withAccountStatus(p.authorUser),
                authorCompany: p.authorCompany,
                postId: reply.post.id,
                parentId: p.parentId,
                repliesCount: p._count.replies,
                likesCount: p._count.commentLikes,
                liked: p.commentLikes ? p.commentLikes.length > 0 : false,
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
                media: parentDeleted ? [] : (p.media ?? []),
                isDeleted: p.isDeleted,
              };
            })()
          : null,
        };
      }),
      nextCursor,
      hasMore,
    };
  }

  async trendingPosts(
    userId: string | null,
    companyId: string | null,
    limit: number
  ) {
    const isGuest = !userId && !companyId;
    const isUser = !!userId;
    const isCompany = !!companyId;

    let followingIds: string[] = [];
    let authorFollowerCounts: Map<string, number> = new Map();

    if (isUser) {
      const following = await prisma.follow.findMany({
        where: { followerUserId: userId },
        select: { followingUserId: true },
      });
      followingIds = following
        .map((f) => f.followingUserId)
        .filter(Boolean) as string[];

      const authorStats = await prisma.user.findMany({
        where: {
          id: { in: followingIds },
        },
        select: {
          id: true,
          _count: { select: { followers: true } },
        },
      });
      authorStats.forEach((author) => {
        authorFollowerCounts.set(author.id, author._count.followers);
      });
    }

    if (isCompany) {
      const following = await prisma.follow.findMany({
        where: { followerCompanyId: companyId },
        select: { followingUserId: true },
      });
      followingIds = following
        .map((f) => f.followingUserId)
        .filter(Boolean) as string[];
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const trendingPosts = await prisma.post.findMany({
      take: 200,
      orderBy: { createdAt: "desc" },
      where: {
        createdAt: { gte: thirtyDaysAgo },
        deletedAt: null,
        visibility: "PUBLIC",
        ...(isUser ? { NOT: { authorId: userId } } : {}),
      },
      include: {
        images: true,
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            _count: { select: { followers: true } },
          },
        },
        likes: { select: { userId: true, createdAt: true } },
        comments: {
          select: {
            authorUserId: true,
            authorCompanyId: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
            postShares: true,
          },
        },
      },
    });


    const scoredPosts = trendingPosts
      .map((post) => {
        const ageHrs = (Date.now() - post.createdAt.getTime()) / 36e5;

        const baseEngagementScore =
          post._count.likes * 1.0 +      // Likes: weight 1.0
          post._count.comments * 2.0 +   // Comments: weight 2.0 (comments are more valuable)
          post._count.repost * 3.0 +     // Reposts: weight 3.0 (resharing is valuable)
          post._count.postShares * 4.0; // Shares: weight 4.0 (external sharing is most valuable)

        const timeDecayFactor = Math.exp(-ageHrs / 24); // Half-life of 24 hours

        const authorFollowers = post.author._count.followers;
        const authorCredibilityBonus = Math.min(authorFollowers / 1000, 5); // Max 5 points

        const verifiedBonus = post.author.verified ? 2.0 : 0;

        const imageBonus = post.images.length > 0 ? 1.0 : 0;
        const contentLengthBonus = Math.min(post.content.length / 100, 2.0); // Max 2 points for long content

        let networkBonus = 0;
        if (!isGuest) {
          const isFollowedAuthor = followingIds.includes(post.authorId);

          networkBonus += isFollowedAuthor ? 3.0 : 0;

          const likedByFollowings = post.likes.filter((l) =>
            l.userId && followingIds.includes(l.userId)
          ).length;

          const commentedByFollowings = post.comments.filter((c) => {
            const authorId = c.authorUserId ?? c.authorCompanyId;
            return authorId && followingIds.includes(authorId);
          }).length;

          networkBonus += likedByFollowings * 1.5;
          networkBonus += commentedByFollowings * 2.5;

          const recentLikes = post.likes.filter((l) =>
            l.createdAt && (Date.now() - l.createdAt.getTime()) < 24 * 60 * 60 * 1000
          ).length;
          const recentComments = post.comments.filter((c) =>
            c.createdAt && (Date.now() - c.createdAt.getTime()) < 24 * 60 * 60 * 1000
          ).length;

          networkBonus += (recentLikes + recentComments) * 0.5;
        }

        let score =
          baseEngagementScore * timeDecayFactor + // Time-decayed engagement
          authorCredibilityBonus +                  // Author credibility
          verifiedBonus +                          // Verified bonus
          imageBonus +                             // Content quality
          contentLengthBonus +                     // Content length
          networkBonus;                            // Network effects

        score = Math.max(score, 0.1);

        return {
          slug: post.slug,
          content: post.content.slice(0, 40),
          score,
          createdAt: post.createdAt,
          author: {
            id: post.author.id,
            username: post.author.username,
            name: post.author.name,
            profileImage: post.author.profileImage,
            verified: post.author.verified,
          },
          engagement: {
            likes: post._count.likes,
            comments: post._count.comments,
            reposts: post._count.repost,
            shares: post._count.postShares,
          },
        };
      })
      .filter((post) => post.score >= 0)
      .sort((a, b) => b.score - a.score);


    if (scoredPosts.length < limit) {
      const recentPosts = await prisma.post.findMany({
        take: limit - scoredPosts.length,
        orderBy: { createdAt: "desc" },
        where: {
          createdAt: { gte: thirtyDaysAgo },
          deletedAt: null,
          visibility: "PUBLIC",
          ...(isUser ? { NOT: { authorId: userId } } : {}),
        },
        include: {
          author: {
            select: {
              id: true,
              username: true,
              name: true,
              profileImage: true,
              verified: true,
              _count: { select: { followers: true } },
            },
          },
          _count: { select: { likes: true, comments: true, repost: true, postShares: true } },
        },
      });

      const fallbackPosts = recentPosts.map((post) => ({
        slug: post.slug,
        content: post.content.slice(0, 40),
        score: 0.1,
        createdAt: post.createdAt,
        author: {
          id: post.author.id,
          username: post.author.username,
          name: post.author.name,
          profileImage: post.author.profileImage,
          verified: post.author.verified,
        },
        engagement: {
          likes: post._count.likes,
          comments: post._count.comments,
          reposts: post._count.repost,
          shares: post._count.postShares,
        },
      }));

      scoredPosts.push(...fallbackPosts);
    }

    return scoredPosts.slice(0, limit);
  }
  async profilePostMedia(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: any,
    limit: any
  ) {
    // Check if viewer is following the profile owner (for FOLLOWERS_ONLY posts)
    let isFollowing = false;
    if (viewerId && viewerType === EntityType.USER) {
      if (entityType === EntityType.USER) {
        // Check if user is following the profile user
        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingUserId: entityId,
          },
        });
        isFollowing = !!follow;
      } else {
        // Check if user is following the company
        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingCompanyId: entityId,
          },
        });
        isFollowing = !!follow;
      }
    }

    // Build visibility conditions
    const isOwner = viewerId === entityId && viewerType === entityType;
    const allowedVisibilities: ("PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE")[] = ["PUBLIC"];
    if (isFollowing || isOwner) {
      allowedVisibilities.push("FOLLOWERS_ONLY");
    }
    if (isOwner) {
      allowedVisibilities.push("PRIVATE");
    }

    const baseWhere =
      entityType === EntityType.USER
        ? { authorId: entityId, images: { some: {} } }
        : { postedForId: entityId, images: { some: {} } };

    const where = {
      ...baseWhere,
      visibility: { in: allowedVisibilities },
      deletedAt: null, // Don't show deleted posts
    };

    const posts = await prisma.post.findMany({
      where,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: "desc" },
      include: { images: true },
    });

    const hasMore = posts.length > limit;

    const items = posts
      .slice(0, limit)
      .map((post) => ({
        images: post.images
          .filter(
            (image) => isOwner || image.status === "PROCESSED"
          )
          .map((image) => ({
            id: image.id,
            order: image.order,
            orientation: image.orientation,
            originalUrl: image.originalUrl,
            largeUrl: image.largeUrl,
            mediumUrl: image.mediumUrl,
            smallUrl: image.smallUrl,
            thumbnailUrl: image.thumbnailUrl,
            status: image.status,
          })),
      }))
      .filter((item) => item.images.length > 0);

    return {
      items,
      nextCursor: hasMore ? posts[limit].id : null,
      hasMore,
    };
  }
  async profilePosts(
    entityId: string,
    entityType: EntityType,
    viewerId: string,
    viewerType: EntityType,
    cursor: any,
    limit: any
  ) {
    let isFollowing = false;
    if (viewerId && viewerType === EntityType.USER) {
      if (entityType === EntityType.USER) {

        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingUserId: entityId,
          },
        });
        isFollowing = !!follow;
      } else {
        const follow = await prisma.follow.findFirst({
          where: {
            followerUserId: viewerId,
            followingCompanyId: entityId,
          },
        });
        isFollowing = !!follow;
      }
    }

    const isOwner = viewerId === entityId && viewerType === entityType;
    const allowedVisibilities: ("PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE")[] = ["PUBLIC"];
    if (isFollowing || isOwner) {
      allowedVisibilities.push("FOLLOWERS_ONLY");
    }
    if (isOwner) {
      allowedVisibilities.push("PRIVATE");
    }

    const baseWhere =
      entityType === "USER"
        ? { authorId: entityId }
        : { postedForId: entityId };

    const where = {
      ...baseWhere,
      visibility: { in: allowedVisibilities },
      deletedAt: null,
      ...(!isOwner && { processed: true }),
    };

    const posts = await prisma.post.findMany({
      where,
      take: Number(limit) + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            location: true,
          },
        },
        postedFor: true,
        images: true,
        _count: {
          select: {
            likes: {
              where: {
                status: LikeStatus.LIKED,
              },
            },
            comments: true,
            repost: true,
            postShares: true,
          },
        },
        likes: viewerId
          ? {
            where:
              viewerType === EntityType.USER
                ? { userId: viewerId }
                : { companyId: viewerId },
            select: { id: true },
          }
          : false,
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
                location: true,
              },
            },
            images: true,
          },
        },
      },
    });

    let nextCursor = null;
    if (posts.length > limit) {
      nextCursor = posts[limit].id;
      posts.pop();
    }
    const shareCounts = await this.getViewedShareCounts(posts.map((p: any) => p.id));
    const postsWithCounts = posts.map((post: any) => ({
      ...post,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      liked: post.likes ? post.likes.length > 0 : false,
      originalPost: post.originalPost,
      shareCount: shareCounts.get(post.id) ?? 0,
    }));

    return {
      posts: postsWithCounts,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async searchUsersForMention(userId: string, query: string, limit = 10) {
    return prisma.user.findMany({
      where: {
        id: { not: userId },
        status: EntityStatus.ACTIVE,
        OR: [
          { username: { contains: query, mode: "insensitive" } },
          { name: { contains: query, mode: "insensitive" } },
        ],
      },
      take: limit,
      select: {
        id: true,
        username: true,
        name: true,
        profileImage: true,
        verified: true,
      },
    });
  }
  async createMentions(
    actorId: string,
    actorType: MentionEntityType,
    commentId: string | null,
    postId: string | null,
    mentionedEntities: Map<string, any[]>) {
    if (!mentionedEntities || mentionedEntities.size === 0) return;

    const mentions: any[] = [];

    mentionedEntities.forEach((entities, type) => {
      entities.forEach((entity) => {
        mentions.push({
          commentId,
          postId,
          mentionedById: actorId,
          mentionedByType: actorType,
          mentionedToId: entity.id,
          mentionedToType: type as MentionEntityType,
        });
      });
    });

    if (mentions.length > 0) {
      await prisma.mention.createMany({
        data: mentions,
        skipDuplicates: true,
      });
    }
  }
  async searchPosts(
    entityId: string,
    entityType: EntityType,
    query: string | null,
    cursor?: string,
    limit: number = 10
  ) {
    const normalized = query ? query.trim().toLowerCase() : null;

    const where: any = {
      deletedAt: null,
    };

    if (normalized) {
      where.OR = [
        {
          content: { contains: normalized, mode: "insensitive" },
        },
        {
          hashtags: {
            some: {
              hashtag: {
                name: { contains: normalized, mode: "insensitive" },
              },
            },
          },
        },
        {
          postedFor: {
            OR: [
              { name: { contains: normalized, mode: "insensitive" } },
              { displayName: { contains: normalized, mode: "insensitive" } },
            ],
          },
        },
      ];
    }
    const posts = await prisma.post.findMany({
      where,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            createdAt: true,
          },
        },
        postedFor: true,
        images: true,
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
            postShares: {
              where: {
                viewed: true,
              },
            },
          },
        },
        likes: {
          where: {
            OR: [
              entityType === EntityType.USER
                ? { userId: entityId }
                : { companyId: entityId },
            ],
          },
          select: {
            id: true,
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
                createdAt: true,
              },
            },
            images: true,
          },
        },
      },
    });

    let nextCursor = null;
    if (posts.length > limit) {
      nextCursor = posts[limit].id;
      posts.pop();
    }
    const shareCounts = await this.getViewedShareCounts(posts.map((p) => p.id));
    // ✅ Return posts directly with counts
    const postsWithCounts = posts.map((post) => ({
      ...post,
      likesCount: post._count.likes,
      commentsCount: post._count.comments,
      repostsCount: post._count.repost,
      liked: post.likes.length > 0,
      originalPost: post.originalPost,
      shareCount: shareCounts.get(post.id) ?? 0,
    }));

    return {
      posts: postsWithCounts,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async postsOlderThanDeleteWindow(olderThanDate: Date) {
    const trashedPosts = await prisma.post.findMany({
      where: {
        deletedAt: {
          not: null,
          lte: olderThanDate,
        },
      },
      orderBy: {
        deletedAt: "asc",
      },
      include: {
        images: true,
      },
    });
    return trashedPosts;
  }
  async post(entityId: string, entityType: EntityType, slug: string) {
    const post = await prisma.post.findUnique({
      where: { slug },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            createdAt: true,
            status: true,
            location: true,
            verified: true,
            followers: {
              where: entityType === EntityType.USER
                ? { followerUserId: entityId }
                : { followerCompanyId: entityId },
              select: { id: true },
            }
          },
        },
        images: true,
        postedFor: {
          select: {
            id: true,
            name: true,
            displayName: true,
            logo: true,
            verified: true,
            status: true,
            location: true,
            followers: {
              where: entityType === EntityType.USER
                ? { followerUserId: entityId }
                : { followerCompanyId: entityId },
              select: { id: true },
            }
          }
        },
        _count: {
          select: {
            likes: {
              where: {
                status: LikeStatus.LIKED,
              },
            },
            comments: true,
            repost: true,
            postShares: true
          },
        },
        originalPost: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                bio: true,
                verified: true,
                location: true,
                status: true,
              },
            },
            images: true,
            postedFor: true,
          },
        },
        likes: {
          where:
            entityType === EntityType.USER
              ? { userId: entityId, status: LikeStatus.LIKED }
              : { companyId: entityId, status: LikeStatus.LIKED },
          select: {
            id: true,
          },
        },
      },
    });

    return post;
  }
  async createPost({
    content: content,
    visibility: visibility,
    temporaryMedia,
    authorId: authorId,
    slug: slug,
    companyId: companyId,
    tx,
    location: location,
  }: any) {
    const hasImages = (temporaryMedia || []).length > 0;
    const post = await (tx || prisma).post.create({
      data: {
        content,
        slug,
        visibility,
        location,
        processed: !hasImages,
        author: {
          connect: { id: authorId },
        },
        postedFor: companyId ? { connect: { id: companyId } } : undefined,
        images: {
          create: (temporaryMedia || []).map(
            (item: { order: number; path: string; preview?: string }) => ({
              temporaryUrl: item.path,
              preview: item.preview ?? null,
              status: PostMediaStatus.PROCESSING,
              order: item.order,
            })
          ),
        },
      },
      include: {
        author: true,
        postedFor: true,
        hashtags: true,
        images: {
          orderBy: {
            order: "asc",
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
            repost: true,
          },
        },
      },
    });
    return post;
  }
  async findPostById(postId: string) {
    return prisma.post.findUnique({
      where: { id: postId },
      include: { author: true, postedFor: true },
    });
  }
  async getPostOwner(postId: string) {
    return prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true, postedForId: true },
    });
  }
  async findPostWithHashTags(postId: string) {
    return await prisma.post.findUnique({
      where: { id: postId },
      include: {
        hashtags: {
          include: {
            hashtag: true,
          },
        },
      },
    });
  }
  async findLike(postId: string, actorId: string, actorType: EntityType) {
    if (actorType === EntityType.COMPANY) {
      return prisma.like.findFirst({
        where: {
          postId,
          companyId: actorId,
          userId: null,
        },
      });
    }
    return prisma.like.findFirst({
      where: {
        postId,
        userId: actorId,
        companyId: null,
      },
    });
  }
  async deleteLike(likeId: string) {
    return prisma.like.delete({ where: { id: likeId } });
  }
  async likeCount(postId: string) {
    return prisma.like.count({ where: { postId, status: LikeStatus.LIKED } });
  }
  async createLike(postId: string, actorId: string, actorType: EntityType) {
    const data: any = {
      post: { connect: { id: postId } },
    };
    if (actorType === EntityType.USER) {
      data.user = { connect: { id: actorId } };
    } else if (actorType === EntityType.COMPANY) {
      data.company = { connect: { id: actorId } };
    }
    return prisma.like.create({ data });
  }
  async findCommentById(commentId: string) {
    return prisma.comment.findUnique(
      {
        where:
          { id: commentId },
        include:
        {
          authorUser: {
            select: {
              username: true
            }
          },
          authorCompany: {
            select: {
              displayName: true
            }
          },
          post: {
            select: {
              slug: true
            }
          }
        }
      });
  }
  async findCommentByIdWithEngagement(commentId: string) {
    return prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        authorUser: true,
        authorCompany: true,
        media: true,
        commentLikes: true,
      },
    });
  }
  async createComment({
    postId,
    content,
    parentId,
    actorId,
    actorType,
    processedImages,
  }: any) {
    const comment = await prisma.comment.create({
      data: {
        content,
        post: { connect: { id: postId } },
        authorUser:
          actorType === EntityType.USER
            ? { connect: { id: actorId } }
            : undefined,
        authorCompany:
          actorType === EntityType.COMPANY
            ? { connect: { id: actorId } }
            : undefined,
        parent: parentId ? { connect: { id: parentId } } : undefined,
        media: {
          create: processedImages.map((image: ProcessedCommentImageUrls) => ({
            order: image.order,
            originalUrl: image.urls.original,
            preview: image.urls.preview,
          })),
        },
      },
      include: {
        authorUser: true,
        authorCompany: true,
        parent: true,
        media: true,
      },
    });
    return comment;
  }
  async getPostComments(
    postId: string,
    cursor: string | undefined,
    limit: number
  ) {
    return await prisma.comment.findMany({
      where: { postId, parentId: null },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],  
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      include: {
        authorUser: true,   
        authorCompany: true,
        replies: false,
        media: true,
        commentLikes: true,
      },
    });
  }
  async countCommentReplies(id: string) {
    return await prisma.comment.count({
      where: { parentId: id },
    });
  }
  async getCommentReplies(commentId: any, cursor: any, limit: any) {
    return await prisma.comment.findMany({
      where: { parentId: commentId },
      orderBy: [
        { createdAt: "asc" },
        { id: "asc" }
      ],
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      include: {
        authorUser: true,
        authorCompany: true,
        replies: false,
        media: true,
        commentLikes: true,
      },
    });
  }
}
function subMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() - minutes * 60 * 1000);
}

