import { gql } from "graphql-tag";
import { userTypeDefs } from "../../modules/user/user.schema";
import { userResolvers } from "../../modules/user/user.resolver";
import { authTypeDefs } from "../../modules/auth/auth.schema";
import { authResolvers } from "../../modules/auth/auth.resolver";
import { followTypeDefs } from "../../modules/follow/follow.schema";
import { followResolvers } from "../../modules/follow/follow.resolver";
import { postTypeDefs } from "../../modules/post/post.schema";
import { postResolvers } from "../../modules/post/post.resolver";
import { csrfTypeDefs } from "../../modules/csrf/csrf.schema";
import { csrfResolvers } from "../../modules/csrf/csrf.resolver";
import { GraphQLUpload } from "graphql-upload";
import { verificationTypeDefs } from "../../modules/verification/verification.schema";
import { verificationResolvers } from "../../modules/verification/verification.resolver";
import { notificationTypeDefs } from "../../modules/notification/notification.schema";
import { notificationResolvers } from "../../modules/notification/notification.resolver";
import { chatTypeDefs } from "../../modules/chat/chat.schema";
import { chatResolvers } from "../../modules/chat/chat.resolver";
import { reportTypeDefs } from "../../modules/report/report.schema";
import { reportResolvers } from "../../modules/report/report.resolver";
import { topicTypeDefs } from "../../modules/topic/topic.schema";
import { topicResolvers } from "../../modules/topic/topic.resolver";
import { companyTypeDefs } from "../../modules/company/company.schema";
import { companyResolvers } from "../../modules/company/company.resolver";
import { feedbackTypeDefs } from "../../modules/feedback/feedback.schema";
import { feedbackResolvers } from "../../modules/feedback/feedback.resolver";
import { pushSubscriptionTypeDefs } from "../../modules/push-subscription/push.subscription.schema";
import { pushSubscriptionResolvers } from "../../modules/push-subscription/push.subscription.resolver";
import { rbacTypeDefs } from "../../modules/dashboard/rbac/rbac.schema";
import { rbacResolvers } from "../../modules/dashboard/rbac/rbac.resolver";
import { approvalTypeDefs } from "../../modules/dashboard/approval/approval.schema";
import { approvalResolvers } from "../../modules/dashboard/approval/approval.resolver";
import { activityLogTypeDefs } from "../../modules/activitylog/activitylog.schema";
import { activityLogResolvers } from "../../modules/activitylog/activitylog.resolver";

// Root typeDefs with dummy fields
const rootTypeDefs = gql`
  directive @verificationSession on FIELD_DEFINITION
  directive @verifiedUser on FIELD_DEFINITION

  type Query {
    _empty: String
  }

  type Mutation {
    _empty: String
  }
  type Subscription {
    _empty: String
  }
`;

export const typeDefs = [
  rootTypeDefs,
  userTypeDefs,
  authTypeDefs,
  postTypeDefs,
  csrfTypeDefs,
  followTypeDefs,
  verificationTypeDefs,
  notificationTypeDefs,
  chatTypeDefs,
  reportTypeDefs,
  topicTypeDefs,
  companyTypeDefs,
  feedbackTypeDefs,
  pushSubscriptionTypeDefs,
  rbacTypeDefs,
  approvalTypeDefs,
  activityLogTypeDefs,
];

export const resolvers = {
  Upload: GraphQLUpload,
  Query: {
    ...userResolvers.Query,
    ...authResolvers.Query,
    ...postResolvers.Query,
    ...csrfResolvers.Query,
    ...followResolvers.Query,
    ...verificationResolvers.Query,
    ...notificationResolvers.Query,
    ...chatResolvers.Query,
    ...reportResolvers.Query,
    ...topicResolvers.Query,
    ...companyResolvers.Query,
    ...feedbackResolvers.Query,
    ...pushSubscriptionResolvers.Query,
    ...rbacResolvers.Query,
    ...approvalResolvers.Query,
    ...activityLogResolvers.Query,
  },
  Mutation: {
    ...userResolvers.Mutation,
    ...authResolvers.Mutation,
    ...postResolvers.Mutation,
    ...followResolvers.Mutation,
    ...verificationResolvers.Mutation,
    ...notificationResolvers.Mutation,
    ...chatResolvers.Mutation,
    ...reportResolvers.Mutation,
    ...topicResolvers.Mutation,
    ...companyResolvers.Mutation,
    ...feedbackResolvers.Mutation,
    ...pushSubscriptionResolvers.Mutation,
    ...rbacResolvers.Mutation,
    ...approvalResolvers.Mutation,
  },
  Subscription: {
    ...postResolvers.Subscription,
    ...authResolvers.Subscription,
    ...notificationResolvers.Subscription,
    ...followResolvers.Subscription,
    ...chatResolvers.Subscription,
    ...topicResolvers.Subscription,
    ...companyResolvers.Subscription,
    ...verificationResolvers.Subscription,
  },
  Post: {
    ...postResolvers.Post,
  },
  Profile: {
    ...userResolvers.Profile,
  },
  PublicEntity: {
    ...userResolvers.PublicEntity,
  },
  PublicUser: {
    ...userResolvers.PublicUser,
  },
  PublicCompany: {
    ...userResolvers.PublicCompany,
  },
  EntityUnavailable: {
    entityUnavailable: (parent: any) => !!parent?.entityUnavailable,
    entityUnavailableMessage: (parent: any) => parent?.entityUnavailableMessage,
  },
  FollowUpdate: {
    ...followResolvers.FollowUpdate,
  },
  UserProfile: {
    ...authResolvers.UserProfile,
  },
  User: {
    ...userResolvers.User,
  },
  CompanyProfile: {
    ...authResolvers.CompanyProfile,
  },
  FollowSuggestion: {
    ...followResolvers.FollowSuggestion,
  },
  AuthUser: {
    ...authResolvers.AuthUser,
  },
  SearchUser: {
    ...postResolvers.SearchUser,
  },
  UserFollowEdge: {
    ...followResolvers.UserFollowEdge,
  },
  CompanyFollowEdge: {
    ...followResolvers.CompanyFollowEdge,
  },
  UserShortInfo: {
    ...userResolvers.UserShortInfo,
  },
  ActivityActor: {
    ...notificationResolvers.ActivityActor,
  },
  ActivityCompany: {
    ...notificationResolvers.ActivityCompany,
  },
  UserCompany: {
    ...authResolvers.UserCompany,
  },
  MentionSuggestion: {
    ...postResolvers.MentionSuggestion,
  },
  ChatUser: {
    ...chatResolvers.ChatUser,
  },
  BlockedEntity: {
    ...userResolvers.BlockedEntity,
  },
  BlockedUser: {
    ...userResolvers.BlockedUser,
  },
  BlockedCompany: {
    ...userResolvers.BlockedCompany,
  },
  Comment: {
    ...postResolvers.Comment,
  },
  PostLikeEntity: {
    ...postResolvers.PostLikeEntity,
  },
  PostLikeUser: {
    ...postResolvers.PostLikeUser,
  },
  PostLikeCompany: {
    ...postResolvers.PostLikeCompany,
  },
  OriginalPost: {
    ...postResolvers.OriginalPost,
  },
};
