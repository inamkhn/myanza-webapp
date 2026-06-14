import gql from "graphql-tag";

export const feedbackTypeDefs = gql`
  
  scalar Upload

  type FeedbackReturn {
    success: Boolean!
    message: String!
  }
  type Query {
    feedbacks: [FeedbackReturn!]
  }
  type Mutation {
    addFeedback(category: String!, feedback: String, files: [Upload!]): FeedbackReturn! @auth(emailVerified: true)
  }
`;