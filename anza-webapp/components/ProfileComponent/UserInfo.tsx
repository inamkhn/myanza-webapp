"use client";
import { MdOutlineCalendarMonth } from "react-icons/md";
import moment from "moment-timezone";
import { useRouter } from "next/navigation";
import { VerifiedBadge } from "../icons";
import { CompanyProfile, UserProfile } from "@/redux/store/slices/authSlices";
import { PublicUser, PublicCompany } from "@/utils/types";

type ProfileUnion = UserProfile | CompanyProfile | PublicUser | PublicCompany;

export default function UserInfo({
  currentUser,
  followCount,
  followingCount,
}: {
  currentUser: ProfileUnion;
  followCount: number | null;
  followingCount: number | null;
}) {
  const router = useRouter();
  // Get user's timezone dynamically
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Helper functions to safely access properties based on type
  const getName = () => {
    if (currentUser?.__typename === "PublicCompany") {
      return (currentUser as PublicCompany).displayName;
    }
    return "name" in currentUser && currentUser.name ? currentUser.name : null;
  };

  const getUsername = () => {
    if (currentUser?.__typename === "PublicCompany") {
      return (currentUser as PublicCompany).displayName;
    }
    return "username" in currentUser && currentUser.username
      ? currentUser.username
      : "displayName" in currentUser && currentUser.displayName
        ? currentUser.displayName
        : null;
  };

  const getCreatedAt = () => {
    if (currentUser?.__typename === "CompanyProfile") {
      return null; // CompanyProfile doesn't have createdAt
    }
    return "createdAt" in currentUser && currentUser.createdAt
      ? currentUser.createdAt
      : null;
  };

  const formattedTime = getCreatedAt()
    ? moment.tz(Number(getCreatedAt()), userTimezone).format("MMMM YYYY")
    : null;

  const name = getName();
  const username = getUsername();

  return (
    <div className="">
      <h1 className="text-md xl:text-xl font-bold text-[#1C1C1C] flex items-center gap-1">
        {name}
        {currentUser?.verifiedBadge && (
          <span>
            <VerifiedBadge />
          </span>
        )}
      </h1>
      <p className="text-gray-500">{username && `@${username}`}</p>
      <div className="flex gap-4 text-sm mt-2 text-gray-600">
        <span
          className="cursor-pointer hover:underline"
          onClick={() => username && router.push(`/${username}/following`)}
        >
          <strong className="text-[#1C1C1C]">
            {followingCount !== null
              ? followingCount
              : "following" in currentUser &&
                  currentUser.following !== undefined
                ? currentUser.following
                : 0}
          </strong>{" "}
          Following
        </span>
        <span
          className="cursor-pointer hover:underline"
          onClick={() => username && router.push(`/${username}/followers`)}
        >
          <strong className="text-[#1C1C1C]">
            {followCount !== null
              ? followCount
              : "followers" in currentUser &&
                  currentUser.followers !== undefined
                ? currentUser.followers
                : 0}
          </strong>{" "}
          Followers
        </span>
      </div>
      {(currentUser as UserProfile)?.bio && (
        <div className="mt-2">
          <p className="text-xs text-[#717171] line-clamp-2">
            {(currentUser as UserProfile)?.bio}
          </p>
        </div>
      )}
      {(currentUser as UserProfile)?.location &&
        (currentUser as UserProfile)?.location !== "" && (
          <div className="mt-1">
            <p className="text-xs text-btnColor line-clamp-2">
              {(currentUser as UserProfile)?.location}
            </p>
          </div>
        )}
      {formattedTime && (
        <div className="flex items-center text-xs text-gray-500 mt-1">
          <span className="flex items-center gap-2">
            <MdOutlineCalendarMonth />
            {`Joined ${formattedTime}`}
          </span>
        </div>
      )}
    </div>
  );
}
