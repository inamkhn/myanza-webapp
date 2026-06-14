import { EntityType } from "../../common/enums/entity-type.enum";
import { TopicService } from "./topic.service";

const topicService = new TopicService();

export const topicResolvers = {
  Query: {
    trendingTopics: async (_: any, { limit }: any, { user, req }: any) => {
      const guestId = req.cookies?.guestId || null;
      const userId = user ? user.id : null;
      return await topicService.getTrendingTopics(userId, guestId, limit);
    },
    followedTopics: async (
      _: any,
      { cursor, limit }: any,
      { user, session }: any
    ) => {
      const viewerId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session.activeCompanyId
          : user.id;
      const viewerType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;

      return await topicService.followedTopics(
        viewerId,
        viewerType,
        cursor,
        limit,
      );
    },
    searchTopic: async (
      _: any,
      { query, cursor, limit }: any,
      { user, req, session }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const entityId = user ? 
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
        : guestId;
      const entityType = user
        ? session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
        : EntityType.GUEST;
      return await topicService.searchTopic(entityId, entityType, query, cursor, limit);
    },
  },
  Mutation: {
    toggleTopicFollow: async (_: any, { topic }: any, { user, req, session }: any) => {
      const entityId = 
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER
      return await topicService.toggleTopicFollow(entityId, entityType, topic);
    },
  },
  Subscription: {},
};
