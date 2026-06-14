import { UserRepository } from "./user.repository";
import { uploadService } from "../upload/upload.service";
import { GraphQLError } from "graphql";
import {
  updateUserProfileSchema,
  updateCoverImageSchema,
} from "./user.validation";
import {
  EntityType,
  ProfileVisibility,
  UserVerificationRevocationReason,
  UserVerificationStatus,
} from "../../common/enums/entity-type.enum";
import { InterestScore } from "../../common/InterestScore";
import { UsersElasticRepository } from "./es.user";
import { FollowRepository } from "../follow/follow.repository";
import { BlockerType, TargetType } from "@prisma/client";
import { CompanyRepository } from "../company/company.repository";

export class UserService {
 async  setProfileVisibility(id: any, visibility: ProfileVisibility) {

  if(!Object.values(ProfileVisibility).includes(visibility)){
    throw new GraphQLError('Visibility must be PUBLIC or PRIVATE', {
      extensions: {code: "BAD_REQUEST"}
    })
  }
    const user = await this.userRepository.findById(id)
    if(!user){
      throw new GraphQLError('User not found', {
        extensions: {code: "NOT_FOUND"}
      })
    }
    await this.userRepository.update(id, {
      visibility
    })
    return visibility
  }

  private userElasticRepository = new UsersElasticRepository();
  private followRepository = new FollowRepository();
  private userRepository = new UserRepository();
  private companyRepository = new CompanyRepository();


  async blockedEntities(entityId: string, entityType: BlockerType, cursor: string, limit: number) {
    const {blockEntities, total} = await this.userRepository.blockedEntities(entityId, entityType, cursor, limit + 1)
    const blockedCompanies = blockEntities.filter((block) => block.targetType === TargetType.COMPANY)
    const blockedUsers = blockEntities.filter((block) => block.targetType === TargetType.USER)
    
    const blockedUserDetails = await this.userRepository.getBlockedUserDetails(blockedUsers.map((block) => block.targetId))
    const blockedCompanyDetails = await this.companyRepository.getBlockedCompanyDetails(blockedCompanies.map((block) => block.targetId))
    const blockedUserMap = new Map(blockedUsers.map((block) => [block.targetId, block]));
    const blockedCompanyMap = new Map(blockedCompanies.map((block) => [block.targetId, block]));
    
    const normalizedBlockedUsers = blockedUserDetails.map((user) => ({
      ...user,
      followers: user._count.followers,
      following: user._count.following,
      blockedAt: blockedUserMap.get(user.id)?.createdAt ?? null,
    }));
    const normalizedBlockedCompanies = blockedCompanyDetails.map((company) => ({
      ...company,
      followers: company._count.followers,
      following: company._count.following,
      blockedAt: blockedCompanyMap.get(company.id)?.createdAt ?? null,
    }));

    const blockedEntities = [...normalizedBlockedUsers, ...normalizedBlockedCompanies]
    const hasMore = blockEntities.length > limit
    const slicedBlockEntities = hasMore ? blockedEntities.slice(0, limit) : blockedEntities
    return {
      entities: slicedBlockEntities,
      count: total,
      hasMore,
      nextCursor: hasMore ? slicedBlockEntities[slicedBlockEntities.length - 1].id : null
    }
  }
 async blockedEntitiesCount(entityId: string, entityType: BlockerType) {
    return await this.userRepository.blockedEntitiesCount(entityId, entityType) 
  } 
  async getBlockState(context: any, id: any, type: TargetType) {
    return await this.userRepository.getBlockState(context, id, type);
  }
  async removeCoverImage(userId: any) {
    const user = await this.userRepository.findById(userId)
    if(!user){
      throw new GraphQLError('User not found', {
        extensions: {code: "NOT_FOUND"}
      })
    }
    if(user.coverImage){
      await uploadService.deleteFile(user.coverImage)
      await this.userRepository.update(userId, {
        coverImage: null
      })
    }
    return true
  }
  async removeProfile(userId: string) {
    const user = await this.userRepository.findById(userId)
    if(!user){
      throw new GraphQLError('User not found', {
        extensions: {code: "NOT_FOUND"}  
      })
    }
    if(user.profileImage){
      await uploadService.deleteFile(user.profileImage)
      await this.userRepository.update(userId, {
        profileImage: null
      })
    }
    return true
  }
  async getUserVerificationIgnoringRevoked(id: any) {
    return await this.userRepository.getUserVerificationIgnoringRevoked(id);
  }
  async ifUserVerificationVerified(id: string) {
    return await this.userRepository.ifUserVerificationVerified(id);
  }
 
  async revokeUserVerification(id: string, verificationRequestId: string, revokedReason: UserVerificationRevocationReason) {
    return await this.userRepository.revokeUserVerification(id, verificationRequestId, revokedReason);
  }
  async getVerificationSession(id: string, deviceId: string, sessionId: string) {
    return this.userRepository.getVerificationSession(id, deviceId, sessionId);
  }
  async getUserVerificationStatus(id: string) {
    return await this.userRepository.getUserVerificationStatus(id);
  }
  async updateUserVerificationStatus(
    id: string,
    arg1: { status: UserVerificationStatus, phrase?: string, requestId?: string }
  ) {
    return this.userRepository.updateUserVerificationStatus(id, arg1);
  }
  async searchUsers(
    entityId: string,
    entityType: EntityType,
    query: string,
    cursor: string | null,
    limit: number
  ) {
    const cleanQueryForUsers = query.replace(/^#/, "").replace(/^@/, "");

    const decodedCursor = cursor
    ? JSON.parse(Buffer.from(cursor, "base64").toString())
    : null;

    const searchCursor = decodedCursor ? {
      createdAt: decodedCursor.createdAt,
      id: decodedCursor.id
    } : undefined;

    const usersResponse = await this.userElasticRepository.searchUsers(cleanQueryForUsers, limit + 1, searchCursor);
    const usersHits = usersResponse.hits?.hits ?? [];

    const hasMore = usersHits.length > limit;
    const slicedUsersHits = hasMore ? usersHits.slice(0, limit) : usersHits;
    const users = slicedUsersHits.map((hit: any) => hit._source);
    
     let isFollowingMap = new Map<string, boolean>();

     if (entityId) {
       const isFollowing = await this.followRepository.isFollowing(entityId, entityType, users.map((user) => user.id));
       isFollowingMap = new Map(isFollowing.map((f) => [f.followingUserId!, true]));
     }
  

       let nextCursor: string | null = null;

       if (hasMore) {
         const lastHit = slicedUsersHits[slicedUsersHits.length - 1];
         if (lastHit.sort) {
           const [createdAt, id] = lastHit.sort;

           nextCursor = Buffer.from(
             JSON.stringify({ createdAt, id })
           ).toString("base64");
         }
       }
    return {
      users: users.map((user) => ({
        id: user.id,
        username: user.username,
        name: user.name,
        profileImage: user.profileImage,
        verifiedBadge: user.verifiedBadge,
        bio: user.bio,
        isFollowing: isFollowingMap.get(user.id) ?? false,
      })),
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  queryUsers(input: {
    userId: string | null;
    companyId: string | null;
    query: string;
  }) {
    return this.userRepository.queryUsers(input);
  }
  async findByUsernames(arg0: string[]) {
    return this.userRepository.findByUsernames(arg0);
  }
  private interestScore = new InterestScore();

  async unblockEntity(
    blockerId: any,
    blockerType: EntityType,
    targetId: string,
    targetType: EntityType
  ) {
    const unblocked = await this.userRepository.unblockEntity(
      blockerId,
      blockerType,
      targetId,
      targetType
    );
    if (unblocked.count === 0) {
      throw new GraphQLError("Entity not blocked", {
        extensions: { code: "BAD_REQUEST" },
      });
    }

    // apply interest score reward
    await this.interestScore.entityUnblocked({
      actorId: blockerId,
      actorType: blockerType,
      targetId: targetId,
      targetType: targetType,
    });

    return {
      targetId: targetId,
      targetType: targetType,
      blocked: false,
    };
  }
  async blockEntity(
    blockerId: string,
    blockerType: EntityType,
    targetId: string,
    targetType: EntityType
  ) {
    // check if the entity already blocked
    const alreadyBlocked = await this.userRepository.findBlock(
      blockerId,
      blockerType,
      targetId,
      targetType
    );
    if (alreadyBlocked) {
      throw new GraphQLError("Entity already blocked", {
        extensions: { code: "BAD_REQUEST" },
      });
    }

    const blocked = await this.userRepository.blockEntity(
      blockerId,
      blockerType,
      targetId,
      targetType
    );

    // apply interest score penalty
    await this.interestScore.entityBlocked({
      actorId: blockerId,
      actorType: blockerType,
      targetId: targetId,
      targetType: targetType,
    });

    await this.followRepository.deleteFollowByEntity(blockerId, blockerType, targetId, targetType)
    return blocked;
  }
  async getUserFingerPrint(userId: string) {
    return this.userRepository.getUserFingerPrint(userId);
  }
  async verificationEnroll(
    verificationId: string,
    args: {
      pubKeyFingerPrint: string;
    }
  ) {
    return this.userRepository.verificationEnroll(verificationId, args);
  }

  async cnicExists(hmacLookup: string) {
    return this.userRepository.findUserByHmacLookup(hmacLookup);
  }
  async getUsers() {
    return this.userRepository.findAll();
  }

  async getEntity(
    userId: string | null,
    searchKey: string,
    entityType: EntityType,
    viewerType: EntityType | null = EntityType.USER
  ) {
    return this.userRepository.getEntity(userId, searchKey, entityType, viewerType);
  }
  async updateUserProfile(id: any, input: any) {
    const validatedData = updateUserProfileSchema.safeParse(input);
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    // ✅ Find existing user first
    let user = await this.userRepository.findById(id);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    let profileImageUrl = user.profileImage;

    if (input?.profileImage) {
      const profileFile = await input.profileImage;

      if (
        input.profileCropWidth === undefined ||
        input.profileCropHeight === undefined
      ) {
        throw new GraphQLError("Profile image requires crop width and height", {
          extensions: { code: "BAD_REQUEST" },
        });
      }
      if (user.profileImage) {
        await uploadService.deleteFile(user.profileImage);
      }

      profileImageUrl = await uploadService.handleUpload(
        profileFile,
        "profile",
        {
          type: "image",
          crop:
            input?.profileCropWidth && input?.profileCropHeight
              ? {
                  x: Number(input.profileCropX) || 0,
                  y: Number(input.profileCropY) || 0,
                  width: Number(input.profileCropWidth),
                  height: Number(input.profileCropHeight),
                }
              : undefined,
          forceSquare: true,
          resize: {
            width: 400,
            height: 400,
          },
        }
      );
    }
    user = await this.userRepository.update(id, {
      ...{
        name: input.name,
        bio: input.bio,
        location: input.location,
        website: input.website,
      },
      profileImage: profileImageUrl,
    });
    // --- Add/update in Redis for suggestions ---
    // if (user && user.username) {
    //     await redisClient.zadd("search:profiles", 0, user.username.toLowerCase());
    //     await redisClient.hset(`user:profile:${user.username.toLowerCase()}`,
    //         "username", user.username,
    //         "name", user.name || "",
    //         "profileImage", user.profileImage || "",
    //         "bio", user.bio || ""
    //     );
    // }
    return user;
  }
  async updateCoverImage(id: any, input: any) {
    const validatedData = updateCoverImageSchema.safeParse(input);
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    let user = await this.userRepository.findById(id);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    let coverImageUrl = user.coverImage;

    if (input?.coverImage) {
      const coverFile = await input.coverImage;

      if (
        input.coverCropWidth === undefined ||
        input.coverCropHeight === undefined
      ) {
        throw new GraphQLError("Profile image requires crop width and height", {
          extensions: { code: "BAD_REQUEST" },
        });
      }
      if (user.coverImage) {
        await uploadService.deleteFile(user.coverImage);
      }

      coverImageUrl = await uploadService.handleUpload(coverFile, "cover", {
        type: "image",
        crop:
          input?.coverCropWidth && input?.coverCropHeight
            ? {
                x: Number(input.coverCropX) || 0,
                y: Number(input.coverCropY) || 0,
                width: Number(input.coverCropWidth),
                height: Number(input.coverCropHeight),
              }
            : undefined,
        // Cover images are wide; forcing square breaks the selected crop
        forceSquare: false,
        resize: {
          width: 1500,
          height: 600,
        },
      });
    }
    user = await this.userRepository.update(id, {
      coverImage: coverImageUrl,
    });
    return user;
  }
  async findByUsername(username: string) {
    return this.userRepository.findUserByUsername(username);
  }
}
