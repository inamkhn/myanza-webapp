import { gql } from "graphql-tag";

export const activityLogTypeDefs = gql`

  extend type Query {
    activityLogs(cursor: ID, limit: Int = 10): Boolean! @auth(emailVerified: true) 
  }
`;
