import React from "react";
import { LikeIcon, ShareGrayIcon } from "@/components/icons";

interface PostActionsProps {
  likes: number;
  shares: number;
}

const PostActions: React.FC<PostActionsProps> = ({ likes, shares }) => {
  return (
    <div className="flex items-center justify-between space-x-4 mt-3 text-gray-500 text-sm">
      <div className="flex items-center space-x-1">
        <LikeIcon />
        <span>{likes}</span>
      </div>
      <div className="flex items-center space-x-1">
        <ShareGrayIcon />
        <span>{shares}</span>
      </div>
    </div>
  );
};

export default PostActions;
