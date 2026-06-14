import { EntityType, UserVerificationStatus } from "../../common/enums/entity-type.enum";
import { pubsub } from "../../common/pubsub";
import { FOLLOW_UPDATED } from "./follow.constants";
import { FollowService } from "./follow.service";
import { withFilter } from "graphql-subscriptions";
import { UserService } from "../user/user.service";
import { cacheVerifiedIdentity, getVerifiedIdentityFromCache } from "../../common/redis/redisCache";

const followService = new FollowService();
const userService = new UserService();
export const followResolvers = {
  Query: {
    entityFollowers: async (
      _: any,
      { verified, entityId, entityType, cursor, limit }: any,
      { user, session, req }: any
    ) => {
      const guestId = req.cookies?.guestId || null;
      const viewerId = user
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session.activeCompanyId
          : user.id
        : guestId;
      const viewerType = user
        ? session?.activeProfile === "COMPANY"
        ? EntityType.COMPANY : EntityType.USER : EntityType.GUEST;

      return await followService.entityFollowers(
        entityId ? entityId : viewerId,
        entityType ? entityType : viewerType,
        cursor,
        limit,
        verified,
        viewerId,
        viewerType
      );
    },
    entityFollowings: async (
      _: any,
      { entityId, entityType, cursor, limit }: any,
      { user, session , req}: any
    ) => {
      const viewerId = user 
        ? session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session.activeCompanyId
          : user.id
        : req.cookies?.guestId;
      const viewerType =
        user ? session?.activeProfile === "COMPANY" ? EntityType.COMPANY : EntityType.USER : EntityType.GUEST;

      return await followService.entityFollowings(
        entityId ? entityId : viewerId,
        entityType ? entityType : viewerType,
        cursor,
        limit,
        viewerId,
        viewerType
      );
    },
    followSuggestions: async (
      _: any,
      { limit }: { limit: number },
      { user }: any
    ) => {
      return await followService.followSuggestions(user?.id || null, limit);
    },
  },

  Mutation: {
    toggleFollow: async (
      _: any,
      { targetId, targetType }: { targetId: string; targetType: EntityType },
      ctx: { req: Request; res: Response; user: any; session: any }
    ) => {
      const { session, user } = ctx;
      const followerType =
        session.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      const followerId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      const { isFollowing } = await followService.toggleFollow(
        followerId,
        followerType,
        targetId,
        targetType
      );
      //   // push to trending service on follow and unfollow
      //   await trendingService.updateTrend(
      //     followRecord,
      //     "follower",
      //     isFollowing ? "increment" : "decrement"
      //   );
      return {
        isFollowing,
      };
    },
  },
  Subscription: {
    followUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(FOLLOW_UPDATED),
        (payload, variables) => {
          const { entityId } = variables;

          return (
            entityId === payload.followUpdated.follower.id ||
            entityId === payload.followUpdated.following.id
          );
        }
      ),
      resolve: (payload: any, variables: { entityId: string }) => {
        const { entityId } = variables;

        if (entityId === payload.followUpdated.follower.id) {
          return payload.followUpdated.follower;
        }
        if (entityId === payload.followUpdated.following.id) {
          return payload.followUpdated.following;
        }
        return null;
      },
    },
  },
  FollowUpdate: {
    __resolveType(obj: any) {
      if (obj && (obj as any).__typename) return (obj as any).__typename;

      if (obj && typeof obj === "object") {
        if (obj.isFollowing !== undefined || obj.followingCount !== undefined)
          return "FollowerView";
        if (obj.followerCount !== undefined) return "FollowingView";
      }

      return null;
    },
  },
  FollowSuggestion: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  UserFollowEdge: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  CompanyFollowEdge: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },


};
