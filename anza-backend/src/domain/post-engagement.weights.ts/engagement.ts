export const POST_ENGAGEMENT_WEIGHTS = {
  VIEW: 0.1,
  LIKE: 2,
  UNLIKE: -2,
  COMMENT: 3,
  SHARE: 4,
  REPOST: 4.5,
  SAVE: 5,
} as const;

export type PostEngagementAction = keyof typeof POST_ENGAGEMENT_WEIGHTS;
