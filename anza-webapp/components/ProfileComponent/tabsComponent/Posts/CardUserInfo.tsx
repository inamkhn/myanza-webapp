"use client";

import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { MoreThreeDotIcon, VerifiedBadge } from "@/components/icons";
import { formatPostTime, getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface UserInfoProps {
  name: string;
  location?: string;
  time: string;
  avatar: string | null;
  width?: number;
  height?: number;
  username?: string;
  verifiedBadge?: boolean;
}

const UserInfo: React.FC<UserInfoProps> = ({
  name,
  location,
  time,
  avatar,
  width,
  height,
  username,
  verifiedBadge,
}) => {
  const router = useRouter();
  const firstLetter = name?.charAt(0).toUpperCase();

  return (
    <div className="flex items-center space-x-3">
      {avatar ? (
        <Image
          src={getImageUrl(avatar)}
          alt={name}
          className="w-10 h-10 rounded-full"
          width={1000}
          height={1000}
          unoptimized
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            router.push(`/profile/${username}`);
          }}
        />
      ) : (
        <div
          className={`${width ? `w-${width}` : "w-10"} ${
            height ? `w-${height}` : "h-10"
          }`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            router.push(`/profile/${username}`);
          }}
        >
          <TextShowOnProfile
            firstLetter={firstLetter ?? "A"}
            width={width}
            height={height}
          />
        </div>
      )}
      <div className="w-full min-w-0 flex-1">
        <div className="w-full flex items-center justify-between space-x-2">
          <h2 className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1 truncate min-w-0">
            <span className="truncate">{name}</span>
            {verifiedBadge && (
              <span className="flex-shrink-0">
                <VerifiedBadge />
              </span>
            )}
          </h2>

          <MoreThreeDotIcon color="#3F51B5" />
        </div>
        <span className="text-xs  text-gray-500">
          {location} • {formatPostTime(time)}
        </span>
      </div>
    </div>
  );
};

export default UserInfo;
