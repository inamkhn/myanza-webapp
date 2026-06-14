import { useEffect } from "react";
import { useSubscription } from "@apollo/client/react";
import { POST_COMMENT_SUBSCRIPTION } from "@/lib/graphql/apis";
import { PostCommentedData } from "@/utils/types";

/**
 * Hook for real-time new comments on a post
 */
export function usePostCommentsSubscription(
  postId: string,
  onNewComment: (comment: PostCommentedData["postCommented"]) => void
) {
  const { data } = useSubscription<PostCommentedData>(
    POST_COMMENT_SUBSCRIPTION,
    {
      variables: { postId },
      skip: !postId, // don’t run until postId is defined
    }
  );
  useEffect(() => {
    if (data?.postCommented) {
      onNewComment(data.postCommented);
    }
  }, [data, onNewComment]);
}
