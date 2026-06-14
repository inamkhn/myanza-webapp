"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import ProfileHeader from "@/components/ProfileComponent/ProfileHeader";
import UserInfo from "@/components/ProfileComponent/UserInfo";
import VerificationPrompt, {
  InProgressVerificationPrompt,
  RejectedVerificationPrompt,
} from "@/components/ProfileComponent/VerificationPrompt";
import Button from "../button";
import TabePage from "./tabsComponent/TabePage";
import EditProfileModal from "./EditProfileModal";
import Modal from "../common/Modal";
import { useSelector } from "react-redux";
import { useMutation, useQuery, useSubscription } from "@apollo/client/react";
import {
  FOLLOW_USER,
  TOGGLE_FOLLOW_USER_SUBSCRIPTION,
  GET_ENTITY,
  BLOCK_USER_OR_COMPANY_MUTATION,
  UNBLOCK_USER_OR_COMPANY_MUTATION,
  GET_REPORT_DATA_QUERY,
  REPORT_USER_MUTATION,
} from "@/lib/graphql/apis";
import {
  PublicUser,
  FollowUserResponse,
  FollowUpdatedVars,
  FollowUpdatedResponse,
  GetEntityResponse,
  GetEntityVars,
  PublicCompany,
  BlockEntityResponse,
  BlockEntityVars,
  TargetType,
  UnblockEntityResponse,
  UnblockEntityVars,
  FollowUserVars,
  ReportEntityResponse,
  ReportEntityVars,
  VerificationStatusData,
} from "@/utils/types";
import { useParams, useRouter } from "next/navigation";
import { HiDotsHorizontal } from "react-icons/hi";
import { BlockSvg, ReportSvg } from "../icons";
import ProfileSkeleton from "./ProfileSkeleton";
import { RootState } from "@/redux/store";
import { CompanyProfile, UserProfile } from "@/redux/store/slices/authSlices";
import Toast from "../common/TostComponent";
import ReportModal from "@/components/homeComponents/PostCard/ReportModal";
import { GetReportData, GetReportDataVars } from "@/utils/reportTypes";
import {
  ReportEntityType,
  UserVerificationStatus,
  VerificationAttemptType,
} from "@/utils/enum";
import LoginModal from "../common/LoginModal";
import ProfileNotAvailable from "./ProfileNotAvailable";

type ProfileUnion = UserProfile | CompanyProfile | PublicUser | PublicCompany;

export default function ProfilePages({
  verificationStatusData,
}: {
  verificationStatusData: VerificationStatusData;
}) {
  const params = useParams();
  const router = useRouter();
  // ✅ Only extract id (profile username), ignore tab changes
  const routeUsername = useMemo(
    () => params?.id as string | undefined,
    [params?.id],
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [showModal, setShowModal] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [followCount, setFollowCount] = useState<number | null>(null);
  const [followingCount, setFollowingCount] = useState<number | null>(null);
  const [hovered, setHovered] = useState<boolean>(false);
  const [blockedHovered, setBlockedHovered] = useState<boolean>(false);
  const [shouldTryCompany, setShouldTryCompany] = useState<boolean>(false);
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [isBlocked, setIsBlocked] = useState<boolean>(false);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [reportToastVisible, setReportToastVisible] = useState<boolean>(false);
  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );

  // Report user Mutation
  const [reportUser] = useMutation<ReportEntityResponse, ReportEntityVars>(
    REPORT_USER_MUTATION,
  );

  // Handle report submission
  const handleReportSubmit = async (reasonId: string) => {
    // TODO: Implement report user/company mutation when available
    // For now, this is a placeholder

    try {
      const response = await reportUser({
        variables: {
          entityId: viewUser?.id ?? "",
          entityType: reportEntityType,
          reasonId,
        },
      });
      setReportToastVisible(true);
    } catch (err) {
      console.error("Error reporting entity:", err);
      alert("Failed. Please try again.");
    }
    // Close modal after submission
    setReportModalOpen(false);
  };

  // -------------------------
  // Helpers / type guards
  // -------------------------
  const isPublicUser = (e: any): e is PublicUser =>
    e?.__typename === "PublicUser";

  const isPublicCompany = (e: any): e is PublicCompany =>
    e?.__typename === "PublicCompany";

  const hasFollowingFields = (e: any): e is PublicUser | PublicCompany =>
    !!e && (e.__typename === "PublicUser" || e.__typename === "PublicCompany");

  // Detect if logged-in user owns this username (user profile)
  const isOwnUserProfile =
    !!currentUser?.profile &&
    (currentUser.profile.username === routeUsername || // user profile match
      currentUser.profile.displayName === routeUsername); // company profile match

  const isOwnCompanyProfile =
    !!currentUser?.profile &&
    currentUser.companies?.find((c) => c.displayName === routeUsername);

  // Determine entity type only for API
  // When searching for others, try USER first (users are more common)
  // Only specify COMPANY if we know it's an own company profile, or if USER search failed
  const entityType: "USER" | "COMPANY" | undefined = isOwnUserProfile
    ? "USER"
    : isOwnCompanyProfile
      ? "COMPANY"
      : shouldTryCompany
        ? "COMPANY"
        : "USER"; // Default to USER when searching (users are more common)

  // -------------------------
  // Fetch only when it's NOT an own profile
  // -------------------------
  const isValidRouteUsername =
    routeUsername &&
    typeof routeUsername === "string" &&
    routeUsername.trim() !== "";
  const {
    data,
    loading: queryLoading,
    error: queryError,
  } = useQuery<GetEntityResponse, GetEntityVars>(GET_ENTITY, {
    variables: {
      searchKey: isValidRouteUsername ? routeUsername : "",
      entityType,
    },
    skip: !isValidRouteUsername || isOwnUserProfile,
    fetchPolicy: "cache-first", // Use cache-first to prevent refetch on tab change
  });

  // Block User or Company Mutation
  const [blockEntity] = useMutation<BlockEntityResponse, BlockEntityVars>(
    BLOCK_USER_OR_COMPANY_MUTATION,
  );
  // Unblock User and Company Mutation
  const [unblockEntity] = useMutation<UnblockEntityResponse, UnblockEntityVars>(
    UNBLOCK_USER_OR_COMPANY_MUTATION,
  );

  // Reset fallback state when routeUsername changes
  useEffect(() => {
    setShouldTryCompany(false);
  }, [routeUsername]);

  // Close dropdown when clicking anywhere outside it
  useEffect(() => {
    if (!showModal) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowModal(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showModal]);

  // If USER search returned no result, try COMPANY
  useEffect(() => {
    if (
      !isOwnUserProfile &&
      !isOwnCompanyProfile &&
      routeUsername &&
      !queryLoading &&
      data &&
      !data.getEntity &&
      !shouldTryCompany
    ) {
      setShouldTryCompany(true);
    }
  }, [
    data,
    queryLoading,
    routeUsername,
    isOwnUserProfile,
    isOwnCompanyProfile,
    shouldTryCompany,
  ]);

  // -------------------------
  // Resolve viewUser properly:
  // - own user -> currentUser.profile
  // - own company -> matched company from currentUser.companies
  // - else -> data?.getEntity
  // -------------------------
  let viewUser: ProfileUnion | undefined;

  if (isOwnUserProfile) {
    viewUser = currentUser?.profile ?? undefined;
  } else if (isOwnCompanyProfile) {
    viewUser =
      currentUser?.companies?.find((c) => c.displayName === routeUsername) ??
      undefined;
  } else {
    // getEntity may return EntityUnavailable; only keep public user/company as viewUser
    const entity = data?.getEntity as unknown;
    viewUser = hasFollowingFields(entity) ? entity : undefined;
  }

  // Handle Block Entity
  const handleBlockEntity = async () => {
    if (!viewUser) return;

    const targetType: TargetType =
      viewUser.__typename === "CompanyProfile" ? "COMPANY" : "USER";

    try {
      if (isBlocked) {
        // If already blocked -> Unblock
        const response = await unblockEntity({
          variables: { targetId: viewUser.id, targetType },
        });
        console.log("Unblocked:", response.data?.unblockEntity);
        setIsBlocked(false);
        // Backend unfollows when you block; after unblock show Follow, not Following
        setIsFollowing(false);
        setToastVisible(true);
      } else {
        // Otherwise -> Block
        const response = await blockEntity({
          variables: { targetId: viewUser.id, targetType },
        });
        console.log("Blocked:", response.data?.blockEntity);
        setIsBlocked(true);
        setToastVisible(true);
      }
    } catch (err) {
      console.error("Error blocking/unblocking entity:", err);
      alert("Failed. Please try again.");
    }
  };

  // Determine entity type for report based on the profile being viewed
  // ✅ Pass USER if viewing a user profile, COMPANY if viewing a company profile
  const reportEntityType =
    isPublicCompany(viewUser) || isOwnCompanyProfile
      ? ReportEntityType.COMPANY
      : ReportEntityType.USER;

  // Get Report data for profile reporting
  const {
    data: reportData,
    loading: reportLoading,
    error: reportError,
  } = useQuery<GetReportData, GetReportDataVars>(GET_REPORT_DATA_QUERY, {
    variables: {
      entityType: reportEntityType, // ✅ Pass USER or COMPANY based on profile being viewed
    },
    skip: !reportModalOpen,
  });

  useEffect(() => {
    const blocked =
      viewUser && "isBlockedByMe" in viewUser
        ? (viewUser as PublicUser).isBlockedByMe
        : ((viewUser as { blocked?: boolean })?.blocked ?? false);
    setIsBlocked(blocked);
  }, [viewUser]);
  // -------------------------
  // SUBSCRIPTION: only for public entities (those that have isFollowing)
  // -------------------------
  const { data: subscriptionData } = useSubscription<
    FollowUpdatedResponse,
    FollowUpdatedVars
  >(TOGGLE_FOLLOW_USER_SUBSCRIPTION, {
    variables: {
      followingUserId: hasFollowingFields(viewUser) ? viewUser.id : "",
    },
    skip: !viewUser || !hasFollowingFields(viewUser),
  });

  useEffect(() => {
    if (subscriptionData?.followUpdated) {
      setFollowCount(subscriptionData.followUpdated.followerCount);
      setFollowingCount(subscriptionData.followUpdated.followingCount);
    }
  }, [subscriptionData]);

  // -------------------------
  // Sync isFollowing when viewing a public entity
  // -------------------------
  useEffect(() => {
    if (!viewUser) return;

    if (hasFollowingFields(viewUser)) {
      setIsFollowing(Boolean(viewUser.isFollowing));
      // initialize counts if available
      setFollowCount(
        typeof viewUser.followers === "number" ? viewUser.followers : null,
      );
      setFollowingCount(
        typeof viewUser.following === "number" ? viewUser.following : null,
      );
    } else {
      // when viewing own profile (redux) clear follow state
      setIsFollowing(false);
    }
  }, [viewUser]);

  // -------------------------
  // Account not available: API returned null + "This profile is unavailable"
  // -------------------------
  const queryErrorMessage =
    queryError?.message ??
    (queryError as any)?.graphQLErrors?.[0]?.message ??
    "";
  const isEntityUnavailable =
    ((data?.getEntity as { __typename?: string } | undefined)?.__typename ??
      "") === "EntityUnavailable";
  const isProfileUnavailable =
    !isOwnUserProfile &&
    !isOwnCompanyProfile &&
    !queryLoading &&
    (!viewUser || isEntityUnavailable) &&
    (isEntityUnavailable ||
      queryErrorMessage.toLowerCase().includes("this profile is unavailable") ||
      queryErrorMessage.toLowerCase().includes("profile is unavailable"));

  if (isProfileUnavailable) {
    return <ProfileNotAvailable />;
  }

  // -------------------------
  // If nothing to show yet -> skeleton
  // -------------------------
  if (!viewUser) return <ProfileSkeleton />;

  // -------------------------
  // FOLLOW handler — only works for public entities
  // -------------------------
  const handleFollowUser = async (id?: string) => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await followUser({
        variables: {
          targetId: id,
          targetType:
            viewUser?.__typename === "CompanyProfile" ? "COMPANY" : "USER",
        },
      });
      const following = response?.data?.toggleFollow?.isFollowing ?? false;
      setIsFollowing(following);
    } catch (err) {
      console.error("Follow user error:", err);
    } finally {
      setLoading(false);
    }
  };

  // -------------------------
  // Render
  // -------------------------
  return (
    <div
      data-profile-scroll
      className=" max-h-screen overflow-y-auto scrollbar-hidden "
    >
      <ProfileHeader currentUser={viewUser as any} />
      <div className="px-0 md:px-4">
      <div className="flex justify-end  mt-4">
        {isOwnUserProfile ? (
          <Button
            type="submit"
            className={`px-1 py-1 text-xs md:text-lg md:py-1.5 border border-[#3F51B5] text-[#3F51B5] rounded-[40px]`}
            onClick={() => setIsModalOpen(true)}
          >
            Edit profile
          </Button>
        ) : (
          <div className="flex items-center gap-4">
            <div
              ref={dropdownRef}
              className="border p-2 rounded-full border-[#C6C6C6] relative cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                if (!currentUser?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                setShowModal(!showModal);
              }}
            >
              <HiDotsHorizontal className="text-[#3F51B5]" />
              {showModal && (
                <div className="absolute right-2 top-7 w-32 bg-white border border-gray-300 rounded-xl shadow-md z-50">
                  {/* Block */}
                  <div
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-100"
                    onClick={handleBlockEntity}
                  >
                    <BlockSvg />
                    <span className="text-gray-700 text-sm">
                      {isBlocked ? "Unblock" : "Block"}
                    </span>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-gray-200 my-1" />

                  {/* Report */}
                  <div
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      setShowModal(false);
                      setReportModalOpen(true);
                    }}
                  >
                    <ReportSvg />
                    <span className="text-gray-700 text-sm">Report</span>
                  </div>
                </div>
              )}
            </div>

            {/* Show follow/blocked button only for public entities (which have isFollowing) */}
            {hasFollowingFields(viewUser) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!currentUser?.profile) {
                    setShowLoginModal(true);
                    return;
                  }
                  if (isBlocked) {
                    handleBlockEntity();
                  } else {
                    handleFollowUser(viewUser.id);
                  }
                }}
                disabled={loading}
                onMouseEnter={() => {
                  setHovered(true);
                  if (isBlocked) setBlockedHovered(true);
                }}
                onMouseLeave={() => {
                  setHovered(false);
                  setBlockedHovered(false);
                }}
                className={`px-4 py-1.5 rounded-[40px] border transition-colors duration-200 ${
                  isBlocked
                    ? blockedHovered
                      ? "bg-red-500 text-white border-red-500"
                      : "bg-gray-400 text-white border-gray-400"
                    : isFollowing
                      ? hovered
                        ? "bg-red-500 text-white border-red-500"
                        : "bg-[#3F51B5] text-white border-[#3F51B5]"
                      : "text-[#3F51B5] border-[#3F51B5]"
                }`}
              >
                {loading
                  ? "..."
                  : isBlocked
                    ? blockedHovered
                      ? "Unblock"
                      : "Blocked"
                    : isFollowing
                      ? hovered
                        ? "Unfollow"
                        : "Following"
                      : "Follow"}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row justify-between gap-2">
        <UserInfo
          currentUser={viewUser as any}
          followCount={followCount}
          followingCount={followingCount}
        />

        {/* Show verification prompt for own profile when not verified and not a company profile */}
        {verificationStatusData?.getVerificationStatus?.status !==
          UserVerificationStatus.VERIFIED && (
          <>
            {isOwnUserProfile && (
              <div className="p-2 flex justify-end">
                {verificationStatusData?.getVerificationStatus?.status ===
                UserVerificationStatus.PENDING ? (
                  <InProgressVerificationPrompt />
                ) : verificationStatusData?.getVerificationStatus?.status ===
                    UserVerificationStatus.REJECTED ||
                  verificationStatusData?.getVerificationStatus?.attemptType ===
                    VerificationAttemptType.NEW_VERIFICATION ? (
                  <RejectedVerificationPrompt />
                ) : (
                  <VerificationPrompt />
                )}
              </div>
            )}
          </>
        )}
      </div>

      {!params.tab && (
        <TabePage
          userId={
            isOwnUserProfile || isOwnCompanyProfile ? undefined : viewUser?.id
          }
          blockedByMe={isBlocked}
        />
      )}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <EditProfileModal onClose={() => setIsModalOpen(false)} />
      </Modal>

      {toastVisible && (
        <Toast
          message={
            isBlocked ? "Successfully blocked" : "Successfully unblocked"
          }
          onClose={() => setToastVisible(false)}
          onClick={handleBlockEntity}
          buttonText={isBlocked ? "Unblock" : "Block"}
        />
      )}
      {reportToastVisible && (
        <Toast
          message="Report submitted successfully"
          onClose={() => setReportToastVisible(false)}
        />
      )}

      {/* Report Modal */}
      {reportModalOpen && (
        <ReportModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          reportData={reportData}
          onSubmit={handleReportSubmit}
          repostPostData={null}
          reportPosterror={reportError?.message}
          entityType={reportEntityType} // ✅ Pass entityType for dynamic title
        />
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
      </div>
    </div>
  );
}
