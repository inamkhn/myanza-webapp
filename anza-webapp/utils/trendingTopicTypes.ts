export interface TrendingTopic {
    followers: number;
    lastUpdated: string;  // or Date if you convert it
    score: number;
    topic: string;
  }
  
  export interface TrendingTopicsQueryData {
    trendingTopics: TrendingTopic[];
  }
  
  export interface TrendingTopicsQueryVariables {
    limit?: number;
  }

  export interface ToggleTrendingTopicFollowResponse {
    toggleTopicFollow: {
      following: boolean;
      message: string;
      topic: string;
    };
  }
  
  export interface ToggleTrendingTopicFollowVars {
    topic: string;
  }