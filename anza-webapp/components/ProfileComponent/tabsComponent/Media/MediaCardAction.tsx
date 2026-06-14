import React from "react";
import { LikeIcon, MenuSavedIcon, ShareGrayIcon } from "@/components/icons";

interface PostActionsProps {
  likes: number;
  shares: number;
}

const MediaCardAction: React.FC<PostActionsProps> = ({ likes, shares }) => {
  return (
    <div className="flex items-center justify-between space-x-4 mt-3 text-gray-500 text-sm ml-13">
      <div className="flex items-center space-x-1">
        <LikeIcon />
        <span>{likes}</span>
      </div>
      <div className="flex items-center space-x-1">
        <ShareGrayIcon />
        <span>{shares}</span>
      </div>
      <div className="flex items-center space-x-1">
        <MenuSavedIcon />
      </div>
    </div>
  );
};

export default MediaCardAction;
