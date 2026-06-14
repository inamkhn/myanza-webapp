import { gql } from "graphql-tag";

export const reportTypeDefs = gql`
  type ReportSubCategory {
    id: ID!
    name: String!
    description: String
  }
  enum ReportEntityType {
    POST
    COMMENT
    USER
    COMPANY
  }
  enum EntityReport {
    USER
    COMPANY
  }
  type PostReported {
    message: String!
  }
  type EntityReportResponse {
    message: String!
  }
  type ReportCategory {
    id: ID!
    name: String!
    description: String
    subcategories: [ReportSubCategory!]
  }

  extend type Query {
    getReportCategory(entityType: ReportEntityType!): [ReportCategory!]
  }
  type Mutation {
    reportPost(postId: ID!, reasonId: ID!): PostReported!
    reportEntity(
      entityId: ID!
      entityType: EntityReport!
      reasonId: ID!
    ): EntityReportResponse!
  }
`;
