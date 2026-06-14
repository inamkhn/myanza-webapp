// app/(main)/profile/[username]/layout.tsx
"use client";
import { VerifiedBadge } from "@/components/icons";
import { RootState } from "@/redux/store";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { use } from "react";
import { IoIosArrowBack } from "react-icons/io";
import { useSelector } from "react-redux";
import { useQuery } from "@apollo/client/react";
import { GET_ENTITY } from "@/lib/graphql/apis";
import { GetEntityResponse, GetEntityVars } from "@/utils/types";

const tabs = [
  { name: "Verified Followers", href: "verified_followers" },
  { name: "Followers", href: "followers" },
  { name: "Following", href: "following" },
  { name: "Topics", href: "topics" },
];

export default function ProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ username: string }>; // 👈 note: it's a Promise now;
}) {
  const router = useRouter();
  // ✅ unwrap the promise
  const { username } = use(params);
  const pathname = usePathname();
  const statusInclude = pathname.includes("status");
  const currentUser = useSelector((state: RootState) => state.auth.user);

  // Check if this is the logged-in user's own profile
  const isOwnUserProfile =
    !!currentUser?.profile &&
    (currentUser.profile.username === username ||
      currentUser.profile.displayName === username);

  const isOwnCompanyProfile =
    !!currentUser?.profile &&
    !!currentUser.companies?.find((c) => c.displayName === username);

  const isOwnProfile = isOwnUserProfile || isOwnCompanyProfile;

  // Fetch entity if not own profile
  const isValidUsername =
    username && typeof username === "string" && username.trim() !== "";
  const { data: entityData } = useQuery<GetEntityResponse, GetEntityVars>(
    GET_ENTITY,
    {
      variables: {
        searchKey: isValidUsername ? username : "",
        entityType: "USER",
      },
      skip: !isValidUsername || isOwnUserProfile || isOwnCompanyProfile,
      fetchPolicy: "cache-first",
    },
  );

  // Get the display name
  const displayName = isOwnUserProfile
    ? currentUser?.profile?.name
    : isOwnCompanyProfile
      ? currentUser.companies?.find((c) => c.displayName === username)?.name
      : entityData?.getEntity?.__typename === "PublicCompany"
        ? entityData.getEntity.displayName
        : entityData?.getEntity?.__typename === "PublicUser"
          ? entityData.getEntity.name
          : username; // Fallback to username if no data

  // Get verified badge status
  const verifiedBadge = isOwnUserProfile
    ? currentUser?.profile?.verifiedBadge
    : isOwnCompanyProfile
      ? currentUser.companies?.find((c) => c.displayName === username)
          ?.verifiedBadge
      : (entityData?.getEntity?.verifiedBadge ?? false);

  // Filter tabs: hide "Topics" for other users' profiles
  const visibleTabs = isOwnProfile
    ? tabs
    : tabs.filter((tab) => tab.href !== "topics");

  return (
    <div className="w-full max-w-2xl mx-auto scrollbar-hide">
      {!statusInclude ? (
        <>
          {/* Profile header */}
          <div className="flex items-center p-1 md:p-4 md:gap-5 gap-2">
            <div onClick={() => router.push(`/profile/${username}`)}>
              <IoIosArrowBack size={20} className="text-black cursor-pointer" />
            </div>
            <div className="">
              <h2 className="md:text-xl text-md font-bold text-[#1C1C1C] flex items-center gap-1">
                {displayName} {verifiedBadge && <VerifiedBadge />}
              </h2>
              <p className="md:text-sm text-xs text-[#8E8E8E]">@{username}</p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex justify-between border-b px-1 md:px-2">
            {visibleTabs.map((tab) => {
              const isActive = pathname.includes(`/${tab.href}`);
              return (
                <Link
                  key={tab.href}
                  href={`/${username}/${tab.href}`}
                  className={`text-xs md:text-sm px-2 py-2 font-medium ${
                    isActive
                      ? "text-[#3F51B5] border-b-2 border-[#3F51B5]"
                      : "text-gray-500"
                  }`}
                >
                  {tab.name}
                </Link>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex shrink-0 items-center justify-center rounded-full p-1 -ml-2 text-[#1C1C1C] hover:bg-gray-100 md:-ml-0"
            aria-label="Go back"
          >
            <IoIosArrowBack size={22} className="md:w-6 md:h-6" />
          </button>
          <h2 className="text-lg md:text-xl font-bold font-sans text-[#1C1C1C] leading-tight">
            Post
          </h2>
        </div>
      )}

      {/* Tab Content */}
      <div className="scrollbar-hidden">{children}</div>
    </div>
  );
}
