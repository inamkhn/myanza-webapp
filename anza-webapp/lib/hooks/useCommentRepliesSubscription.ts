// src/hooks/useCommentRepliesSubscription.ts
import { useEffect } from "react";
import { POST_COMMENT_REPLIED_SUBSCRIPTION } from "@/lib/graphql/apis";
import { PostCommentRepliedData } from "@/utils/types";
import { useSubscription } from "@apollo/client/react";

/**
 * Hook to listen for new replies on a specific comment
 */
export function useCommentRepliesSubscription(
  commentId: string,
  onReply: (reply: PostCommentRepliedData["postCommentReplied"]) => void
) {
  const { data } = useSubscription<PostCommentRepliedData>(
    POST_COMMENT_REPLIED_SUBSCRIPTION,
    {
      variables: { commentId },
      skip: !commentId, // don’t start until commentId exists
    }
  );

  useEffect(() => {
    if (data?.postCommentReplied) {
      onReply(data.postCommentReplied);
    }
  }, [data, onReply]);
}
