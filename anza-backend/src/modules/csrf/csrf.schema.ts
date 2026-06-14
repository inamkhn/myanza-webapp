import { gql } from "graphql-tag";

export const csrfTypeDefs = gql`
  type CSRFToken {
    token: String!
    environment: String!
    enabled: Boolean!
  }

  type CSRFStatus {
    enabled: Boolean!
    environment: String!
    message: String!
  }

  extend type Query {
    getCSRFToken: CSRFToken!
    getCSRFStatus: CSRFStatus!
  }
`;
