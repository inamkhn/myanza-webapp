import { TopicRepository } from "./topic.repository";
import { trendingTopic } from "../../services/trending/trendingTopics";
import { GraphQLError } from "graphql";
import { EntityType } from "../../common/enums/entity-type.enum";
import { InterestScore } from "../../common/InterestScore";

const interestScore = new InterestScore();
export class TopicService {
  async searchTopic(
    entityId: string,
    entityType: EntityType,
    query: string | null,
    cursor: string | null,
    limit: number
  ) {
    const cleanQueryForTopics = query ? query.replace(/^#/, "").replace(/^@/, "") : null;
    const topics = await this.topicRepository.searchTopic(
      entityId,
      entityType,
      cleanQueryForTopics,
      cursor,
      limit
    );

    const hasMore = topics.length > limit;
    const topicsToReturn = hasMore ? topics.slice(0, limit) : topics;

    const formattedTopics = topicsToReturn.map((topic) => ({
      id: topic.id,
      topic: topic.name,
      followers: topic._count?.hashtagFollowers || 0,
      isFollowing:
        entityType === EntityType.GUEST
          ? false
          : topic.hashtagFollowers?.length > 0 || false,
    }));

    return {
      topics: formattedTopics,
      nextCursor:
        hasMore && topicsToReturn.length > 0
          ? topicsToReturn[topicsToReturn.length - 1].id
          : null,
      hasMore: hasMore,
    };
  }
  private topicRepository = new TopicRepository();
  async getTrendingTopics(
    userId: string | null,
    guestId: string | null,
    limit?: number
  ) {
    try {
      const trendingTopics = await trendingTopic.getTopTopics(userId, limit);
      return trendingTopics;
    } catch (error) {
      console.log("error getting trending topics", error);
    }
  }

  async toggleTopicFollow(
    entityId: string,
    entityType: EntityType,
    topic: string
  ) {
    try {
      let following: boolean = false;
      const topicExist = await this.topicRepository.findTopicByName(topic);
      if (!topicExist) {
        throw new GraphQLError("Topic not found", {
          extensions: { code: "BAD_REQUEST" },
        });
      }
      // check if user is already following the topic
      const isFollowing = await this.topicRepository.checkIfTopicFollowed(
        entityId,
        entityType,
        topicExist.id
      );
      if (!isFollowing) {
        await this.topicRepository.followTopic({
          entityId,
          entityType,
          topicId: topicExist.id,
        });
        following = true;
        // update trending topics
        await trendingTopic.updateTopicTrend([topicExist], "follow", entityId);
      } else {
        await this.topicRepository.unfollowTopic({
          entityId,
          entityType,
          topicId: topicExist.id,
        });
        // update trending topics
        await trendingTopic.updateTopicTrend(
          [topicExist],
          "unfollow",
          entityId
        );
      }
      if (following) {
        await interestScore.topicFollowed({
          actorId: entityId,
          actorType: entityType,
          targetId: topicExist.id,
          targetType: EntityType.TAG,
          extras: {},
        });
      } else {
        await interestScore.topicUnfollowed({
          actorId: entityId,
          actorType: entityType,
          targetId: topicExist.id,
          targetType: EntityType.TAG,
          extras: {},
        });
      }
      return {
        message: `Topic ${following ? "followed" : "unfollowed"} successfully`,
        following,
        topic: topic,
      };
    } catch (error) {
      console.log("error following topic", error);
    }
  }
  async calculateTopicFollowers(topicId: string) {
    return await this.topicRepository.calculateTopicFollowers(topicId);
  }

  async followedTopics(
    entityId: string,
    entityType: EntityType,
    cursor: string,
    limit: number,
  ) {
    const followedTopics = await this.topicRepository.followedTopics(
      entityId,
      entityType,
      cursor,
      limit,
    );
    const formattedTopics = followedTopics.map((topic) => {
      return {
        id: topic.hashtag.id,
        topic: topic.hashtag.name,
        followers: topic.hashtag._count?.hashtagFollowers || 0,
        isFollowing:
          entityType === EntityType.GUEST
            ? false
            : (topic.hashtag.hashtagFollowers?.length || 0) > 0,
      };
    });
    const hasMore = followedTopics.length === limit + 1;
    const topicsToReturn = formattedTopics.slice(0, limit);

    return {
      topics: topicsToReturn,
      nextCursor: hasMore ? followedTopics[limit].id : null,
      hasMore: followedTopics.length === limit + 1,
    };
  }
}
