import { trendingService } from "../../services/trending/trendingService";
import { AuthService } from "../auth/auth.service";
import { CompanyService } from "../company/company.service";
import { UserService } from "./user.service";
import { GraphQLError } from "graphql";
import {
  EntityType,
  ProfileVisibility,
  UserVerificationStatus,
} from "../../common/enums/entity-type.enum";
import { InterestScore } from "../../common/InterestScore";
import {
  cacheVerifiedIdentity,
  getVerifiedIdentityFromCache,
} from "../../common/redis/redisCache";
import { DEFAULT_LIMIT, MAX_LIMIT } from "./user.constant";

const userService = new UserService();
const authService = new AuthService();
const companyService = new CompanyService();
const interestScoreService = new InterestScore();

export const userResolvers = {
  Query: {
    getUsers: () => userService.getUsers(),
    getEntity: async (
      _: any,
      args: { searchKey: string; entityType: EntityType },
      { user, session, req }: any,
    ) => {
      let viewerId: string | null = null;
      let viewerType: EntityType | null = null;

      if (user) {
        viewerType =
          session?.activeProfile === "COMPANY"
            ? EntityType.COMPANY
            : EntityType.USER;
        viewerId =
          session?.activeProfile === "COMPANY"
            ? session?.activeCompanyId
            : user.id;
      } else {
        const guestId = req?.cookies?.guestId || null;
        if (guestId) {
          viewerId = guestId;
          viewerType = EntityType.GUEST;
        }
      }

      if (user) {
        await trendingService.updateTrend(user, "profileView");
      }

      const profile = await userService.getEntity(
        viewerId,
        args.searchKey,
        args.entityType,
        viewerType,
      );
      if (profile && !("entityUnavailable" in profile) && profile?.id) {
        if (viewerId && viewerType) {
          const targetId = profile.id;
          const targetType = args.entityType;

          try {
            await interestScoreService.entityVisited({
              actorId: viewerId,
              actorType: viewerType,
              targetId: targetId,
              targetType: targetType,
            });
          } catch (error) {
            console.error("Failed to calculate InterScore:", error);
          }
        }
      }

      return profile;
    },
    searchUsers: async (
      _: any,
      { query, cursor, limit = DEFAULT_LIMIT }: any,
      { user, req, session }: any,
    ) => {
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

      const safeLimit =
        typeof limit === "number"
          ? Math.min(Math.max(limit, 1), MAX_LIMIT)
          : DEFAULT_LIMIT;
      return userService.searchUsers(
        entityId,
        entityType,
        query,
        cursor,
        safeLimit,
      );
    },
    blockedEntitiesCount: async (_: any, __: any, { user, session }: any) => {
      const entityType =
        session.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      const entityId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      return await userService.blockedEntitiesCount(entityId, entityType);
    },
    blockedEntities: async (
      _: any,
      { cursor, limit = DEFAULT_LIMIT }: any,
      { user, session }: any,
    ) => {
      const entityType =
        session.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      const entityId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      return await userService.blockedEntities(
        entityId,
        entityType,
        cursor,
        limit,
      );
    },
  },

  Mutation: {
    setProfileVisibility: async (
      _: any,
      { visibility }: { visibility: ProfileVisibility },
      { user }: any,
    ) => {
      return await userService.setProfileVisibility(user.id, visibility);
    },
    updateUserProfile: async (
      _: any,
      {
        profileImage,
        profileCropX,
        profileCropY,
        profileCropWidth,
        profileCropHeight,
        name,
        bio,
        location,
        website,
      }: any,
      { user }: any,
    ) => {
      return await userService.updateUserProfile(user.id, {
        profileImage,
        profileCropX,
        profileCropY,
        profileCropWidth,
        profileCropHeight,
        name,
        bio,
        location,
        website,
      });
    },
    updateCoverImage: async (
      _: any,
      {
        coverImage,
        coverCropX,
        coverCropY,
        coverCropWidth,
        coverCropHeight,
      }: any,
      { user }: any,
    ) => {
      return await userService.updateCoverImage(user.id, {
        coverImage,
        coverCropX,
        coverCropY,
        coverCropWidth,
        coverCropHeight,
      });
    },
    blockEntity: async (
      _: any,
      { targetId, targetType }: { targetId: string; targetType: EntityType },
      ctx: { req: Request; res: Response; user: any; session: any },
    ) => {
      const { session, user } = ctx;
      const blockerType =
        session.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      const blockerId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      return await userService.blockEntity(
        blockerId,
        blockerType,
        targetId,
        targetType,
      );
    },
    unblockEntity: async (
      _: any,
      { targetId, targetType }: { targetId: string; targetType: EntityType },
      ctx: { req: Request; res: Response; user: any; session: any },
    ) => {
      const { session, user } = ctx;
      const blockerType =
        session.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      const blockerId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      return await userService.unblockEntity(
        blockerId,
        blockerType,
        targetId,
        targetType,
      );
    },
    removeProfile: async (_: any, __: any, { user }: any) => {
      return await userService.removeProfile(user.id);
    },
    removeCoverImage: async (_: any, __: any, { user }: any) => {
      return await userService.removeCoverImage(user.id);
    },
    switchProfile: async (
      _: any,
      { companyId }: { companyId?: string },
      ctx: { req: Request; res: Response; user: any; session: any },
    ) => {
      const { session, user } = ctx;
      let profile: any = null;
      if (!companyId) {
        session.activeProfile = "USER";
        delete session.activeCompanyId;
        profile = await authService.profile(user.id);
      } else {
        session.activeProfile = "COMPANY";
        session.activeCompanyId = companyId;
        profile = await companyService.profile(user.id, companyId);
      }
      try {
        await new Promise<void>((resolve, reject) => {
          session.save((err: any) => {
            if (err) return reject(err);
            resolve();
          });
        });
      } catch (err) {
        console.error("Session save failed:", err);
        throw new GraphQLError(
          "Unable to switch profile at the moment. Please try again.",
          {
            extensions: { code: "INTERNAL_SERVER_ERROR" },
          },
        );
      }

      try {
        if (!companyId) {
          profile = await authService.profile(user.id);
        } else {
          profile = await companyService.profile(user.id, companyId);
        }
      } catch (err) {
        console.error("Fetching profile failed:", err);
        throw new GraphQLError(
          "Unable to fetch profile after switching. Please try again.",
          {
            extensions: { code: "INTERNAL_SERVER_ERROR" },
          },
        );
      }
      return profile;
    },
  },
  Profile: {
    __resolveType(obj: any) {
      if (obj.companies) {
        return "UserProfile";
      }
      if (obj.user) {
        return "CompanyProfile";
      }
      return null;
    },
  },
  BlockedEntity: {
    __resolveType(obj: any) {
      if ("username" in obj) return "BlockedUser";
      if ("displayName" in obj) return "BlockedCompany";
      return null;
    },
  },
  BlockedUser: {
    __isTypeOf(obj: any) {
      return "username" in obj;
    },
    verifiedBadge: async (parent: any, _: any) => {
      const verifiedIdentity = await getVerifiedIdentityFromCache(parent.id);
      if (verifiedIdentity && verifiedIdentity.verified) {
        return true;
      }
      const verification = await userService.getUserVerificationStatus(
        parent.id,
      );
      const result = verification?.status === UserVerificationStatus.VERIFIED;
      if (true) {
        await cacheVerifiedIdentity(
          parent.id,
          {
            verifiedAt: new Date(),
            verified: result,
          },
          30 * 24 * 60 * 60,
        );
      }
      return result;
    },
  },
  BlockedCompany: {
    __isTypeOf(obj: any) {
      return "displayName" in obj;
    },
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  UserProfile: {
    verifiedBadge: async (parent: any, _: any) => {
      const verifiedIdentity = await getVerifiedIdentityFromCache(parent.id);
      if (verifiedIdentity) {
        return true;
      }
      const verification = await userService.getUserVerificationStatus(
        parent.id,
      );
      const result = verification?.status === UserVerificationStatus.VERIFIED;
      // cache verified identity
      if (true) {
        await cacheVerifiedIdentity(
          parent.id,
          {
            verifiedAt: new Date(),
            verified: result,
          },
          30 * 24 * 60 * 60,
        );
      }
      return result;
    },
    location: async (parent: any, _: any) => {
      let location = null;
      if (parent?.location) {
        try {
          const jsonLocation = JSON.parse(parent.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`;
        } catch (error) {
          location = parent.location;
        }
      }
      return location;
    },
  },
  PublicEntity: {
    __resolveType(obj: any) {
      if ("username" in obj && "name" in obj) return "PublicUser";
      if ("displayName" in obj) return "PublicCompany";
      if ("entityUnavailable" in obj) return "EntityUnavailable";
      return null;
    },
  },
  PublicUser: {
    isBlockedByMe: async (parent: any) => {
      return !!parent?.isBlockedByMe;
    },
    isBlockedByEntity: async (parent: any) => {
      return !!parent?.isBlockedByEntity;
    },
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
    location: async (parent: any, _: any) => {
      let location = null;
      if (parent?.location) {
        try {
          const jsonLocation = JSON.parse(parent.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`;
        } catch (error) {
          location = parent.location;
        }
      }
      return location;
    },
  },
  PublicCompany: {
    isBlockedByMe: async (parent: any) => {
      return !!parent?.isBlockedByMe;
    },
    isBlockedByEntity: async (parent: any) => {
      return !!parent?.isBlockedByEntity;
    },
  },
  User: {
      verifiedBadge: async (parent: any, _: any) => {
        return parent.verified ? true : false;
    },
    location: async (parent: any, _: any) => {
      let location = null;
      if (parent?.location) {
        try {
          const jsonLocation = JSON.parse(parent.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`;
        } catch (error) {
          location = parent.location;
        }
      }
      return location;
    },
  },
  UserShortInfo: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  CompanyProfile: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
};
