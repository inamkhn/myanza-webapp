/* eslint-disable react/prop-types */
"use client";
import React from "react";

interface Comment {
  id: string;
  author: string;
  avatarUrl?: string;
  content: string;
  replies?: Comment[];
}

interface CommentThreadProps {
  comments: Comment[];
}

const CommentThread: React.FC<CommentThreadProps> = ({ comments }) => {
  return (
    <div className="space-y-4 pl-4 relative">
      {comments.map((comment) => (
        <CommentItem key={comment.id} comment={comment} depth={0} />
      ))}
    </div>
  );
};

interface CommentItemProps {
  comment: Comment;
  depth: number;
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, depth }) => {
  const { author, content, avatarUrl, replies = [] } = comment;

  // Avatar size
  const avatarSize = "w-10 h-10";
  const connectorOffset = "ml-5"; // horizontal connector length

  return (
    <div
      className={`relative flex items-start gap-3 ${depth > 0 ? "pl-8" : ""}`}
    >
      {/* Vertical Connector Line (for replies only) */}
      {depth > 0 && (
        <div className="absolute left-0 top-0 bottom-0 w-px bg-gray-300">
          {/* Horizontal Connector Line */}
          <div
            className={`absolute top-0 left-0 h-px bg-gray-300 w-5 -translate-y-5 ${connectorOffset}`}
          ></div>
        </div>
      )}

      {/* User Avatar */}
      <div
        className={`flex-shrink-0 ${avatarSize} rounded-full overflow-hidden border-2 border-white shadow-sm`}
      >
        <img
          src={avatarUrl || "https://via.placeholder.com/40"}
          alt={author}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Comment Content */}
      <div className="flex-1 min-w-0">
        <div className="bg-gray-100 rounded-lg px-4 py-2 text-sm">
          <p className="font-semibold text-gray-800">{author}</p>
          <p className="text-gray-700 mt-1">{content}</p>
        </div>

        {/* Nested Replies */}
        {replies.length > 0 && (
          <div className="mt-2 space-y-4 pl-4 relative border-l-2 border-gray-300">
            {replies.map((reply) => (
              <CommentItem key={reply.id} comment={reply} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentThread;
