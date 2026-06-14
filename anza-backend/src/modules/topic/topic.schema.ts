import { gql } from "graphql-tag";

export const topicTypeDefs = gql`
  scalar Upload

  type Topic {
    id: ID!
    topic: String
    score: Float
    isFollowing: Boolean
    followers: Int
  }
  type toggleTopicFollow {
    message: String
    following: Boolean
    topic: String
  }
  type TopicConnection {
    topics: [Topic!]!
    nextCursor: String
    hasMore: Boolean!
  }

  extend type Query {
    trendingTopics(limit: Int = 10): [Topic!]
    followedTopics(cursor: ID, limit: Int = 10): TopicConnection
      @auth(emailVerified: true)
    searchTopic(query: String, cursor: ID, limit: Int = 10): TopicConnection
  }

  extend type Mutation {
    toggleTopicFollow(topic: String): toggleTopicFollow
      @auth(emailVerified: true)
  }
`;
