"use client";
import { AiFillCloseSquare } from "react-icons/ai";
import { FiSearch } from "react-icons/fi";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Button from "@/components/button";
import {
  MenuHomeIcon,
  MenuProfileIcon,
  MenuSavedIcon,
  MenuMessageIcon,
  MenuNotificationIcon,
  MenuMoreIcon,
  MenuMoreWithBgIcon,
  MenuHomeWithBgIcon,
  MenuMessageWithBgIcon,
  MenuSavedWithBgIcon,
  MenuProfileWithBgIcon,
  MenuNotificationWithBgIcon,
  PostCreateIcon,
  VerifiedBadge,
  NewHomeIcon,
  NewAnzaLogo,
  RegisterCompanyIcon,
  FeedBackIcon,
  SidebarLogoIcon,
  TrendingIcon,
  // PostCreateIcon,
} from "@/components/icons";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { JSX, useEffect, useState } from "react";
import {
  useMutation,
  useQuery,
  useSubscription,
  useLazyQuery,
} from "@apollo/client/react";
import {
  COMPANY_REGISTRATION_SUBSCRIPTION,
  GET_COMPANY_DETAIL,
  LOGOUT_USER,
  MARK_NOTIFICATION_AS_READ_MUTATION,
  NOTIFICATION_COUNT_SUBSCRIPTION,
  POSTS_QUERY,
  SWITCHING_ACCOUNT_MUTATION,
  TOTAL_CHAT_UNREAD_SUBSCRIPTION,
} from "@/lib/graphql/apis";
import {
  NotificationCountResponse,
  NotificationCountVars,
  PostsData,
  PostsVars,
} from "@/utils/types";
import {
  clearUser,
  CompanyProfile,
  setRoute,
  setUser,
} from "@/redux/store/slices/authSlices";
import { setPosts } from "@/redux/store/slices/postsSlice";
import {
  TotalChatUnreadCountData,
  TotalChatUnreadCountVars,
} from "@/utils/chatType";
import { getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { formatProfileData } from "@/utils/profileFormatter";
import {
  CompanyRegistrationSubscriptionResponse,
  CompanyRegistrationSubscriptionVariables,
  GetCompanyResponse,
  GetCompanyVars,
} from "@/utils/companyRegisterationTypes";
import { mapCompanyToStore } from "@/utils/ComanyHelper";
import {
  setIsSubmitted,
  setStep1Data,
  setStep2Documents,
  setStep3Invites,
} from "@/redux/store/slices/companySlice";
import { identityVerification } from "@/utils/enum";

type IconKey =
  | "home"
  | "notifications"
  | "search"
  | "postCreate"
  | "messages"
  | "bookmark"
  | "user"
  | "more";

interface SidebarLink {
  name: string;
  path: string;
  icon: IconKey;
  matchExact?: boolean;
}

type UnreadCountType = {
  count: number;
  userId: string;
};

interface CountResponse {
  markNotificationsAsSeen: {
    count: number;
  };
}

export default function SideBar({
  sidebarOpen,
  toggleSidebar,
  setOpenModal,
  unreadMsgCount,
  setOpenSwitchModal,
  setLoadingSpinLoader,
  notificationCountsData,
  setOpenFeedbackModal,
  setIsIdentityVerificationPending,
}: {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setOpenModal: React.Dispatch<React.SetStateAction<boolean>>;
  setOpenSwitchModal: React.Dispatch<React.SetStateAction<boolean>>;
  setLoadingSpinLoader: React.Dispatch<React.SetStateAction<boolean>>;
  unreadMsgCount: UnreadCountType;
  notificationCountsData: number;
  setOpenFeedbackModal: React.Dispatch<React.SetStateAction<boolean>>;
  setIsIdentityVerificationPending: React.Dispatch<
    React.SetStateAction<boolean>
  >;
}) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [notificationCount, setNotificationCount] = useState<number>(0);
  // Mobile menu is opened from the header profile button now
  const dispatch = useDispatch();
  const profile = user?.profile;
  const { title, username, image, type, verified } = formatProfileData(
    profile ?? null,
  );
  const [switchProfile, { loading }] = useMutation(SWITCHING_ACCOUNT_MUTATION);

  const [markNotificationAsRead] = useMutation<CountResponse>(
    MARK_NOTIFICATION_AS_READ_MUTATION,
    {
      onCompleted: (data) => {
        // Update notification count to 0 if response count is 0
        if (data?.markNotificationsAsSeen?.count === 0) {
          setNotificationCount(0);
        }
      },
    },
  );

  // Handler for notification link click
  const handleNotificationClick = async () => {
    if (user?.profile?.id) {
      try {
        await markNotificationAsRead();
      } catch (error) {
        console.error("Error marking notifications as read:", error);
      }
    }
  };

  // Lazy query for fetching posts on Home button click
  const [fetchPosts] = useLazyQuery<PostsData, PostsVars>(POSTS_QUERY, {
    fetchPolicy: "no-cache",
  });

  // const handleSwitchAccount = async (company: string) => {
  //   setOpenSwitchModal(true);
  //   setLoadingSpinLoader(true); // start spinner

  //   const companyId = company === "User" ? null : company;

  //   try {
  //     const response = await switchProfile({
  //       variables: { companyId },
  //     });
  //     const switchedProfile = (response?.data as { switchProfile?: any })
  //       ?.switchProfile;
  //     if (switchedProfile) {
  //       // update redux store
  //       dispatch(
  //         setUser({
  //           profile: switchedProfile, // <-- CompanyProfile
  //         })
  //       );
  //     }
  //     setOpenSwitchModal(false);
  //     setLoadingSpinLoader(false);
  //   } catch (error) {
  //     console.error("Switching failed", error);
  //   } finally {
  //     setLoadingSpinLoader(false); // stop spinner
  //   }
  // };

  const { data: companyDetailData, refetch: refetchCompanyDetail } = useQuery<
    GetCompanyResponse,
    GetCompanyVars
  >(GET_COMPANY_DETAIL, {
    variables: { getCompanyId: "" }, // placeholder
    skip: true, // IMPORTANT: prevent auto-run
  });

  const handleSwitchAccount = async (company: any) => {
    console.log("Company", company);
    setOpenSwitchModal(true);
    setLoadingSpinLoader(true);

    try {
      // 1️⃣ If user account
      if (company === "User") {
        const response = await switchProfile({
          variables: { companyId: null },
        });

        const switchedProfile = (response?.data as { switchProfile?: any })
          ?.switchProfile;
        if (switchedProfile) {
          dispatch(setUser({ profile: switchedProfile }));
        }

        setOpenSwitchModal(false);
        setLoadingSpinLoader(false);
        return;
      }

      // 2️⃣ Company status from companyData (no need for API)
      const status = company?.status;
      const companyId = company?.id;

      if (!status || !companyId) {
        console.error("Invalid company data");
        setLoadingSpinLoader(false);
        return;
      }

      // 3️⃣ Handle statuses directly (NO QUERY)
      if (status === "PENDING") {
        router.push("/company_register/company_status");
        setLoadingSpinLoader(false);
        return;
      }

      if (status === "REJECTED") {
        console.log("❌ Company REJECTED");
        setLoadingSpinLoader(false);
        return;
      }

      if (status === "BLOCKED") {
        console.log("🚫 Company BLOCKED");
        setLoadingSpinLoader(false);
        return;
      }

      if (status === "APPROVED") {
        // Switch directly
        const response = await switchProfile({
          variables: { companyId },
        });

        const switchedProfile = (response?.data as { switchProfile?: any })
          ?.switchProfile;

        if (switchedProfile) {
          dispatch(setUser({ profile: switchedProfile }));
        }

        setOpenSwitchModal(false);
        setLoadingSpinLoader(false);
        return;
      }

      // 4️⃣ Only INPROGRESS → fetch from API
      if (status === "INPROGRESS") {
        console.log("⏳ Verifying progress... checking company detail");

        const { data } = await refetchCompanyDetail({
          getCompanyId: companyId,
        });

        const fullCompany = data?.getCompany;
        // 🟢 1. Map API → Redux format
        const mapped = mapCompanyToStore(fullCompany);

        // 🟢 2. Save Step 1
        dispatch(setStep1Data(mapped.step1Data));

        // 🟢 3. Save Step 2 (documents)
        if (mapped.step2Documents) {
          dispatch(setStep2Documents(mapped.step2Documents));
        }

        // 🟢 4. Save Step 3 (invites)
        if (mapped.step3Invites?.length > 0) {
          dispatch(setStep3Invites(mapped.step3Invites));
        }
        dispatch(setIsSubmitted(true));

        setLoadingSpinLoader(false);

        // 🟢 5. Redirect user to continue registration
        router.push("/company_register"); // or step-2 if step1 is complete

        console.log("⛔ Company still IN PROGRESS");
        setLoadingSpinLoader(false);
        return;
      }
    } catch (err) {
      console.error("Switching failed", err);
    } finally {
      setOpenSwitchModal(false);
      setLoadingSpinLoader(false);
    }
  };

  // --- important: keep unread count in local state and initialize from prop
  const [localUnreadCount, setLocalUnreadCount] = useState<UnreadCountType>({
    count: unreadMsgCount?.count ?? 0,
    userId: unreadMsgCount?.userId ?? "",
  });

  // ✅ disable click if user not logged in
  const isDisabled = !user;

  // 2️⃣ Subscribe for live updates
  const { data: subscriptionData } = useSubscription<
    NotificationCountResponse,
    NotificationCountVars
  >(NOTIFICATION_COUNT_SUBSCRIPTION, {
    variables: { userId: user?.profile?.id },
    skip: !user?.profile?.id, // Don't subscribe if user not loaded yet
  });

  // 2️⃣ Subscribe for live updates of company registration
  const { data: companySubscriptionData } = useSubscription<
    CompanyRegistrationSubscriptionResponse,
    CompanyRegistrationSubscriptionVariables
  >(COMPANY_REGISTRATION_SUBSCRIPTION, {
    variables: { userId: user?.profile?.id },
    skip: !user?.profile?.id, // Don't subscribe if user not loaded yet
  });

  // 3️⃣ Subscribe to total unread chats
  const { data: chatUnreadData } = useSubscription<
    TotalChatUnreadCountData,
    TotalChatUnreadCountVars
  >(TOTAL_CHAT_UNREAD_SUBSCRIPTION, {
    variables: { userId: user?.profile?.id },
    skip: !user?.profile?.id,
  });

  // --- Keep localUnreadCount in sync with incoming prop ONCE on mount or when prop changes.
  // This ensures the initial server-provided value is used.
  useEffect(() => {
    if (unreadMsgCount) {
      setLocalUnreadCount({
        count: unreadMsgCount.count ?? 0,
        userId: unreadMsgCount.userId ?? "",
      });
    }
  }, [unreadMsgCount]);

  // 3️⃣ Update count when subscription fires
  useEffect(() => {
    if (subscriptionData?.newNotification?.count !== undefined) {
      setNotificationCount(subscriptionData.newNotification.count);
    }
  }, [subscriptionData]);

  // --- When the chat unread subscription fires, update localUnreadCount
  useEffect(() => {
    if (chatUnreadData?.totalChatsUnreadCount) {
      setLocalUnreadCount(chatUnreadData.totalChatsUnreadCount);
    }
  }, [chatUnreadData]);

  // --- If user changes (login/logout), optionally reset unread
  useEffect(() => {
    if (!user?.profile?.id) {
      setLocalUnreadCount({ count: 0, userId: "" });
    }
  }, [user?.profile?.id]);

  // 4️⃣ Fallback to query data when no subscription update yet
  useEffect(() => {
    if (
      !subscriptionData?.newNotification &&
      notificationCountsData !== undefined
    ) {
      setNotificationCount(notificationCountsData);
    }
  }, [subscriptionData]);

  // Helper — safely get username from a path like "/profile/username"
  const getUsernameFromPath = (p: string) => {
    const segments = p.split("/").filter(Boolean); // ["profile", "username"]
    if (segments.length >= 2 && segments[0].toLowerCase() === "profile") {
      return segments[1];
    }
    return "";
  };

  const iconsMap: Record<
    IconKey,
    (props: { isActive: boolean; size?: number }) => JSX.Element
  > = {
    home: ({ isActive, size = 28 }) =>
      isActive ? (
        <MenuHomeWithBgIcon width={size} height={size} />
      ) : (
        <MenuHomeIcon color="#1C1C1C" width={size} height={size} />
      ),
    search: ({ isActive, size = 28 }) => (
      <FiSearch size={size} color={"#1C1C1C"} />
    ),
    notifications: ({ isActive, size = 28 }) => (
      <div className="relative">
        {isActive ? (
          <MenuNotificationWithBgIcon width={size} height={size} />
        ) : (
          <MenuNotificationIcon
            color={isActive ? "#3F51B5" : "#1C1C1C"}
            width={size}
            height={size}
          />
        )}
        {notificationCount > 0 && (
          <span className="absolute -top-1 -right-1 text-[12px] min-w-[20px] h-[20px] px-1 flex items-center justify-center rounded-full bg-[#D4D8EF] text-[#3F51B5]">
            {notificationCount > 9 ? "9+" : notificationCount}
          </span>
        )}
      </div>
    ),

    postCreate: ({ isActive, size = 38 }) => (
      <PostCreateIcon width={size} height={size} />
    ),
    messages: ({ isActive, size = 28 }) => (
      <div className="relative">
        {isActive ? (
          <MenuMessageWithBgIcon width={size} height={size} />
        ) : (
          <MenuMessageIcon color="#1C1C1C" width={size} height={size} />
        )}
        {/* Render badge only if unread belongs to current user and count > 0 */}
        {user?.profile?.id === localUnreadCount.userId &&
          localUnreadCount.count > 0 && (
            <span className="absolute -top-1 -right-1 text-[12px] min-w-[20px] h-[20px] px-1 flex items-center justify-center rounded-full bg-[#D4D8EF] text-[#3F51B5]">
              {localUnreadCount.count > 9 ? "9+" : localUnreadCount.count}
            </span>
          )}
      </div>
    ),
    bookmark: ({ isActive, size = 28 }) =>
      isActive ? (
        <MenuSavedWithBgIcon width={size} height={size} />
      ) : (
        <MenuSavedIcon
          color={isActive ? "#3F51B5" : "#1C1C1C"}
          width={size}
          height={size}
        />
      ),
    user: ({ isActive, size }) =>
      isActive ? (
        <MenuProfileWithBgIcon width={size} height={size} />
      ) : (
        <MenuProfileIcon
          color={isActive ? "#3F51B5" : "#1C1C1C"}
          width={size}
          height={size}
        />
      ),
    more: ({ isActive, size = 28 }) =>
      isActive ? (
        <MenuMoreWithBgIcon width={size} height={size} />
      ) : (
        <MenuMoreIcon
          color={isActive ? "#3F51B5" : "#1C1C1C"}
          width={size}
          height={size}
        />
      ),
  };

  // Builds correct profile tab paths
  const getProfilePath = (username?: string, tab?: string) => {
    if (!username) return "/profile";

    // Remove "@" if it exists
    const cleanUsername = username.startsWith("@")
      ? username.slice(1)
      : username;

    if (!tab || tab === "posts") return `/profile/${cleanUsername}`;
    return `/profile/${cleanUsername}/${tab}`;
  };

  const sidebarLinks: SidebarLink[] = [
    { name: "Home", path: "/", icon: "home", matchExact: true },
    { name: "Notifications", path: "/notifications", icon: "notifications" },
    { name: "Search", path: "/explore", icon: "search" },
    { name: "Messages", path: "/messages", icon: "messages" },
    { name: "", path: "/messages", icon: "postCreate" },
    { name: "Saved", path: "/saved", icon: "bookmark" },

    {
      name: "Profile",
      // ✅ FIX: Only use username if this is a UserProfile
      path: username ? getProfilePath(username, "posts") : "/profile",
      icon: "user",
    },
    { name: "More", path: "/settings", icon: "more" },
  ];

  // Centralized active check — returns true only if this is the logged-in user's profile
  const isLinkActive = (link: SidebarLink) => {
    if (link.icon === "user") {
      if (!username) return false; // don't highlight until we know the user
      const profileUsername = getUsernameFromPath(pathname);
      return profileUsername.toLowerCase() === username.toLowerCase();
    }

    if (link.matchExact) {
      return pathname === link.path;
    }

    return pathname.startsWith(link.path);
  };

  // Determine the companies to show
  // Narrow type: only UserProfile has companies
  const existingCompanies =
    user?.profile?.__typename === "UserProfile" &&
    Array.isArray(user?.profile?.companies)
      ? user.profile.companies
      : [];

  // 🚀 MERGE LOGIC
  const companiesToShow = companySubscriptionData?.company
    ? (() => {
        const newCompany = companySubscriptionData.company;

        // Remove old version of this company if exists
        const filtered = existingCompanies.filter(
          (c) => c.id !== newCompany.id,
        );

        // Add updated/new company at the top
        return [newCompany, ...filtered];
      })()
    : existingCompanies;

  // Debugging tip: uncomment for quick checks
  // console.log("pathname:", pathname, "myUsername:", user?.me?.username, "profileUser:", getUsernameFromPath(pathname));

  return (
    <>
      <aside
        className={`h-[100dvh] md:py-1 lg:py-6  xl:py-10 z-50 pr-6 transition-transform duration-300 ease-in-out fixed top-0 left-0 right-0 bottom-0 sm:shadow-xl md:relative md:shadow-none lg:relative w-[75%] max-w-[120px] sm:max-w-[120px] md:max-w-[90px] md:px-4 lg:max-w-[100px] xl:max-w-[280px] flex flex-col ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full sm:-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Logo & Close Button */}
        <div className="pb-7 2xl:pb-14 pr-4 md:pr-0 md:-ml-5 lg:block relative">
          <Link href={"/"} className="flex xl:hidden pl-8 w-20 h-20">
            <SidebarLogoIcon />
          </Link>
          <Link
            href={"/"}
            className="hidden lg:hidden xl:block pl-8 pb-5 h-12 relative"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                window.dispatchEvent(new Event("homeLogoClicked"));
              } else {
                sessionStorage.setItem("refreshHomeOnMount", "1");
              }
            }}
          >
            <div className="absolute -top-5">
              <NewHomeIcon />
            </div>
          </Link>

          <span
            onClick={toggleSidebar}
            className="absolute -right-[8%] md:-right-[20px] -top-[30%]  md:top-[10px] sm:block md:hidden lg:hidden cursor-pointer"
          >
            <AiFillCloseSquare size={25} />
          </span>
        </div>

        {/* Sidebar Links */}
        <div className="px-4 md:px-0">
          <ul>
            {sidebarLinks
              .filter((link) => link.icon !== "search") // Hide search icon from desktop sidebar
              .map((link, index) => {
                const active = isLinkActive(link);

                // build the href — for profile, use actual username when available
                const href =
                  // ✅ FIX: Safe username usage — only when __typename is UserProfile
                  link.icon === "user" && username
                    ? getProfilePath(username)
                    : link.path;
                const isPostCreate = link.icon === "postCreate";
                if (isPostCreate) return null;

                return (
                  <li key={index} className="xl:mb-2 2xl:mb-4">
                    <Link
                      href={!isDisabled || link.icon === "home" ? href : ""}
                      className={`flex items-center gap-5 px-3 py-2 rounded-xl transition-colors duration-200 ${
                        active
                          ? "text-[#3F51B5]"
                          : "text-black hover:bg-gray-100"
                      }`}
                      onClick={async (e) => {
                        // 🔒 Block navigation ONLY when user is not logged in
                        if (isDisabled && link.icon !== "home") {
                          e.preventDefault();
                          dispatch(setRoute(href));
                          setOpenModal(true);
                          return;
                        }

                        // 🏠 Home: custom behavior
                        if (link.icon === "home") {
                          e.preventDefault();

                          window.dispatchEvent(
                            new CustomEvent("hideSearchBar"),
                          );

                          if (!isDisabled) {
                            try {
                              const { data } = await fetchPosts({
                                variables: { limit: 20, cursor: null },
                              });

                              const feed = data?.personalizedFeed;
                              if (feed?.posts) {
                                dispatch(setPosts(feed.posts));
                              }
                            } catch (err) {
                              console.error("Error fetching posts:", err);
                            }
                          }

                          router.push("/");
                          return;
                        }

                        // 🔔 Notifications
                        if (link.icon === "notifications" && !isDisabled) {
                          await handleNotificationClick();
                        }

                        // 📱 Close sidebar on mobile
                        if (sidebarOpen) {
                          toggleSidebar();
                        }

                        // ✅ Allow Next.js Link to navigate naturally
                      }}
                    >
                      <span className={`mr-4 sm:mr-0`}>
                        {iconsMap[link.icon]({ isActive: active })}
                      </span>
                      <span className="hidden sm:hidden md:hidden lg:hidden xl:block">
                        <span
                          className={`text-md lg:text-lg xl:text-xl font-medium `}
                        >
                          {link.name}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>

        {/* Create Post Button */}
        {user?.profile && user?.profile?.verifiedBadge && (
          <div className="px-4 md:px-2 mt-5 md:mt-7 2xl:mt-10">
            <Button
              onClick={() => {
                // Only check if profile is UserProfile before accessing identityVerificationStatus
                if (
                  user?.profile &&
                  "identityVerificationStatus" in user.profile &&
                  (user.profile as any).identityVerificationStatus ===
                    identityVerification.PENDING_IDENTITY_VERIFICATION
                ) {
                  setIsIdentityVerificationPending(true);
                } else {
                  setOpenModal(true);
                }
              }}
              className="bg-[#3F51B5] md:w-10 md:h-10 md:rounded-full xl:w-60  text-white flex items-center justify-center gap-2 "
            >
              <span className="inline-flex xl:hidden">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </span>
              <span className="hidden xl:block">Create a post</span>
            </Button>
          </div>
        )}
        {/* User and Company account */}
        {type === "company" &&
          profile &&
          (() => {
            // Type narrow: check if profile is CompanyProfile at runtime
            // Cast through unknown because Redux profile can be CompanyProfile when switched
            const companyProfile = user?.profile as unknown as
              | CompanyProfile
              | undefined;
            if (
              companyProfile?.__typename === "CompanyProfile" &&
              companyProfile.user
            ) {
              return (
                <div className="px-4 md:px-0 mt-5 md:mt-7">
                  <div className="text-black mb-4">
                    <span className="hidden xl:block font-semibold text-lg">
                      Your Account
                    </span>
                    <div
                      className="flex items-center gap-2 mt-2 cursor-pointer"
                      onClick={() => handleSwitchAccount("User")}
                    >
                      {companyProfile.user.profileImage ? (
                        <Image
                          src={getImageUrl(companyProfile.user.profileImage)}
                          alt={title}
                          className="w-10 h-10 rounded-full"
                          width={40}
                          height={40}
                          unoptimized
                        />
                      ) : (
                        <TextShowOnProfile
                          firstLetter={
                            companyProfile.user.name?.charAt(0).toUpperCase() ??
                            "A"
                          }
                        />
                      )}
                      <div className="flex flex-col items-start text-start flex-1 min-w-0">
                        <p className="font-medium text-[#1C1C1C] flex items-center gap-1 truncate w-full">
                          <span className="truncate">
                            {companyProfile.user.name}
                          </span>
                          <span className="flex-shrink-0">
                            {companyProfile.user.verifiedBadge && (
                              <VerifiedBadge />
                            )}
                          </span>
                        </p>
                        <p className="text-gray-500 text-sm truncate w-full">
                          @{companyProfile.user.username}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
            return null;
          })()}

        {type === "user" && profile && companiesToShow.length > 0 && (
          <div className="px-4 md:px-0 mt-5 md:mt-7 hidden lg:block">
            <span className="hidden md:block font-semibold text-sm xl:text-lg text-black">
              Company Account
            </span>
            {companiesToShow?.map((item: any) => {
              const companyData = formatProfileData(item); // Use helper for company info
              return (
                <div
                  className="flex items-center gap-2 mt-2 cursor-pointer"
                  key={item.id}
                  onClick={() => handleSwitchAccount(item)}
                >
                  {companyData.image ? (
                    <Image
                      src={companyData.image}
                      alt={companyData.title}
                      className="w-6 xl:w-10 h-6 xl:h-10 rounded-full"
                      width={40}
                      height={40}
                      unoptimized
                    />
                  ) : (
                    <div className="w-6 xl:w-10 h-6 xl:h-10 rounded-full">
                      <TextShowOnProfile
                        firstLetter={
                          companyData.title?.charAt(0).toUpperCase() ?? "A"
                        }
                        width={6}
                        height={6}
                        className="w-6 xl:w-10 h-6 xl:h-10 rounded-full bg-[#3F51B5] flex items-center justify-center"
                      />
                    </div>
                  )}
                  <div className="flex flex-col items-start text-start text-sm xl:text-lg">
                    <p className="font-medium text-[#1C1C1C] flex items-center gap-1">
                      {companyData.title}
                      <span>
                        {companyData.verifiedBadge && <VerifiedBadge />}
                      </span>
                    </p>
                    <p className="text-gray-500 text-sm">
                      @{companyData.username}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Company Registration - Desktop/Tablet Sidebar */}
        {user?.profile &&
          user?.profile?.verifiedBadge &&
          type !== "company" && (
            <div className=" hidden md:flex -ml-2 flex-col justify-center items-center">
              <div className="text-black flex flex-col  w-full">
                <span className="xl:hidden -ml-1 font-semibold text-center text-sm">
                  Company
                </span>
                <Link
                  href={"/company_register"}
                  className="flex items-center -ml-2 xl:-ml-16 justify-center mt-2 text-[#3F51B5] font-medium text-sm xl:text-lg cursor-pointer "
                >
                  <div className="hidden">
                    <RegisterCompanyIcon />
                  <span className="hidden xl:block">Register Your Company</span>
                  </div>
                </Link>
              </div>
            </div>
          )}

        {/* Feedback Icon - Bottom Left Desktop */}
        <div className="px-4 md:px-3 mt-3 mb-1 hidden md:block lg:block">
          <Link
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setOpenFeedbackModal(true); // open feedback modal
            }}
            className="flex mb-5 items-center gap-2 text-[#3F51B5] cursor-pointer hover:opacity-80 transition-opacity"
          >
            <FeedBackIcon />
            <span className="hidden xl:block text-sm font-medium">
              Feedback
            </span>
          </Link>
          <div className="px-4 md:px-0 mt-auto mb-1 hidden md:block lg:block">
            {/* version label removed */}
          </div>
        </div>
      </aside>

      {/* --- Mobile Bottom Navigation --- */}
      <nav className="md:hidden lg:hidden fixed bottom-0 left-0 right-0 bg-white pt-1.5 pb-1 z-999">
        <ul className="flex justify-around items-center py-1">
          {/* 1. Home */}
          {(() => {
            const link = sidebarLinks.find((l) => l.icon === "home");
            if (!link) return null;
            const active = isLinkActive(link);
            return (
              <li key="home">
                <Link
                  href={!isDisabled || link.icon === "home" ? link.path : ""}
                  className={`flex flex-col items-center text-xs ${
                    active ? "text-[#3F51B5]" : "text-gray-600"
                  }`}
                  onClick={async (e) => {
                    if (isDisabled && link.icon !== "home") {
                      e.preventDefault();
                      dispatch(setRoute(link.path));
                      setOpenModal(true);
                    }
                    // ✅ Home button: allow navigation for both logged in and not logged in users
                    if (link.icon === "home") {
                      e.preventDefault();
                      // Close search bar if open
                      window.dispatchEvent(new CustomEvent("hideSearchBar"));
                      // Only fetch posts if user is logged in
                      if (!isDisabled) {
                        // Fetch and refresh posts
                        try {
                          const { data } = await fetchPosts({
                            variables: { limit: 20, cursor: null },
                          });
                          const feed = data?.personalizedFeed;
                          if (feed?.posts) {
                            dispatch(setPosts(feed.posts));
                          }
                        } catch (err) {
                          console.error("Error fetching posts:", err);
                        }
                      }
                      // Navigate to home
                      if (pathname !== "/") {
                        router.push("/");
                      } else {
                        // If already on home, scroll main content to top (not window)
                        const mainContent = document.querySelector("main");
                        if (mainContent) {
                          mainContent.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }
                    }
                  }}
                >
                  {iconsMap[link.icon]({ isActive: active, size: 22 })}
                </Link>
              </li>
            );
          })()}

          {/* 2. Search */}
          {(() => {
            const link = sidebarLinks.find((l) => l.icon === "search");
            if (!link) return null;
            const active = isLinkActive(link);
            return (
              <li key="search">
                <button
                  className={`flex flex-col items-center text-xs ${
                    active ? "text-[#3F51B5]" : "text-gray-600"
                  }`}
                  onClick={(e) => {
                    e.preventDefault();
                    // Dispatch custom event to show search bar
                    // window.dispatchEvent(new CustomEvent("showSearchBar"));
                    // Navigate to home if not already there
                    router.push("/explore");
                    console.log("explore");
                    if (pathname !== "/") {
                      router.push("/");
                      console.log("explore");
                    }
                  }}
                >
                  {iconsMap[link.icon]({ isActive: active, size: 22 })}
                </button>
              </li>
            );
          })()}

          {/* 3. Notifications */}
          {(() => {
            const link = sidebarLinks.find((l) => l.icon === "notifications");
            if (!link) return null;
            const active = isLinkActive(link);
            return (
              <li key="notifications">
                <Link
                  href={!isDisabled ? link.path : ""}
                  className={`flex flex-col items-center text-xs ${
                    active ? "text-[#3F51B5]" : "text-gray-600"
                  }`}
                  onClick={async (e) => {
                    if (isDisabled) {
                      e.preventDefault();
                      dispatch(setRoute(link.path));
                      setOpenModal(true);
                    } else {
                      // Mark notifications as read when clicking notification link
                      await handleNotificationClick();
                    }
                  }}
                >
                  {iconsMap[link.icon]({ isActive: active, size: 22 })}
                </Link>
              </li>
            );
          })()}

          {/* 5. Messages */}
          {(() => {
            const link = sidebarLinks.find((l) => l.icon === "messages");
            if (!link) return null;
            const active = isLinkActive(link);
            return (
              <li key="messages">
                <Link
                  href={!isDisabled ? link.path : ""}
                  className={`flex flex-col items-center text-xs ${
                    active ? "text-[#3F51B5]" : "text-gray-600"
                  }`}
                  onClick={(e) => {
                    if (isDisabled) {
                      e.preventDefault();
                      dispatch(setRoute(link.path));
                      setOpenModal(true);
                    } else {
                      // On mobile: go to messages list screen only (no sidebar)
                      if (window.innerWidth < 1024) {
                        e.preventDefault();
                        router.push(link.path);
                        // Do not open right sidebar — full-screen messages list instead
                      }
                    }
                  }}
                >
                  {iconsMap[link.icon]({ isActive: active, size: 22 })}
                </Link>
              </li>
            );
          })()}

          {/* 7. Trending (opens right sidebar) */}
          {(() => {
            const link = sidebarLinks.find((l) => l.icon === "more");
            if (!link) return null;
            const active = isLinkActive(link);
            return (
              <li key="more" className="relative">
                <button
                  onClick={() => {
                   
                      window.dispatchEvent(
                        new CustomEvent("openRightSidebar", {
                          detail: { source: "trending" },
                        }),
                      );
                  }}
                  className={`flex flex-col items-center text-xs ${
                    active ? "text-[#3F51B5]" : "text-gray-600"
                  }`}
                >
                  <TrendingIcon width={22} height={22} color="#1C1C1C" />
                </button>
              </li>
            );
          })()}
        </ul>
      </nav>
    </>
  );
}
