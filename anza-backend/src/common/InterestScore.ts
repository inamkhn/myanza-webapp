import { actionWeights } from "../domain/interest-score.weight.ts/score.weight";
import { interestScoreQueue } from "../jobs/worker";
import { PostRepository } from "../modules/post/post.repository";
import { EntityType } from "./enums/entity-type.enum";

const postRepository = new PostRepository();
export class InterestScore {
  async postLiked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_LIKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postUnliked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_UNLIKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async commentedOnComment({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "COMMENTED_ON_COMMENT";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async commentedOnPost({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: "USER" | "COMPANY" | "TAG";
    targetId: string;
    targetType: "USER" | "COMPANY" | "TAG";
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "COMMENTED_ON_POST";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async entityBlocked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_BLOCKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async entityUnblocked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_UNBLOCKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postReposted({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_REPOSTED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async entityFollowed({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_FOLLOWED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }

  async entityUnfollowed({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_UNFOLLOWED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async commentLiked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "COMMENT_LIKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async commentUnliked({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "COMMENT_UNLIKED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postNotInterested({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "NOT_INTERESTED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async entityVisited({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_VISITED";

    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postSaved({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_SAVED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postUnsaved({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_UNSAVED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async topicFollowed({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "TOPIC_FOLLOWED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async topicUnfollowed({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "TOPIC_UNFOLLOWED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async postReported({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_REPORTED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async entityReported({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "ENTITY_REPORTED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }

  async postShared({
    actorId,
    actorType,
    targetId,
    targetType,
    viewDurationMs = 0,
    extras = {},
  }: {
    actorId: string;
    actorType: EntityType;
    targetId: string;
    targetType: EntityType;
    viewDurationMs?: number;
    extras?: Record<string, any>;
  }) {
    const actionType: keyof typeof actionWeights = "POST_SHARED";
    interestScoreQueue.add("interest-score-queue", {
      actorId,
      actorType,
      targetId,
      targetType,
      actionType,
      viewDurationMs,
      extras,
    });
  }
  async getInterestScores(entityId: string, entityType: EntityType) {
    const scores = await postRepository.getInterestScores(entityId, entityType);
    const userScores: Record<string, number> = {};
    const tagScores: Record<string, number> = {};
    const companyScores: Record<string, number> = {};

    for (const s of scores) {
      if (s.targetType === "USER") userScores[s.targetId] = s.score;
      else if (s.targetType === "TAG") tagScores[s.targetId] = s.score;
      else if (s.targetType === "COMPANY") companyScores[s.targetId] = s.score;
    }

    return { userScores, tagScores, companyScores };
  }
}
