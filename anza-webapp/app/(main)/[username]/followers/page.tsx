"use client";

import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { VerifiedBadge } from "@/components/icons";
import client from "@/lib/apollo-client";
import { FOLLOW_USER, MY_FOLLOWERS, GET_ENTITY } from "@/lib/graphql/apis";
import { getImageUrl } from "@/utils/Helper";
import {
  EntityType,
  FollowUserResponse,
  FollowUserVars,
  MyFollowersResponse,
  MyFollowersVars,
  GetEntityResponse,
  GetEntityVars,
} from "@/utils/types";
import { useMutation, useQuery } from "@apollo/client/react";
import Image from "next/image";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { EntityType as EntityTypeEnum } from "@/utils/enum";
import LoginModal from "@/components/common/LoginModal";

export default function FollowersPage() {
  const router = useRouter();
  const params = useParams();
  const routeUsername = params?.username as string | undefined;
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [verified] = useState<boolean | undefined>(undefined);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);

  // Detect if logged-in user owns this username
  const isOwnUserProfile =
    !!currentUser?.profile &&
    (currentUser.profile.username === routeUsername ||
      currentUser.profile.displayName === routeUsername);

  const isOwnCompanyProfile =
    !!currentUser?.profile &&
    !!currentUser.companies?.find((c) => c.displayName === routeUsername);

  // Fetch entity if not own profile
  const isValidRouteUsername =
    routeUsername &&
    typeof routeUsername === "string" &&
    routeUsername.trim() !== "";
  const { data: entityData } = useQuery<GetEntityResponse, GetEntityVars>(
    GET_ENTITY,
    {
      variables: {
        searchKey: isValidRouteUsername ? routeUsername : "",
        entityType: "USER",
      },
      skip: !isValidRouteUsername || isOwnUserProfile || isOwnCompanyProfile,
      fetchPolicy: "network-only",
    },
  );

  // Determine entityId and entityType
  let entityId: string | undefined;
  let entityType: EntityType | undefined;

  if (isOwnUserProfile) {
    // Current user profile - don't pass entityId/entityType (API will use current user)
    entityId = undefined;
    entityType = undefined;
  } else if (isOwnCompanyProfile) {
    // Current company profile
    const company = currentUser.companies?.find(
      (c) => c.displayName === routeUsername,
    );
    entityId = company?.id;
    entityType = EntityTypeEnum.COMPANY;
  } else {
    // Other user/company profile
    const entity = entityData?.getEntity;
    if (entity) {
      entityId = entity.id;
      entityType =
        entity.__typename === "PublicCompany"
          ? EntityTypeEnum.COMPANY
          : EntityTypeEnum.USER;
    }
  }

  const { data, loading, fetchMore } = useQuery<
    MyFollowersResponse,
    MyFollowersVars
  >(MY_FOLLOWERS, {
    variables: {
      limit: 10,
      verified: verified,
      entityId: entityId,
      entityType: entityType,
    },
    skip: !routeUsername,
    notifyOnNetworkStatusChange: true,
  });

  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );
  const [loadingId, setLoadingId] = useState<string | null>(null); // track which follower is loading
  const [hoveredId, setHoveredId] = useState<string | null>(null); // track which row is hovered (for Unfollow label)

  const formatBio = (v: unknown) => {
    const s = typeof v === "string" ? v : "";
    const oneLine = s.replace(/\s+/g, " ").trim();
    if (!oneLine) return "";
    return oneLine.length > 160 ? `${oneLine.slice(0, 160)}…` : oneLine;
  };

  const loaderRef = useRef<HTMLDivElement | null>(null);

  // 👉 Infinite scroll logic
  useEffect(() => {
    const currentLoader = loaderRef.current;
    if (!currentLoader) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target.isIntersecting && data?.entityFollowers?.hasMore) {
          fetchMore({
            variables: {
              limit: 10,
              cursor: data.entityFollowers.nextCursor ?? undefined,
              verified: verified,
              entityId: entityId,
              entityType: entityType,
            },
            updateQuery: (prev, { fetchMoreResult }) => {
              if (!fetchMoreResult) return prev;

              return {
                entityFollowers: {
                  ...fetchMoreResult.entityFollowers,
                  edge: [
                    ...prev.entityFollowers.edge,
                    ...fetchMoreResult.entityFollowers.edge,
                  ],
                },
              };
            },
          });
        }
      },
      { threshold: 1.0 },
    );

    observer.observe(currentLoader);

    return () => {
      if (currentLoader) observer.unobserve(currentLoader);
    };
  }, [data, fetchMore, verified, entityId, entityType]);

  // 👉 Follow User handler
  const handleFollowUser = async (id: string) => {
    try {
      setLoadingId(id);
      const response = await followUser({
        variables: { targetId: id, targetType: "USER" as EntityType },
      });

      const following = response?.data?.toggleFollow?.isFollowing ?? false;

      // ✅ Safely update Apollo cache instead of mutating `data`
      const existingData = client.readQuery<MyFollowersResponse>({
        query: MY_FOLLOWERS,
        variables: {
          limit: 10,
          verified: verified,
          entityId: entityId,
          entityType: entityType,
        },
      });

      if (existingData) {
        const updatedEdges = existingData.entityFollowers.edge.map((edge) => {
          if (edge.user?.id === id) {
            return { ...edge, user: { ...edge.user, isFollowing: following } };
          }
          if (edge.company?.id === id) {
            return {
              ...edge,
              company: { ...edge.company, isFollowing: following },
            };
          }
          return edge;
        });

        client.writeQuery<MyFollowersResponse>({
          query: MY_FOLLOWERS,
          variables: {
            limit: 10,
            verified: verified,
            entityId: entityId,
            entityType: entityType,
          },
          data: {
            entityFollowers: {
              ...existingData.entityFollowers,
              edge: updatedEdges,
            },
          },
        });
      }
    } catch (err) {
      console.error("Follow user error:", err);
    } finally {
      setLoadingId(null);
    }
  };

  if (loading && !data) {
    // Initial Skeleton loader
    return (
      <div className="space-y-4 p-1 md:p-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between animate-pulse"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-200" />
              <div>
                <div className="w-32 h-4 bg-gray-200 rounded mb-2" />
                <div className="w-24 h-3 bg-gray-200 rounded" />
              </div>
            </div>
            <div className="w-20 h-6 bg-gray-200 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  // 👉 Empty state if no followers
  if (
    !loading &&
    (!data?.entityFollowers?.edge || data.entityFollowers.edge.length === 0)
  ) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <p className="text-md md:text-lg font-semibold text-gray-800">
          {isOwnUserProfile || isOwnCompanyProfile
            ? "You don't have any followers yet"
            : "No followers yet"}
        </p>
        <p className="text-xs md:text-sm text-gray-500 mt-2">
          When someone follows this account, they&apos;ll appear here. Start
          engaging with others to grow your followers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-1 md:p-4">
      {data?.entityFollowers?.edge?.map((edge, index: number) => {
        if (!edge.user && !edge.company) return null;

        const isUser = !!edge.user;
        const followerId = isUser ? edge.user!.id : edge.company!.id;
        const followerName = isUser ? edge.user!.name : edge.company!.name;
        const followerUsername = isUser
          ? edge.user!.username
          : edge.company!.name || "";
        const followerImage = isUser
          ? edge.user!.profileImage
          : edge.company!.logo;
        const followerVerified = isUser
          ? edge.user!.verifiedBadge
          : edge.company!.verifiedBadge;
        const followerBio = formatBio(
          isUser ? edge.user!.bio : edge.company!.description,
        );
        const isFollowing = isUser
          ? edge.user!.isFollowing
          : edge.company!.isFollowing;

        return (
          <div key={index} className="flex items-center justify-between">
            {/* Avatar */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {followerImage ? (
                <Image
                  src={
                    followerImage
                      ? getImageUrl(followerImage)
                      : "/images/defaultProfile.jpg"
                  }
                  alt="Profile"
                  width={40}
                  height={40}
                  unoptimized
                  className="rounded-full w-10 h-10 border border-white cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(
                      `/${isUser ? "profile" : "company"}/${followerUsername}`,
                    );
                  }}
                />
              ) : (
                <div
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(
                      `/${isUser ? "profile" : "company"}/${followerUsername}`,
                    );
                  }}
                >
                  <TextShowOnProfile
                    firstLetter={followerName?.charAt(0).toUpperCase() ?? "A"}
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#1C1C1C] text-sm flex items-center gap-1 truncate">
                  {followerName} {followerVerified && <VerifiedBadge />}
                </p>
                <p className="text-sm text-[#8E8E8E] truncate">
                  @{followerUsername}
                </p>
                <p className="text-[#8E8E8E] text-xs truncate">
                  {followerBio}
                </p>
              </div>
            </div>
            {/* Button */}
            {!isFollowing ? (
              <>
                {currentUser?.profile?.username !== followerUsername && (
                  <button
                    disabled={
                      loadingId === followerId || edge.user?.canFollow === false
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!currentUser?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      handleFollowUser(followerId);
                    }}
                    className={`${
                      edge.user?.canFollow === false
                        ? "disabled:opacity-50 disabled:cursor-not-allowed"
                        : ""
                    } flex-shrink-0 px-4 py-1.5 text-sm border-[#3F51B5] border text-[#3F51B5] rounded-[40px] disabled:opacity-50 cursor-pointer`}
                  >
                    {loadingId === followerId
                      ? "Following..."
                      : isOwnUserProfile
                        ? "Follow back"
                        : "Follow"}
                  </button>
                )}
              </>
            ) : (
              <button
                disabled={loadingId === followerId}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!currentUser?.profile) {
                    setShowLoginModal(true);
                    return;
                  }
                  handleFollowUser(followerId);
                }}
                onMouseEnter={() => setHoveredId(followerId)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex-shrink-0 px-4 py-1.5 text-sm bg-[#3F51B5] rounded-[40px] border transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isFollowing
                    ? hoveredId === followerId
                      ? "bg-red-500 text-white border-red-500" // red only for hovered row
                      : "text-white border-[#3F51B5]" // blue when following
                    : "text-white border-[#3F51B5]"
                }`}
              >
                {loadingId === followerId
                  ? "Loading..."
                  : hoveredId === followerId
                    ? "Unfollow"
                    : "Following"}
              </button>
            )}
          </div>
        );
      })}

      {/* Sentinel for infinite scroll; show spinner only when actually loading more */}
      {data?.entityFollowers?.hasMore && (
        <div ref={loaderRef} className="flex justify-center py-4 min-h-[40px]">
          {loading && data?.entityFollowers?.edge?.length && (
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          )}
        </div>
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </div>
  );
}
