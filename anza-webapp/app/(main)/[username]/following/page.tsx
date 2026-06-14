"use client";

import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { VerifiedBadge } from "@/components/icons";
import client from "@/lib/apollo-client";
import { MY_FOLLOWING, FOLLOW_USER, GET_ENTITY } from "@/lib/graphql/apis";
import { EntityType as EntityTypeEnum } from "@/utils/enum";
import { getImageUrl } from "@/utils/Helper";
import {
  FollowUserResponse,
  FollowUserVars,
  MyFollowingResponse,
  MyFollowingVars,
  EntityType,
  GetEntityResponse,
  GetEntityVars,
} from "@/utils/types";
import { useMutation, useQuery } from "@apollo/client/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useParams } from "next/navigation";
import LoginModal from "@/components/common/LoginModal";

export default function FollowingPage() {
  const params = useParams();
  const routeUsername = params?.username as string | undefined;
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);

  const formatBio = (v: unknown) => {
    const s = typeof v === "string" ? v : "";
    const oneLine = s.replace(/\s+/g, " ").trim();
    if (!oneLine) return "";
    return oneLine.length > 160 ? `${oneLine.slice(0, 160)}…` : oneLine;
  };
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
    MyFollowingResponse,
    MyFollowingVars
  >(MY_FOLLOWING, {
    variables: {
      limit: 10,
      entityId: entityId,
      entityType: entityType,
    },
    skip: !routeUsername,
    notifyOnNetworkStatusChange: true,
  });

  const handleFollowUser = async (id: string) => {
    try {
      setLoadingId(id);
      const response = await followUser({
        variables: { targetId: id, targetType: "USER" as EntityType },
      });
      const following = response?.data?.toggleFollow?.isFollowing ?? false;
      const existingData = client.readQuery<MyFollowingResponse>({
        query: MY_FOLLOWING,
        variables: {
          limit: 10,
          entityId: entityId,
          entityType: entityType,
        },
      });
      if (existingData) {
        const updatedEdges = existingData.entityFollowings.edge.map((f) => {
          if (f.user?.id === id) {
            return { ...f, user: { ...f.user, isFollowing: following } };
          }
          if (f.company?.id === id) {
            return {
              ...f,
              company: { ...f.company, isFollowing: following },
            };
          }
          return f;
        });
        client.writeQuery<MyFollowingResponse>({
          query: MY_FOLLOWING,
          variables: {
            limit: 10,
            entityId: entityId,
            entityType: entityType,
          },
          data: {
            entityFollowings: {
              ...existingData.entityFollowings,
              edge: updatedEdges,
            },
          },
        });
      }
    } catch (error) {
      console.error("Follow user error:", error);
    } finally {
      setLoadingId(null);
    }
  };
  // 👉 Infinite scroll logic
  useEffect(() => {
    const currentLoader = loaderRef.current;
    if (!currentLoader) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target.isIntersecting && data?.entityFollowings?.hasMore) {
          fetchMore({
            variables: {
              limit: 10,
              cursor: data.entityFollowings.nextCursor ?? undefined,
              entityId: entityId,
              entityType: entityType,
            },
            updateQuery: (prev, { fetchMoreResult }) => {
              if (!fetchMoreResult) return prev;

              return {
                entityFollowings: {
                  ...fetchMoreResult.entityFollowings,
                  edge: [
                    ...prev.entityFollowings.edge,
                    ...fetchMoreResult.entityFollowings.edge,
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
  }, [data, fetchMore, entityId, entityType]);

  if (loading && !data) {
    // Skeleton loader
    return (
      <div className="space-y-4 p-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between animate-pulse"
          >
            {/* Avatar skeleton */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-200" />
              <div>
                <div className="w-32 h-4 bg-gray-200 rounded mb-2" />
                <div className="w-24 h-3 bg-gray-200 rounded" />
              </div>
            </div>
            {/* Button skeleton */}
            <div className="w-20 h-6 bg-gray-200 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  // 👉 Empty state if no following
  if (
    !loading &&
    (!data?.entityFollowings?.edge || data.entityFollowings.edge.length === 0)
  ) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <p className="text-md md:text-lg font-semibold text-gray-800">
          {isOwnUserProfile || isOwnCompanyProfile
            ? "You're not following anyone yet"
            : "Not following anyone yet"}
        </p>
        <p className="text-xs md:text-sm text-gray-500 mt-2">
          Start following people and topics that interest you to see here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-1 md:p-4">
      {data?.entityFollowings?.edge?.map((edge, index: number) => {
        if (!edge.user && !edge.company) return null;

        const isUser = !!edge.user;
        const followingId = isUser ? edge.user!.id : edge.company!.id;
        const followingName = isUser ? edge.user!.name : edge.company!.name;
        const followingUsername = isUser
          ? edge.user!.username
          : edge.company!.name || "";
        const followingImage = isUser
          ? edge.user!.profileImage
          : edge.company!.logo;
        const followingVerified = isUser
          ? edge.user!.verifiedBadge
          : edge.company!.verifiedBadge;
        const followingBio = formatBio(
          isUser ? edge.user!.bio : edge.company!.description,
        );
        const isFollowing = isUser
          ? edge.user!.isFollowing
          : edge.company!.isFollowing;

        return (
          <div key={index} className="flex items-center justify-between">
            {/* Avatar */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {followingImage ? (
                <div className="">
                  <Image
                    src={getImageUrl(followingImage)}
                    alt="Profile"
                    width={40}
                    height={40}
                    unoptimized
                    className="rounded-full w-10 h-10 border border-white cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.location.href = `/${
                        isUser ? "profile" : "company"
                      }/${followingUsername}`;
                    }}
                  />
                </div>
              ) : (
                <div
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.location.href = `/${
                      isUser ? "profile" : "company"
                    }/${followingUsername}`;
                  }}
                >
                  <TextShowOnProfile
                    firstLetter={followingName?.charAt(0).toUpperCase() ?? "A"}
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#1C1C1C] text-sm flex items-center gap-1 truncate">
                  {followingName} {followingVerified && <VerifiedBadge />}
                </p>
                <p className="text-sm text-[#8E8E8E] truncate">
                  @{followingUsername}
                </p>
                <p className="text-[#8E8E8E] text-xs truncate">
                  {followingBio ?? ""}
                </p>
              </div>
            </div>
            {/* Button */}
            {!isFollowing ? (
              <>
                {currentUser?.profile?.username !== followingUsername && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!currentUser?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      handleFollowUser(followingId);
                    }}
                    disabled={edge.user?.canFollow === false}
                    className={`${edge.user?.canFollow === false ? "disabled:opacity-50 disabled:cursor-not-allowed" : ""} flex-shrink-0 px-6 py-1.5 text-sm border-[#3F51B5] border text-[#3F51B5] rounded-[40px] cursor-pointer`}
                  >
                    {isOwnUserProfile ? "Follow" : "Follow"}
                  </button>
                )}
              </>
            ) : (
              <button
                disabled={loadingId === followingId}
                onClick={() => handleFollowUser(followingId)}
                onMouseEnter={() => setHoverId(followingId)}
                onMouseLeave={() => setHoverId(null)}
                className={`flex-shrink-0 px-4 py-1.5 text-sm rounded-[40px] bg-[#3F51B5] text-white border transition-colors duration-200 cursor-pointer ${
                  hoverId === followingId
                    ? "bg-red-500 text-white border-red-500"
                    : "text-white border-[#3F51B5]"
                }`}
              >
                {loadingId === followingId
                  ? "..." // loading
                  : hoverId === followingId
                    ? "Unfollow"
                    : "Following"}
              </button>
            )}
          </div>
        );
      })}

      {/* Loader div for intersection observer */}
      {data?.entityFollowings?.hasMore && (
        <div ref={loaderRef} className="flex justify-center py-4">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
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
