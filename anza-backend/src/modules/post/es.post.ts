import { EntityStatus, EntityType } from "../../common/enums/entity-type.enum";
import {
  POST_ENGAGEMENT_WEIGHTS,
  PostEngagementAction,
} from "../../domain/post-engagement.weights.ts/engagement";
import { BaseElasticRepository } from "../../shared/core/base.repository";
import { elasticClient } from "../../shared/core/elastic.client";
import { buildPersonalizedFeedQuery, buildPostSearchQuery, buildSearchParams } from "./es.query";
import { getViewedPostIds } from "./post.helper";

export interface PostDocument {
  id: string;
  content: string;
  slug: string;
  createdAt: string;
  deletedAt?: string | null;
  processed: boolean;
  author: {
    id: string;
    username: string;
    name: string;
    verified: boolean;
    profileImage?: string;
    status: string;
  };
  postedFor?: {
    id: string;
    name: string;
    displayName?: string;
    verified: boolean;
    logo?: string;
    status: string;
  };
  engagementScore: number;
  hashtags: string[];
  counts: {
    likes: number;
    comments: number;
    reposts: number;
    shares: number;
  };
  hasMedia: boolean;
  mediaTypes?: string[];
  language?: string;
  visibility?: string;
  search: {
    content: string;
    author: string;
    hashtags: string[];
  };
}
export interface InterestsMap {
  userScores: Record<string, number>;
  tagScores: Record<string, number>;
  companyScores: Record<string, number>;
}

export class PostsElasticRepository extends BaseElasticRepository<PostDocument> {

  
  constructor() {
    super(elasticClient, "posts");
  } 
  async updateAuthorStatusInPosts(userId: string, status: EntityStatus) {
    const query = {
      index: this.index,
      refresh: true,
      body: {
        script: {
          source: `
            if (ctx._source.author != null) {
              ctx._source.author.status = params.status;
            }
          `,
          params: {
            status,
          },
        },
        query: {
          term: {
            "author.id": userId,
          },
        },
      },
    }
    await this.updateByQuery(query);
  }
  async searchPosts(term: string, limit = 10, cursor?: { createdAt: any; id: string } | null, followingIds?: string[], viewerEntityId?: string | null) {
    const query = buildPostSearchQuery(term, followingIds ?? [], viewerEntityId);
    return this.search(query, limit, cursor);
  }

  private mapPostToElasticDocument(postFromDb: any): PostDocument {
    const hashtagRows = postFromDb.hashtags ?? [];
    return {
      id: postFromDb.id,
      content: postFromDb.content,
      slug: postFromDb.slug,
      createdAt: postFromDb.createdAt.toISOString(),
      deletedAt: postFromDb.deletedAt?.toISOString() || null,
      processed: postFromDb.processed,
      author: {
        id: postFromDb.author.id,
        username: postFromDb.author.username,
        name: postFromDb.author.name,
        verified: postFromDb.author.verified,
        profileImage: postFromDb.author.profileImage,
        status: postFromDb.author.status,
      },
      engagementScore: postFromDb.engagementScore || 0,
      postedFor: postFromDb.postedFor
        ? {
          id: postFromDb.postedFor.id,
          name: postFromDb.postedFor.name,
          displayName: postFromDb.postedFor.displayName,
          verified: postFromDb.postedFor.verified,
          logo: postFromDb.postedFor.logo,
          status: postFromDb.postedFor.status,
        }
        : undefined,
      hashtags: hashtagRows.map((h: any) => ({
        id: h.hashtag?.id ?? h.id,
        name: h.hashtag?.name ?? h.name,
      })) as unknown as PostDocument["hashtags"],
      counts: {
        likes: postFromDb._count.likes,
        comments: postFromDb._count.comments,
        reposts: postFromDb._count.repost,
        shares:
          postFromDb.viewedShareCount ??
          postFromDb._count?.postShares ??
          0,
      },
      hasMedia: (postFromDb.images?.length ?? 0) > 0,
      language: postFromDb.language,
      visibility: postFromDb.visibility,
      search: {
        content: postFromDb.content,
        author: postFromDb.author.username,
        hashtags: hashtagRows.map((h: any) => h.hashtag?.name ?? h.name),
      },
    };
  }

  async indexPostToES(postFromDb: any) {
    const postDoc = this.mapPostToElasticDocument(postFromDb);
    return this.indexDocument(postDoc.id, postDoc);
  }


  async updatePostInES(postFromDb: any) {
    const postDoc = this.mapPostToElasticDocument(postFromDb);
    return this.client.index({
      index: this.index,
      id: postDoc.id,
      document: postDoc,
      refresh: false,
    });
  }

  async updateEngagementScoreInES(postId: string, action: PostEngagementAction) {
    const scriptParts: string[] = [];
    const params: Record<string, any> = { delta: 0 };

    switch (action) {
      case "UNLIKE":
        scriptParts.push("ctx._source.counts.likes -= 1");
        params.delta = POST_ENGAGEMENT_WEIGHTS.UNLIKE;
        break;

      case "LIKE":
        scriptParts.push("ctx._source.counts.likes += 1");
        params.delta = POST_ENGAGEMENT_WEIGHTS.LIKE;
        break;

      case "COMMENT":
        scriptParts.push("ctx._source.counts.comments += 1");
        params.delta = POST_ENGAGEMENT_WEIGHTS.COMMENT;
        break;

      case "REPOST":
        scriptParts.push("ctx._source.counts.reposts += 1");
        params.delta = POST_ENGAGEMENT_WEIGHTS.REPOST;
        break;
      case "SHARE":
        scriptParts.push("ctx._source.counts.shares += 1");
        params.delta = POST_ENGAGEMENT_WEIGHTS.SHARE;
        break;

      default:
        return;
    }

    scriptParts.push("ctx._source.engagementScore += params.delta");

    await elasticClient.update({
      index: "posts",
      id: postId,
      script: {
        source: scriptParts.join("; "),
        params,
      },
    });
  }
  async getPersonalizedFeed(
    limit: number,
    interests: InterestsMap,
    followingUserIds: string[],
    followingCompanyIds: string[],
    blockedEntityIds: string[],
    viewerEntityId: string,
    viewerEntityType: EntityType,
    cursor: string | null
  ) {
    try {
      const viewedPostIds = await getViewedPostIds(viewerEntityId);
      console.log('viewedPostIds', viewedPostIds);
      const query = buildPersonalizedFeedQuery(
        interests,
        followingUserIds,
        followingCompanyIds,
        blockedEntityIds,
        viewedPostIds,
      );

      const collectedHits: any[] = [];
      const returnedIds = new Set<string>();

      const decodedCursor = cursor
        ? JSON.parse(Buffer.from(cursor, "base64").toString())
        : null;

      const firstParams = buildSearchParams(query, limit + 1, decodedCursor);
      const firstResponse = await elasticClient.search(firstParams);

      console.log("ES - firstResponse hits:", firstResponse.hits?.hits.length);
      let hits = (firstResponse.hits?.hits || []).filter(
        (h: any) => !h._source?.deletedAt
      );

      if (hits.length > limit) hits = hits.slice(0, limit);

      for (const hit of hits) {
        const id = (hit as any)._source?.id ?? (hit as any)._id;
        if (id) {
          collectedHits.push(hit);
          returnedIds.add(id);
        }
      }


      if (collectedHits.length < limit) {
        const remaining = limit - collectedHits.length;
        console.log(`Need ${remaining} more posts to reach limit ${limit}`);

        const broaderQuery = buildPersonalizedFeedQuery(
          interests,
          followingUserIds,
          followingCompanyIds,
          blockedEntityIds, 
          [],
        );

        const broaderParams = buildSearchParams(broaderQuery, remaining + 10, undefined);
        const broaderResponse = await elasticClient.search(broaderParams);

        const broaderHits = (broaderResponse.hits?.hits || [])
          .filter((h: any) => {
            const id = h._source?.id ?? h._id;
            return id && !h._source?.deletedAt && !returnedIds.has(id);
          })
          .slice(0, remaining);

        console.log(`Broader search found ${broaderHits.length} additional posts`);

        for (const hit of broaderHits) {
          const id = (hit as any)._source?.id ?? (hit as any)._id;
          if (id) {
            collectedHits.push(hit);
            returnedIds.add(id);
          }
        }
      }
      let nextCursor: string | null = null;
      let hasMore = true;

      if (collectedHits.length > 0) {
        const lastHit = collectedHits[collectedHits.length - 1] as any;
        const sort = lastHit.sort;
        const lastId = lastHit._source?.id ?? lastHit._id;

        if (sort && sort.length >= 3 && lastId) {
          nextCursor = Buffer.from(
            JSON.stringify({
              score: sort[0],
              createdAt: sort[1],
              id: sort[2] ?? lastId,
            })
          ).toString("base64");
        } else if (lastId) {
          nextCursor = Buffer.from(
            JSON.stringify({
              score: lastHit._score ?? 0,
              createdAt: lastHit._source?.createdAt ?? "",
              id: lastId,
            })
          ).toString("base64");
        }
      }

      return {
        postIds: collectedHits.map((h: any) => h._source?.id ?? h._id).filter(Boolean),
        nextCursor,
        hasMore,
        total: firstResponse.hits?.total ?? 0,
      };
    } catch (error) {
      console.error("getPersonalizedFeed error:", error);
      return { postIds: [], nextCursor: null, hasMore: false, total: 0 };
    }
  }
  async setPostDeleteAtInES(postId: string, deletedAt?: Date | null) {
    const doc: any = {};

    if (deletedAt) {
      doc.deletedAt = deletedAt.toISOString();
    } else {
      doc.deletedAt = null;
    }
    await this.client.update({
      index: this.index,
      id: postId,
      doc,
    });
  }
  async setPostProcessedInES(postId: string, processed: boolean) {
    const exists = await this.client.exists({ index: this.index, id: postId });
    if (!exists) return;
    await elasticClient.update({
      index: "posts",
      id: postId,
      script: {
        source: `ctx._source.processed = ${processed}`,
      },
    });
  }
  async deletePostPermanentlyFromES(postId: string) {
    const exists = await this.client.exists({ index: this.index, id: postId });
    if (!exists) return;
    await this.client.delete({
      index: this.index,
      id: postId,
    });
  }
  addPostFieldsToES(fieldName: string, mapping: any) {
    if (!fieldName || !mapping) throw new Error("fieldName and mapping are required");
    return this.addFieldToIndex(fieldName, mapping);
  }
}
