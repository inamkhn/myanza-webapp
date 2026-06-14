import gql from "graphql-tag";

export const authTypeDefs = gql`
  directive @auth(
    roles: [String]
    permissions: [String]
    emailVerified: Boolean = false
  ) on FIELD_DEFINITION

  type DashboardAuthUser {
    id: ID!
    username: String!
    name: String!
    profileImage: String
   }
   input LoginInput {
    email: String!
    password: String!
   }

  type Query {
    profile: Boolean! @auth(emailVerified: true) 
    # @verificationSession
  }

  type Mutation {
    loginDashboard(input: LoginInput): DashboardAuthUser!
    logout: Boolean! @auth

  }`;