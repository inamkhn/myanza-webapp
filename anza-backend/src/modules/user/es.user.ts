import { BaseElasticRepository } from "../../shared/core/base.repository";
import { elasticClient } from "../../shared/core/elastic.client";
import { buildUserSearchQuery } from "./es.query";

export interface UserDocument {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  website: string;
  profileImage: string;
  coverImage: string;
  emailVerified: boolean;
  verifiedBadge: boolean;
  status: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
  search: {
    username: string;
    name: string;
    bio: string;
  };
}


export class UsersElasticRepository extends BaseElasticRepository<UserDocument> {
  constructor() {
    super(elasticClient, "users");
  }
  indexUserToES(user: any) {
    

    const userDocs: UserDocument = {
      id: user.id,
      username: user.username,
      name: user.name,
      bio: user.bio,
      location: user.location,
      website: user.website,
      profileImage: user.profileImage,
      coverImage: user.coverImage,
      verifiedBadge: user.verified ? true : false,
      status: user.status,
      emailVerified: user.emailVerified ? true : false,
      followersCount: user?._count?.followers ?? 0,
      followingCount: user?._count?.following ?? 0,
      postsCount: user?._count?.posts ?? 0,
      createdAt: user?.createdAt?.toISOString(),
      updatedAt: user?.updatedAt?.toISOString(),
      search: {
        username: user.username,
        name: user.name,
        bio: user.bio,
      },
    };
    return this.indexDocument(user.id, userDocs);
  }
  addUserFieldsToES(fieldName: string, mapping: any) {
    if (!fieldName || !mapping) throw new Error("fieldName and mapping are required");
    return this.addFieldToIndex(fieldName, mapping);
  }
  async searchUsers(term: string, limit = 3, cursor?: { createdAt: any; id: string } | null) {
    const query = buildUserSearchQuery(term);
    return this.search(query, limit, cursor);
  }
  async updateUserInES(updtes: Partial<UserDocument>) {
    return this.updateDocument(updtes.id!, updtes);
  }
}
