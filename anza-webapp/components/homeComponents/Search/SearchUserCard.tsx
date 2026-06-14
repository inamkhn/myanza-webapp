"use client";

import { SearchUser } from "@/utils/searchSuggestionTypes";
import { PostCardHeader } from "../PostCard/PostCardHeader";
import {
  Author,
  EntityType,
  FollowUserResponse,
  FollowUserVars,
} from "@/utils/types";
import { VerifiedBadge } from "@/components/icons";
import { FOLLOW_USER } from "@/lib/graphql/apis";
import { useMutation } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";
import { useRouter } from "next/navigation";
interface SearchUserCardProps {
  user: SearchUser | null;
}

export default function SearchUserCard({
  user: initialUser,
}: SearchUserCardProps) {
  const [loadingUser, setLoadingUser] = useState<Record<string, boolean>>({});
  const [user, setUser] = useState<SearchUser | null>(null);
  const authUser = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const router = useRouter();
  // Follow User Mutation
  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER
  );

  // Update User State
  useEffect(() => {
    if (initialUser) {
      setUser(initialUser);
    }
  }, [initialUser]);

  // Handle Follow User
  const handleFollowUser = async (id?: string) => {
    try {
      setLoadingUser((prev) => ({ ...prev, [id as string]: true }));
      const response = await followUser({
        variables: { targetId: id as string, targetType: "USER" as EntityType },
      });
      const following = response?.data?.toggleFollow?.isFollowing ?? false;
      setUser((prev) => ({ ...prev, isFollowing: following } as SearchUser));
    } catch (error) {
      console.error("Follow user error:", error);
    } finally {
      setLoadingUser((prev) => ({ ...prev, [id as string]: false }));
    }
  };

  return (
    <>
      <div className="flex items-start gap-4 px-2 py-2 text-customTextColor">
        <PostCardHeader author={user as unknown as Author} />
        <div
          className="flex-1 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            if (!authUser?.profile) {
              setShowLoginModal(true);
              return;
            }
            router.push(`/profile/${user?.username}`);
          }}
        >
          <h4 className="font-medium text-sm flex items-center gap-1 ">
            {user?.name}{" "}
            {user?.verifiedBadge ? (
              <span>
                <VerifiedBadge />
              </span>
            ) : null}
          </h4>
          <p className="text-[#8E8E8E] text-xs">@{user?.username}</p>
          <p className="text-[#393939] text-sm mt-1 line-clamp-2">
            {user?.bio || ""}
          </p>
        </div>
        {authUser?.profile?.id !== user?.id && (
          <button
            className={`text-sm  px-4 py-1 font-medium rounded-[40px] cursor-pointer ${
              user?.isFollowing
                ? "bg-[#3F51B5] border-[#3F51B5] text-white"
                : "border border-[#3F51B5] text-[#3F51B5] bg-transparent"
            }`}
            onClick={() => {
              if (!authUser?.profile) {
                setShowLoginModal(true);
                return;
              }
              handleFollowUser(user?.id);
            }}
            disabled={loadingUser[user?.id || ""]}
          >
            {loadingUser[user?.id || ""]
              ? "..."
              : user?.isFollowing
              ? "Unfollow"
              : "Follow"}
          </button>
        )}
      </div>
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </>
  );
}
