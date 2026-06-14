import { PostsElasticRepository } from "../../modules/post/es.post";
import { PostRepository } from "../../modules/post/post.repository";
import { POST_ENGAGEMENT_WEIGHTS } from "./engagement";

type EngagementAction =
  | "VIEW"
  | "LIKE"
  | "UNLIKE"
  | "COMMENT"
  | "SHARE"
  | "REPOST"
  | "SAVE";

export class PostEngagementService {
  private postRepository = new PostRepository();
  private postElasticRepository = new PostsElasticRepository();
  async apply(postId: string, action: EngagementAction, skipElasticsearchUpdate = false) {
    const weight = POST_ENGAGEMENT_WEIGHTS[action];
    if (!weight) return;

    const update: any = {
      engagementScore: {
        increment: weight,
      },
    };

    await this.postRepository.updatePostEngagementScore(postId, update);
    
    if (!skipElasticsearchUpdate) {
      await this.postElasticRepository.updateEngagementScoreInES(postId, action);
    }
  }
}
