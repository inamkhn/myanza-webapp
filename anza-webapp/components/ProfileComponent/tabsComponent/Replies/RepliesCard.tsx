import React from "react";
import {
  LikeIcon,
  MenuSavedIcon,
  MessageIcon,
  MoreThreeDotIcon,
  ShareGrayIcon,
} from "@/components/icons";
import Image from "next/image";

interface ReplyCardProps {
  user: {
    name: string;
    location: string;
    avatar: string;
  };
  content: string;
  replyTo: string | null;
}

const ReplyCard: React.FC<ReplyCardProps> = ({ user, content, replyTo }) => {
  return (
    <div className="py-4 relative">
      <div className="flex items-start space-x-3">
        <Image
          src={user.avatar}
          alt={user.name}
          className="w-10 h-10 rounded-full"
          width={1000}
          height={1000}
          unoptimized
        />
        <div className="flex-1">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="font-semibold text-sm text-[#1C1C1C]">
                {user.name}
              </h2>
              <p className="text-xs text-gray-500">
                {user.location} • 1 hr ago
              </p>
            </div>
            <MoreThreeDotIcon color="#3F51B5" />
          </div>
          <p className="text-sm text-gray-800 mt-2">
            {replyTo && (
              <span className="text-blue-600 font-medium">@{replyTo} </span>
            )}
            {content}
          </p>
          <div className="flex items-center justify-between space-x-6 text-gray-500 text-sm mt-3">
            <div className="flex items-center space-x-1">
              <LikeIcon /> <span>112</span>
            </div>
            <div className="flex items-center space-x-1">
              <MessageIcon /> <span>16</span>
            </div>
            <div className="flex items-center space-x-1">
              <ShareGrayIcon /> <span>5</span>
            </div>
            <div className="flex items-center space-x-1">
              <MenuSavedIcon /> <span>5</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReplyCard;
