"use client";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { VerifiedBadge } from "@/components/icons";
import { FOLLOW_USER } from "@/lib/graphql/apis";
import { getImageUrl } from "@/utils/Helper";
import {
  EntityType,
  FollowUserResponse,
  FollowUserVars,
  GetFollowSuggestion,
} from "@/utils/types";
import { useMutation } from "@apollo/client/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";

const FollowPeopleCard = ({
  followSuggestions,
}: {
  followSuggestions: GetFollowSuggestion["followSuggestions"];
}) => {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  // ✅ Store follow state and loading state per user
  const [followState, setFollowState] = useState<
    Record<string, { isFollowing: boolean; loading: boolean }>
  >({});

  const [hovered, setHovered] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER
  );

  const handleFollowUser = async (id: string) => {
    try {
      setFollowState((prev) => ({
        ...prev,
        [id]: { ...prev[id], loading: true },
      }));

      const response = await followUser({
        variables: { targetId: id, targetType: "USER" as EntityType },
      });

      const following = response?.data?.toggleFollow?.isFollowing ?? false;

      setFollowState((prev) => ({
        ...prev,
        [id]: { isFollowing: following, loading: false },
      }));
    } catch (err) {
      console.error("Follow user error:", err);
      setFollowState((prev) => ({
        ...prev,
        [id]: { ...prev[id], loading: false },
      }));
    }
  };

  return (
    <div className="px-2 2xl:px-2 py-2 rounded-3xl border border-[#C6C6C6] shadow-sm">
      <h2 className="font-bold text-lg mb-4 text-[#1C1C1C]">Follow people</h2>

      {followSuggestions?.map((person, index) => {
        const userState = followState[person.id] || {
          isFollowing: false,
          loading: false,
        };
        const isFollowing = userState.isFollowing;
        const loading = userState.loading;

        return (
          <div
            key={person?.id || index}
            className="flex items-center justify-between mb-4"
          >
            <div className="flex items-center gap-1">
              {person?.profileImage ? (
                <Image
                  src={
                    getImageUrl(person.profileImage) ||
                    "/images/defaultProfile.jpg"
                  }
                  alt={person.name || "Profile"}
                  className="w-8 h-8 lg:w-10 lg:h-10 rounded-full cursor-pointer"
                  width={40}
                  height={40}
                  unoptimized

                  onError={(e) => {
                    // Fallback to default image if URL fails to load
                    const target = e.target as HTMLImageElement;
                    if (target.src !== "/images/defaultProfile.jpg") {
                      target.src = "/images/defaultProfile.jpg";
                    }
                  }}
                  onClick={() => {
                    // if (!user?.profile) {
                    //   setShowLoginModal(true);
                    //   return;
                    // }
                    router.push(`/profile/${person?.username}`);
                  }}
                />
              ) : (
                <div
                  className="cursor-pointer"
                  onClick={() => {
                    // if (!user?.profile) {
                    //   setShowLoginModal(true);
                    //   return;
                    // }
                    router.push(`/profile/${person?.username}`);
                  }}
                >
                  <TextShowOnProfile
                    firstLetter={person?.name?.charAt(0).toUpperCase() ?? "A"}
                    width={isMobile ? 8 : 10}
                    height={isMobile ? 8 : 10}
                  />
                </div>
              )}
              <div
                className="cursor-pointer flex-1 min-w-0"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/profile/${person?.username}`);
                }}
              >
                <p className="font-medium text-[10px] lg:text-sm text-[#1C1C1C] flex items-center gap-1 truncate">
                <span>
                {person.name.length > 14
                  ? person.name.slice(0, 14) + "..."
                  : person.name}
              </span>
                  <span className="flex-shrink-0">{person?.verifiedBadge && <VerifiedBadge />}</span>
                </p>
                <p className="text-[10px] lg:text-xs text-gray-500 truncate">
                  @{person.username}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!user?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                handleFollowUser(person.id);
              }}
              disabled={loading}
              onMouseEnter={() => setHovered(person.id)}
              onMouseLeave={() => setHovered(null)}
              className={`px-2 lg:px-4 lg:py-0.5 rounded-[40px] border transition-colors duration-200 cursor-pointer
                ${
                  isFollowing
                    ? hovered === person.id
                      ? "bg-red-500 text-white border-red-500"
                      : "bg-[#3F51B5] text-white border-[#3F51B5]"
                    : "text-[#3F51B5] border-[#3F51B5] bg-transparent"
                }`}
            >
              {loading
                ? `${isFollowing ? "Unfollowing..." : "Following..."}`
                : isFollowing
                ? hovered === person.id
                  ? "Unfollow"
                  : "Following"
                : "Follow"}
            </button>
          </div>
        );
      })}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </div>
  );
};

export default FollowPeopleCard;
