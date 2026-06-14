import { GraphQLError } from "graphql";
import { FeedbackService } from "./feedback.service";

const feedbackService = new FeedbackService();


export const feedbackResolvers = {
  Query: {
    feedbacks: async () => {
      return [];
    },
  },
  Mutation: {
    addFeedback: async (_: any, { category, feedback, files }: any, { user }: any) => {
      try{
        return await feedbackService.addFeedback(user.username,category, feedback, files);
      }catch(error){
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
  },
};