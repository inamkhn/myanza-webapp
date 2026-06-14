import { gql } from "graphql-tag";

export const rbacTypeDefs = gql`

type Permission {
  id: ID!
  name: String
  description: String
  module: String
  isActive: Boolean
  categoryId: String
  category: PermissionCategory
  createdAt: String
  updatedAt: String
}

type PermissionCategory {
  id: ID!
  name: String!
  description: String
  isActive: Boolean!
  permissionCount: Int!
  permissions: [Permission!]!
  createdAt: String!
  updatedAt: String!
}

type BulkAssignResult {
  assignedCount: Int!
  totalRequested: Int!
  permissions: [Permission!]!
}
  type RBACRole {
    id: ID!
    name: String!
    permissions: [Permission!]
  }
  type RBACRoleConnection {
    roles: [RBACRole!]!
    nextCursor: String
    hasMore: Boolean!
  }
  type Team {
    id: ID!
    name: String!
  }
  type PublicTeamMember {
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verifiedBadge: Boolean
  }
  type TeamEdge {
    team: Team!
    members: [PublicTeamMember!]!
    RBACRoles: [RBACRole!]!
  }

  type TeamConnection {
    teams: [TeamEdge!]!
    nextCursor: String
    hasMore: Boolean!
  }
  type Query {
    rbacRoles(cursor: String, limit: Int = 10): RBACRoleConnection! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    rbacPermissions: [Permission!]! @auth(emailVerified: true) 
    RBACTeams(cursor: String, limit: Int = 10): TeamConnection! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])

    # Permission Category Queries
    permissionCategories: [PermissionCategory!]! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    permissionCategory(id: ID!): PermissionCategory @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    permissionsByCategory(categoryId: ID!): [Permission!]! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    uncategorizedPermissions: [Permission!]! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  }
  type Mutation {
    createRBACRole(name: String!, permissionsIds: [String!]!): RBACRole! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    deleteRBACRole(id: ID!): Boolean! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    createRBACTeam(name: String!, rolesIds: [String!], membersIds: [String!]): Team! @auth(emailVerified: true)
    deleteRBACTeam(id: ID!): Boolean! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    removeRBACTeamMember(teamId: ID!, memberId: ID!): Boolean! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    attachRBACRole(roleId: String!, memberId: ID!): Boolean! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])

    # Permission Category Mutations
    createPermissionCategory(name: String!, description: String): PermissionCategory! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    updatePermissionCategory(id: ID!, name: String!, description: String): PermissionCategory! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    deletePermissionCategory(id: ID!): Boolean! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    assignPermissionToCategory(permissionIds: [ID!]!, categoryId: ID!): BulkAssignResult! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    removePermissionFromCategory(permissionId: ID!): Permission! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  }
`;