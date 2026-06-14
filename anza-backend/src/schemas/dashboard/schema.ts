import { gql } from "graphql-tag";
import { rbacTypeDefs } from "../../modules/dashboard/rbac/rbac.schema";
import { rbacResolvers } from "../../modules/dashboard/rbac/rbac.resolver";
import { approvalTypeDefs } from "../../modules/dashboard/approval/approval.schema";
import { approvalResolvers } from "../../modules/dashboard/approval/approval.resolver";
import { authTypeDefs } from "../../modules/dashboard/auth/auth.schema";
import { authResolvers } from "../../modules/dashboard/auth/auth.resolver";
import { notificationTypeDefs } from "../../modules/dashboard/notification/notification.schema";
import { notificationResolvers } from "../../modules/dashboard/notification/notification.resolver";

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

export const dashboardTypeDefs = [
  rootTypeDefs,
  authTypeDefs,
  rbacTypeDefs,
  approvalTypeDefs,
  notificationTypeDefs,
];

export const dashboardResolvers = {
  Query: {
    ...rbacResolvers.Query,
    ...approvalResolvers.Query,
    ...authResolvers.Query,
    ...notificationResolvers.Query,
  },
  Mutation: {
    ...rbacResolvers.Mutation,
    ...approvalResolvers.Mutation,
    ...authResolvers.Mutation,  
    ...notificationResolvers.Mutation,
  },
};