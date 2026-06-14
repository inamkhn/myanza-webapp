"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@apollo/client/react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { getImageUrl } from "@/utils/Helper";
import { VerifiedBadge, LikeGrayIcon, SearchIcon, CloseButtonWithoutBorderIcon } from "@/components/icons";
import { GET_POST_LIKES, FOLLOW_USER } from "@/lib/graphql/apis";
import type {
  GetPostLikesResponse,
  GetPostLikesVars,
  PostLikeItem,
} from "@/utils/types";
import { isPostLikeUser } from "@/utils/types";
import type { FollowUserResponse, FollowUserVars } from "@/utils/types";
import { EntityType } from "@/utils/enum";
import { useRouter } from "next/navigation";
import LoginModal from "@/components/common/LoginModal";

type FilterTab = "All" | "Users" | "Companies";

interface LikesDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  likesCount: number;
  onLikeClick?: () => void | Promise<void>;
}

function LikerRowSkeleton() {
  return (
    <div className="flex items-center justify-between py-3 animate-pulse">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-full bg-gray-200 flex-shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
      <div className="w-20 h-8 rounded-full bg-gray-200 flex-shrink-0" />
    </div>
  );
}

export default function LikesDetailModal({
  isOpen,
  onClose,
  postId,
  likesCount,
  onLikeClick,
}: LikesDetailModalProps) {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("All");
  const [loadingFollowId, setLoadingFollowId] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const { data, loading, error, refetch } = useQuery<
    GetPostLikesResponse,
    GetPostLikesVars
  >(GET_POST_LIKES, {
    variables: { postId, limit: 50 },
    // Don't skip when likesCount is 0; after the first like we need to refetch
    // and show the liker list without closing the modal.
    skip: !isOpen || !postId,
    notifyOnNetworkStatusChange: true,
    // Avoid showing stale cached likes after unlike/like toggles.
    fetchPolicy: "network-only",
  });

  useEffect(() => {
    if (isOpen && postId) {
      refetch();
    }
  }, [isOpen, postId, refetch]);

  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );

  const likes = data?.postLikes?.likes ?? [];
  const filteredLikes = useMemo(() => {
    let list = likes;
    if (filterTab === "Users") list = list.filter(isPostLikeUser);
    if (filterTab === "Companies")
      list = list.filter((e) => !isPostLikeUser(e));
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item) => {
        const name = isPostLikeUser(item)
          ? `${item.name ?? ""} ${item.username ?? ""}`
          : `${item.name ?? ""} ${item.displayName ?? ""}`;
        return name.toLowerCase().includes(q);
      });
    }
    return list;
  }, [likes, filterTab, searchQuery]);

  const handleFollow = async (targetId: string, targetType: EntityType) => {
    if (!user?.profile) {
      setShowLoginModal(true);
      return;
    }
    setLoadingFollowId(targetId);
    try {
      await followUser({
        variables: { targetId, targetType },
      });
      refetch();
    } catch (e) {
      // ignore
    } finally {
      setLoadingFollowId(null);
    }
  };

  const handleRowClick = (item: PostLikeItem) => {
    const isUser = isPostLikeUser(item);
    const username = isUser
      ? item.username
      : (item.name ?? item.displayName ?? "");
    const path = isUser ? `/profile/${username}` : `/company/${username}`;
    router.push(path);
    onClose();
  };

  if (!isOpen) return null;

  const content = (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-2 md:px-0"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4-100">
          <div className="flex items-start justify-end relative">
            <button
              type="button"
              onClick={onClose}
              className=" rounded-full focus:outline-none focus:ring-2 focus:ring-btnColor/30 text-gray-500 hover:text-gray-700 transition-colors absolute right-3 top-3 cursor-pointer"
              aria-label="Close"
            >
                       <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M18 6L6 18M6 6l12 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
            </button>
          </div>

          {/* Search (only when likes exist) */}
          {likes.length > 0 && (
            <div className="mt-10 relative px-4">
              {!searchFocused && (
                <span className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-gray-400">
                  <SearchIcon className="h-5 w-5" />
                </span>
              )}
              <input
                type="text"
                placeholder={searchFocused ? "" : "Search"}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className={`w-full py-2 border border-gray-300 text-gray-500 rounded-3xl text-sm focus:outline-none ${
                  searchFocused ? "pl-4 pr-4" : "pl-8 pr-4"
                }`}
              />
            </div>
          )}
        </div>

        {/* Content */}
        <div
          className={`flex-1 overflow-y-auto min-h-0 p-4 ${
            likes.length === 0 ? "pt-6" : ""
          }`}
        >
          {loading && !data ? (
            /* Loading skeletons */
            <div className="space-y-1">
              {Array.from({ length: 7 }).map((_, i) => (
                <LikerRowSkeleton key={i} />
              ))}
            </div>
          ) : error ? (
            <div className="py-8 text-center text-gray-500 text-sm">
              Could not load likes. You can close and try again.
            </div>
          ) : likes.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#3F51B5]/30 flex items-center justify-center mb-4 bg-[#3F51B5]/5">
                <LikeGrayIcon color="#3F51B5" />
              </div>
              <p className="text-lg font-semibold text-gray-900 mb-1">
                No applause yet
              </p>
              <p className="text-sm text-gray-500 mb-6 max-w-xs">
                Be the first to applaud this post. Show your appreciation for
                this content.
              </p>
              {onLikeClick && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user?.profile) {
                      setShowLoginModal(true);
                      return;
                    }
                    Promise.resolve(onLikeClick())
                      .then(() => refetch())
                      .catch(() => {
                        // ignore
                      });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3F51B5] text-white text-sm font-medium rounded-full hover:bg-[#3346a0] transition-colors"
                >
                  <LikeGrayIcon color="#fff" />
                  Applaud Post
                </button>
              )}
            </div>
          ) : filteredLikes.length === 0 ? (
            <div className="py-8 text-center text-gray-500 text-sm">
              {searchQuery.trim()
                ? "No matching applause."
                : "No applause to show."}
            </div>
          ) : (
            <div className="space-y-0 divide-y divide-gray-100">
              {filteredLikes.map((item, index) => {
                const isUser = isPostLikeUser(item);
                const id = item.id;
                const name = isUser
                  ? item.name
                  : (item.displayName ?? item.name ?? "");
                const username = isUser ? item.username : (item.name ?? "");
                const displayHandle = isUser
                  ? `@${username}`
                  : name || username;
                const image = isUser ? item.profileImage : item.logo;
                const verified = item.verifiedBadge;
                const isFollowing = item.isFollowing;
                const targetType: EntityType = isUser
                  ? EntityType.USER
                  : EntityType.COMPANY;
                const isCurrentUser =
                  user?.profile?.id === id ||
                  user?.profile?.username === username;

                return (
                  <div
                    key={`${id}-${index}`}
                    className="flex items-center justify-between py-3 gap-3 cursor-pointer group"
                    onClick={() => handleRowClick(item)}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {image ? (
                        <Image
                          src={getImageUrl(image)}
                          alt=""
                          width={40}
                          height={40}
                          unoptimized
                          className="rounded-full w-10 h-10 object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#3F51B5] flex items-center justify-center text-white font-semibold text-sm">
                          {(name || "?")[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-gray-900 text-sm truncate flex items-center gap-1">
                          {name || "—"}
                          {verified && (
                            <span className="flex-shrink-0">
                              <VerifiedBadge />
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-gray-500 truncate">
                          @{username || ""}
                        </p>
                        <p className="text-sm text-gray-500 truncate">
                          {item.bio ?? item.location ?? ""}
                        </p>
                      </div>
                    </div>
                    {!isCurrentUser && (
                      <button
                        type="button"
                        disabled={loadingFollowId === id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFollow(id, targetType);
                        }}
                        className={`flex-shrink-0 px-4 py-1.5 text-sm font-medium rounded-full transition-colors ${
                          isFollowing
                            ? "bg-[#E8EAF6] text-[#3F51B5]"
                            : "bg-[#3F51B5] text-white hover:bg-[#3346a0]"
                        } disabled:opacity-50`}
                      >
                        {loadingFollowId === id
                          ? "…"
                          : isFollowing
                            ? "Following"
                            : "Follow"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={setShowLoginModal}
        />
      )}
    </div>
  );

  return createPortal(content, document.body);
}
