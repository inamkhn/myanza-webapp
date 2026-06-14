import { ScoreEntityType } from "@prisma/client";
import { PostRepository } from "../../modules/post/post.repository";
import { prisma } from "../../prisma";
import { applyAuthorScore } from "../../shared/core/score.utils";
import { EntityType } from "../../common/enums/entity-type.enum";
import { actionWeights } from "../../domain/interest-score.weight.ts/score.weight";
import { PostEngagementService } from "../../domain/post-engagement.weights.ts/post-engagement.services";

export class InterestScoreJob {
  private postEngagementService = new PostEngagementService();
  constructor(private postRepo: PostRepository) {}
  async handle({
    actorId,
    actorType,
    targetId,
    targetType,
    actionType,
    viewDurationMs,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    actionType: keyof typeof actionWeights;
    viewDurationMs: number;
    [key: string]: any;
  }) {
    const key = {
      actorId_actorType_targetId_targetType: {
        actorId,
        actorType,
        targetId,
        targetType,
      },
    };
    let weight: number = actionWeights[actionType];

    if (weight === undefined) {
      throw new Error(`❌ Unknown action type: ${actionType}`);
    }
    if (actionType === "POST_UNLIKED") {
      const existing = await prisma.interestScore.findUnique({ where: key });
      const likedBefore = existing?.score && existing.score >= 2;

      // Main penalty for author (User or Company)
      weight = likedBefore ? -2 : -1;
      if (extras.postId) {
        const postWithHashTags = await this.postRepo.findPostWithHashTags(
          extras.postId
        );
        if (postWithHashTags?.hashtags?.length) {
          // Tag penalty should be smaller than author penalty
          const tagPenalty = likedBefore ? -1 : -0.5;

          for (const tag of postWithHashTags.hashtags) {
            const tagKey = {
              actorId_actorType_targetId_targetType: {
                actorId,
                actorType,
                targetId: tag.hashtag.id,
                targetType: ScoreEntityType.TAG,
              },
            };

            await applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: tagPenalty,
              key: tagKey,
            });
          }
        }
      }
      // Skip Elasticsearch update since it's already handled directly in toggleLikePost
      await this.postEngagementService.apply(extras.postId, "UNLIKE", true);
    }
    if (actionType === "POST_LIKED") {
      if (extras.postId) {
        const postWithHashTags = await this.postRepo.findPostWithHashTags(
          extras.postId
        );
        if (
          postWithHashTags &&
          postWithHashTags.hashtags &&
          postWithHashTags.hashtags.length > 0
        ) {
          for (const tag of postWithHashTags.hashtags) {
            const tagKey = {
              actorId_actorType_targetId_targetType: {
                actorId,
                actorType,
                targetId: tag.hashtag.id,
                targetType: EntityType.TAG,
              },
            };
            await applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: 1,
              key: tagKey,
            });
          }
        }
      }
      await this.postEngagementService.apply(extras.postId, "LIKE", true);
    }
    if (actionType === "POST_SHARED") {
      await this.postEngagementService.apply(extras.postId, "SHARE");
    }
    if (actionType === "COMMENTED_ON_COMMENT") {
      console.log("commentedOnComment", extras.commentId);
      await this.postEngagementService.apply(extras.postId, "COMMENT");
    }
    if (actionType === "COMMENTED_ON_POST") {
      if (extras.postId) {
        const postWithHashTags = await this.postRepo.findPostWithHashTags(
          extras.postId
        );

        const hashtags = postWithHashTags?.hashtags;

        if (hashtags?.length) {
          for (const tag of hashtags) {
            const tagKey = {
              actorId_actorType_targetId_targetType: {
                actorId,
                actorType,
                targetId: tag.hashtag.id,
                targetType: EntityType.TAG,
              },
            };

            await applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: actionWeights.TAGS_ON_POST,
              key: tagKey,
            });
          }
        }
      }
      await this.postEngagementService.apply(extras.postId, "COMMENT");
    }
    if (actionType === "NOT_INTERESTED") {
      if (extras.postId) {
        const postWithHashTags = await this.postRepo.findPostWithHashTags(
          extras.postId
        );
        if (postWithHashTags?.hashtags?.length) {
          for (const tag of postWithHashTags.hashtags) {
            const tagKey = {
              actorId_actorType_targetId_targetType: {
                actorId,
                actorType,
                targetId: tag.hashtag.id,
                targetType: ScoreEntityType.TAG,
              },
            };

            await applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: -2,
              key: tagKey,
            });
          }
        }
      }
    }
    if (actionType === "POST_REPORTED") {
      if (extras.postId) {
        const postWithHashTags = await this.postRepo.findPostWithHashTags(
          extras.postId
        );
        if (postWithHashTags?.hashtags?.length) {
          for (const tag of postWithHashTags.hashtags) {
            const tagKey = {
              actorId_actorType_targetId_targetType: {
                actorId,
                actorType,
                targetId: tag.hashtag.id,
                targetType: ScoreEntityType.TAG,
              },
            };

            await applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: -1,
              key: tagKey,
            });
          }
        }
      }
    }
    if (actionType === "POST_REPOSTED" && extras.postId) {
      const postWithHashTags = await this.postRepo.findPostWithHashTags(
        extras.postId
      );
      if (postWithHashTags?.hashtags?.length) {
        await Promise.all(
          postWithHashTags.hashtags.map((tag) =>
            applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight: 1,
              key: {
                actorId_actorType_targetId_targetType: {
                  actorId,
                  actorType,
                  targetId: tag.hashtag.id,
                  targetType: EntityType.TAG,
                },
              },
            })
          )
        );
      }
      try {
        if (extras.parentPostId) {
          await this.postEngagementService.apply(extras.parentPostId, "REPOST");
        }
      } catch (err) {
        console.error("Error applying repost engagement:", err);
      }
    }
    if (
      (actionType === "POST_SAVED" || actionType === "POST_UNSAVED") &&
      extras.postId
    ) {
      const postWithHashTags = await this.postRepo.findPostWithHashTags(
        extras.postId
      );
    
      if (postWithHashTags?.hashtags?.length) {
        const weight = actionType === "POST_SAVED" ? 1 : -1;
    
        await Promise.all(
          postWithHashTags.hashtags.map((tag) =>
            applyAuthorScore({
              actorId,
              actorType,
              targetId: tag.id,
              targetType: EntityType.TAG,
              weight,
              key: {
                actorId_actorType_targetId_targetType: {
                  actorId,
                  actorType,
                  targetId: tag.hashtag.id,
                  targetType: EntityType.TAG,
                },
              },
            })
          )
        );
      }
    }
    await applyAuthorScore({
      actorId,
      actorType,
      targetId,
      targetType,
      weight,
      key,
    });
  }
}
