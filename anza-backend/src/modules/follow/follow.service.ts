import { UserRepository } from "./../user/user.repository";
import { GraphQLError } from "graphql";
import { FollowRepository } from "./follow.repository";
import { pubsub } from "../../common/pubsub";
import { FOLLOW_UPDATED } from "./follow.constants";
import { ID } from "graphql-ws";
import { InterestScore } from "../../common/InterestScore";
import { ActivityActionType, ActivityEntityType, ActorType, EntityType } from "../../common/enums/entity-type.enum";
import { Notification } from "../../common/notification";
import { ActivityLogService } from "../activitylog/activitylog.service";
import { addFollowingToCache, removeFollowingFromCache } from "./follow.helper";

export class FollowService {
  private followRepository = new FollowRepository();
  private userRepository = new UserRepository();
  private interestScore = new InterestScore();
  private notification = new Notification()
  private activityLogService = new ActivityLogService();

  async entityFollowings(
    entityId: string,
    entityType: EntityType,
    cursor: string | null,
    limit: number,
    viewerId: string,
    viewerType: EntityType
  ) {
    const entityFollowings = await this.followRepository.entityFollowings(
      entityId,
      entityType,
      cursor,
      limit,
      viewerId,
      viewerType
    );

    
    const targetIds: string[] = []
    for(const f of entityFollowings){
      if(f.followingUser){
        targetIds.push(f.followingUser.id)
      }
      if(f.followingCompany){
        targetIds.push(f.followingCompany.id)
      }
    }

    const blocks = viewerType !== EntityType.GUEST ? await this.userRepository.findBlocks(targetIds, viewerId, viewerType) : []
    const blockedIds = new Set<string>()
    
    for(const b of blocks){
      blockedIds.add(b.blockerId)
      blockedIds.add(b.targetId)
    }

    let nextCursor: string | null = null;
    if (entityFollowings.length > limit) {
      nextCursor = entityFollowings[limit].id;
      entityFollowings.pop();
    }

    const result = entityFollowings.map((follow) => ({
      user: follow.followingUser ? {
        id: follow.followingUser.id,
        username: follow.followingUser.username,
        name: follow.followingUser.name,
        profileImage: follow.followingUser.profileImage,
        verified: follow.followingUser.verified,
        bio: follow.followingUser.bio,
        isFollowing: follow.followingUser.followers.length > 0,
        canFollow: !blockedIds.has(follow.followingUser.id),
      } : null,
      company: follow.followingCompany ? {
        id: follow.followingCompany.id,
        name: follow.followingCompany.name,
        logo: follow.followingCompany.logo,
        verified: follow.followingCompany.verified,
        description: follow.followingCompany.description,
        isFollowing: follow.followingCompany.followers.length > 0,
        canFollow: !blockedIds.has(follow.followingCompany.id),
      } : null,
    }));
    return {
      edge: result,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async entityFollowers(
    entityId: string,
    entityType: EntityType,
    cursor: string | null,
    limit: number,
    verified: boolean | undefined,
    viewerId: string,
    viewerType: EntityType
  ) {
    const entityFollowers = await this.followRepository.entityFollowers(
      entityId,
      entityType,
      cursor,
      limit,
      verified,
      viewerId,
      viewerType
    );

    const targetIds: string[] = []
    for(const f of entityFollowers){
      if(f.followerUser){
        targetIds.push(f.followerUser.id)
      }
      if(f.followerCompany){
        targetIds.push(f.followerCompany.id)
      }
    }

    const blocks = viewerType !== EntityType.GUEST ? await this.userRepository.findBlocks(targetIds, viewerId, viewerType) : []
    const blockedIds = new Set<string>()
    
    for(const b of blocks){
      blockedIds.add(b.blockerId)
      blockedIds.add(b.targetId)
    }
    
    let nextCursor: string | null = null;
    if (entityFollowers.length > limit) {
      nextCursor = entityFollowers[limit].id;
      entityFollowers.pop();
    }

    const result = entityFollowers.map((follow) => ({
      user: follow.followerUser
        ? {
          id: follow.followerUser.id,
          username: follow.followerUser.username,
          name: follow.followerUser.name,
          profileImage: follow.followerUser.profileImage,
          verified: follow.followerUser.verified,
          bio: follow.followerUser.bio,
          isFollowing: follow.followerUser.followers.length > 0,
          canFollow: !blockedIds.has(follow.followerUser.id),
        }
        : null,
      company: follow.followerCompany
        ? {
          id: follow.followerCompany.id,
          name: follow.followerCompany.name,
          logo: follow.followerCompany.logo,
          verified: follow.followerCompany.verified,
          description: follow.followerCompany.description,
          isFollowing: follow.followerCompany.followers.length > 0,
          canFollow: !blockedIds.has(follow.followerCompany.id),
        }
        : null,
    }));
    return {
      edge: result,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async followings(userId: string, cursor: ID | null, limit: number) {
    return await this.followRepository.followings(userId, cursor, limit);
  }
  async followers(userId: string, cursor: ID | null, limit: number) {
    return await this.followRepository.followers(userId, cursor, limit);
  }

  async followSuggestions(id: string | null, limit: number) {
    const followSuggestions = await this.followRepository.followSuggestions(
      id,
      limit
    );
    return followSuggestions;
  }
  async toggleFollow(
    followerId: string,
    followerType: EntityType,
    targetId: string,
    targetType: EntityType
  ) {
    try {
       const blocked = await this.userRepository.findBlockFromEitherSide(followerId, followerType, targetId, targetType)
       if(blocked){
        throw new GraphQLError("You cannot follow this entity", {
          extensions: { code: "FOLLOW_NOT_ALLOWED" },
        });
       }
      // check if following entity exist
      const targetEntity = await this.followRepository.findEntityById(
        targetId,
        targetType
      ) as any
      
      if (!targetEntity) {
        throw new GraphQLError("Target entity not found", {
          extensions: { code: "ENTITY_NOT_FOUND" },
        });
      }
      const followerEntity = await this.followRepository.findEntityById(followerId, followerType) as any;

      const existingFollow = await this.followRepository.findFollow(
        followerId,
        followerType,
        targetId,
        targetType
      );
      if (existingFollow) {
        await this.followRepository.deleteFollow(existingFollow.id);
        const payload = {
          followUpdated: {
            follower: {
              id: followerId,
              entityType: followerType,
              isFollowing: false,
              followingCount: await this.followRepository.countFollowing(
                followerId,
                followerType
              ),
            },
            following: {
              id: targetId,
              entityType: targetType,
              followerCount: await this.followRepository.countFollowers(
                targetId,
                targetType
              ),
            },
          },
        };
        (payload.followUpdated.follower as any).__typename = "FollowerView";
        (payload.followUpdated.following as any).__typename = "FollowingView";
        // apply author score
        await this.interestScore.entityUnfollowed({
          actorId: followerId,
          actorType: followerType,
          targetId: targetId,
          targetType: targetType,
          extras: {},
        });
        pubsub.publish(FOLLOW_UPDATED, payload);
        await removeFollowingFromCache(followerId, followerType, targetId);

        return {
          followRecord: targetEntity,
          isFollowing: false,
        };
      } else {
        await this.followRepository.createFollow(
          followerId,
          followerType,
          targetId,
          targetType
        );
        const payload = {
          followUpdated: {
            follower: {
              id: followerId,
              entityType: followerType,
              isFollowing: false,
              followingCount: await this.followRepository.countFollowing(
                followerId,
                followerType
              ),
            },
            following: {
              id: targetId,
              entityType: targetType,
              followerCount: await this.followRepository.countFollowers(
                targetId,
                targetType
              ),
            },
          },
        };
        (payload.followUpdated.follower as any).__typename = "FollowerView";
        (payload.followUpdated.following as any).__typename = "FollowingView";
        // apply author score
        // apply author score
        await this.interestScore.entityFollowed({
          actorId: followerId,
          actorType: followerType,
          targetId: targetId,
          targetType: targetType,
          extras: {},
        });
        await this.notification.entityFollowedNotification(
          followerId,
          followerType,
          targetId,
          targetType,
          {
            displayName: followerType === EntityType.USER ? followerEntity?.username : followerEntity?.name
          });

        pubsub.publish(FOLLOW_UPDATED, payload);

        try {
          await this.activityLogService.createActivityLog({
            actorId: followerId,
            actorType: followerType === EntityType.USER ? ActorType.USER : ActorType.COMPANY,
            entityId: targetId,
            entityType: targetType === EntityType.USER ? ActivityEntityType.USER : ActivityEntityType.COMPANY,
            targetId: targetId,
            targetType: targetType === EntityType.USER ? ActivityEntityType.USER : ActivityEntityType.COMPANY,
            action: ActivityActionType.ENTITY_FOLLOWED,
            metadata: {
              displayName: targetType === EntityType.USER ? targetEntity?.username : targetEntity?.name,
            },
          });
        } catch (error) {
          console.error("Failed to create activity log", error);
        }
        await addFollowingToCache(followerId, followerType, targetId);
        return {
          followRecord: targetEntity,
          isFollowing: true,
        };
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
      if (error instanceof GraphQLError) {
        throw error; // preserve original error
      }
      throw new GraphQLError("Failed to toggle follow", {
        extensions: { code: "FOLLOW_TOGGLE_FAILED" },
      });
    }
  }
}
