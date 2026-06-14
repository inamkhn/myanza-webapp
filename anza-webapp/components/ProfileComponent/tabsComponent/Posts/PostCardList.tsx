import React from "react";
import { Post, Reply } from "@/utils/types";
import PostCard from "@/components/homeComponents/PostCard/PostCard";
import CommentCard from "@/components/homeComponents/PostCard/CommentModal";

interface ReplyCardListProps {
  replies?: Reply[] | Post[];
  from?: string;
  readOnly?: boolean;
  /** Own profile only: lets the author see the PROCESSING header badge on their posts. */
  showProcessingHeaderBadge?: boolean;
}

const PostCardList = ({
  replies,
  from,
  readOnly = false,
  showProcessingHeaderBadge = false,
}: ReplyCardListProps) => {
  return (
    <div className="mb-10 lg:mb-0">
      {from ? (
        // ✅ Handle Reply[]
        <div className="">
          {(replies as Reply[])?.map((reply, index) => (
            <div key={index} className="py-3 border-b border-gray-200 relative">
              <PostCard post={reply.post} from="Replies" readOnly={readOnly} />
              <div
                className={`absolute left-4 top-13 bottom-20 border-r border-r-gray-300`}
              ></div>
              <div>
                {/* Show parentComment first if it exists */}
                {reply.parentComment && (
                  <div className="mb-2">
                    <CommentCard
                      comment={reply.parentComment}
                      postId={reply.post.id}
                      post={reply.post}
                      readOnly={readOnly}
                    />
                  </div>
                )}
                {/* Then show the main comment */}
                <CommentCard
                  comment={reply.comment}
                  postId={reply.post.id}
                  post={reply.post}
                  readOnly={readOnly}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        // ✅ Handle Post[]
        <div className="">
          {(replies as Post[])?.map((post, index) => (
            <div key={post.id || index} className="py-2">
              <PostCard
                key={post.id || index}
                post={post}
                readOnly={readOnly}
                showProcessingHeaderBadge={showProcessingHeaderBadge}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PostCardList;
