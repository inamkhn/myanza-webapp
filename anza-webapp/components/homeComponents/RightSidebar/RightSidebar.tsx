import { AiFillCloseSquare } from "react-icons/ai";
import { FiSearch } from "react-icons/fi";
import UserProfileCard from "./UserProfileCard";
import TrendingNowCard from "./TrendingNowCard";
import FollowPeopleCard from "./FollowPeopleCard";
import { usePathname } from "next/navigation";
import SearchBar from "../Header/SearchBar";
import MessagesCard from "./MessagesCard";
import SettingPageCard from "./SettingPageCard";
import SavedPageRightSide from "@/components/SavedItems/SavedPageRightSide";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GetFollowSuggestion, TrendingPost } from "@/utils/types";
import {
  GET_CHATS_QUERY,
  GET_COLLECTIONS_QUERY,
} from "@/lib/graphql/apis";
import { useLazyQuery } from "@apollo/client/react";
import SkeletonLoader from "@/components/common/SkeletonLoader";
import {
  ChatItem,
  GetChatsResponse,
  GetChatsVariables,
} from "@/utils/chatType";
import ChatAndRequestOption from "./ChatAndRequestOption";
import { useEffect, useState, useRef } from "react";
import TrendingTopics from "./TrendingTopics";
import { TrendingTopic } from "@/utils/trendingTopicTypes";
import {
  GetCollectionsResponse,
  GetCollectionsVariables,
} from "@/utils/savedPageTypes";

type ChatData = {
  data: ChatItem[];
  pending: number;
  accepted: number;
  blocked: number;
};

export default function RightSideBar({
  sidebarOpen,
  toggleSidebar,
  rightSideChats,
  followSuggestions,
  trendingTopics,
  trendingPosts,
  forceTrending = false,
}: {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  rightSideChats: ChatData;
  followSuggestions: GetFollowSuggestion["followSuggestions"];
  trendingTopics: TrendingTopic[];
  trendingPosts: TrendingPost | null;
  forceTrending?: boolean;
}) {
  const dispatch = useDispatch();
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const pathname = usePathname();
  const [chats, setChats] = useState<ChatData>(rightSideChats);
  const [filter, setFilter] = useState<"ACCEPTED" | "PENDING" | "BLOCKED">(
    "ACCEPTED",
  );
  const [searchUser, setSearchUser] = useState<string>("");
  const [feedSearchValue, setFeedSearchValue] = useState<string>("");
  const sidebarRef = useRef<HTMLElement | null>(null);

  const [fetchChats, { data: chatsData, loading: asLoading, called }] =
    useLazyQuery<GetChatsResponse, GetChatsVariables>(GET_CHATS_QUERY, {
      fetchPolicy: "network-only",
    });

  const [
    fetchCollection,
    {
      data: collectionData,
      loading: collectionLoading,
      error: collectionError,
    },
  ] = useLazyQuery<GetCollectionsResponse, GetCollectionsVariables>(
    GET_COLLECTIONS_QUERY,
    {
      fetchPolicy: "network-only",
    },
  );
  // Fetch collections only when we're on /saved (don't depend on collectionData or we re-fetch when data arrives)
  useEffect(() => {
    if (pathname.includes("/saved")) {
      fetchCollection({ variables: { cursor: null, limit: 20 } });
    }
  }, [pathname, fetchCollection]);

  // Extract chat id from URL when on /messages/[id] (e.g. /messages/abc-123 -> abc-123)
  const messagesPathMatch = pathname.match(/^\/messages\/([^/]+)$/);
  const currentChatIdFromUrl =
    messagesPathMatch && messagesPathMatch[1] !== "messages"
      ? messagesPathMatch[1]
      : null;

  // 🔹 Debounced fetch - triggers on filter OR search changes
  useEffect(() => {
    if (!pathname.includes("/messages")) return;

    const searchQuery = searchUser || undefined;

    const debounceTimer = setTimeout(() => {
      fetchChats({
        variables: {
          limit: 10,
          filter,
          query: searchQuery,
        },
      });
    }, 300);

    return () => clearTimeout(debounceTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, searchUser, pathname]);

  const messageTab = pathname.includes("/messages");
  // 🔹 Update chats when new data arrives
  useEffect(() => {
    if (messageTab) {
      if (chatsData?.getChats) {
        setChats({
          data: chatsData?.getChats?.data ?? [],
          pending: chatsData?.getChats?.pending ?? 0,
          accepted: chatsData?.getChats?.accepted ?? 0,
          blocked: chatsData?.getChats?.blocked ?? 0,
        });
      }
      // Only redirect if no data AND no search active AND not viewing specific chat
      if (!chatsData?.getChats?.data?.length && !searchUser && !currentChatIdFromUrl) {
        router.push("/messages");
      }
    }
  }, [chatsData, messageTab, currentChatIdFromUrl, router, searchUser]);

  // 🔹 When URL has a chat id that's not in the current list (e.g. from notification), refetch with larger limit
  useEffect(() => {
    if (
      !currentChatIdFromUrl ||
      !chats?.data?.length ||
      chats.data.some((c) => c.id === currentChatIdFromUrl)
    )
      return;
    console.log("[Search] Refetching for missing chat ID in URL");
    fetchChats({ variables: { limit: 50, filter, query: searchUser || undefined } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentChatIdFromUrl]);  // Removed chats?.data to prevent loop

  // Close sidebar when clicking outside (mobile and tablet only)
  useEffect(() => {
    if (!sidebarOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node | null;
      // Only close on mobile/tablet (when sidebar is fixed/overlay)
      const isMobileOrTablet = window.innerWidth < 1024; // lg breakpoint

      if (
        isMobileOrTablet &&
        sidebarRef.current &&
        !sidebarRef.current.contains(target)
      ) {
        toggleSidebar();
      }
    };

    // Add overlay background when sidebar is open on mobile/tablet
    const isMobileOrTablet = window.innerWidth < 1024;
    if (isMobileOrTablet && sidebarOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      // Prevent body scroll when sidebar is open
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "unset";
    };
  }, [sidebarOpen, toggleSidebar]);

  // loading for non-messages pages (trending/follow cards)
  const loading = trendingPosts ? false : true;
  // loading specifically for the chat list in the messages sidebar
  const chatsLoading = messageTab && asLoading && !called;
  return (
    <>
      {/* Overlay background for mobile/tablet */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={toggleSidebar}
        />
      )}
      <aside
        ref={sidebarRef}
        className={`
          fixed lg:relative h-screen lg:h-full lg:min-h-0 overflow-hidden bg-white top-0 right-0 
          w-[70%] max-w-[300px] lg:max-w-[350px] xl:max-w-auto
           shadow-xl md:shadow-none border-gray-200
          transform transition-transform duration-300 ease-in-out
          ${
            sidebarOpen
              ? "translate-x-0 w-full"
              : "translate-x-full md:translate-x-full lg:translate-x-0"
          }
          ${sidebarOpen ? "block z-50" : "hidden md:block"}
        `}
      >
        <div className="h-full px-6 py-2 flex flex-col">
          {/* Header: fixed (does not scroll) */}
          <div className="flex-shrink-0 bg-white pb-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {user ? (
                  <UserProfileCard userDetails={user} />
                ) : (
                  <div
                    className="cursor-pointer h-12 flex items-center gap-3 p-2 rounded-full border border-[#C6C6C6]"
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push("/join");
                    }}
                  >
                    <Image
                      src="/images/defaultProfile.jpg"
                      alt="Profile"
                      width={40}
                      height={40}
                      className="rounded-full flex-shrink-0"
                      unoptimized
                    />
                    <p className="font-medium text-[#1C1C1C] truncate">
                      Log in
                    </p>
                  </div>
                )}
              </div>
              {/* <button
                type="button"
                onClick={toggleSidebar}
                className="flex-shrink-0 p-1.5 rounded-full hover:bg-gray-100 sm:flex md:flex lg:hidden cursor-pointer"
                aria-label="Close sidebar"
              >
                <AiFillCloseSquare color={"#3F51B5"} size={24} />
              </button> */}
            </div>
          </div>

          {/* Scrollable middle section only */}
          <div className="flex-1 min-h-0 w-full overflow-y-auto scrollbar-hidden pb-0">
            {pathname.includes("settings") ? (
              <div className="pt-4">
                <SearchBar placeholder="Search settings" />
                <SettingPageCard onClick={toggleSidebar} />
              </div>
            ) : pathname.includes("saved") ? (
              <div className="pt-4">
                <SavedPageRightSide
                  collectionData={collectionData}
                  userId={user?.profile?.id ?? null}
                />
              </div>
            ) : (
              <div>
                {pathname.includes("/messages") && !forceTrending ? (
                  <>
                    <div className="pt-4 flex flex-col gap-3">
                      {/* New Message button - navigates to /messages?new=true */}
                      <button
                        onClick={() => router.push("/messages?new=true")}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full border border-[#3F51B5] text-[#3F51B5] font-semibold text-sm hover:bg-[#F5F6FF] transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <line x1="12" y1="8" x2="12" y2="16" />
                          <line x1="8" y1="12" x2="16" y2="12" />
                        </svg>
                        New Message
                      </button>
                      {/* Search */}
                      <SearchBar
                        placeholder="Search"
                        setSearchText={setSearchUser}
                        searchText={searchUser}
                      />
                      {/* Tabs */}
                      <ChatAndRequestOption
                        filter={filter}
                        setFilter={setFilter}
                        pending={chats?.pending}
                        accepted={chats?.accepted}
                        blocked={chats?.blocked}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {/* Search bar shown with right sidebar on feed */}
                    {/* <div className="pt-2 bg-red-500 pb-3">
                      <div
                        className="flex items-center px-4 py-2 border border-[#8E8E8E] rounded-full w-full bg-white"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <FiSearch className="text-gray-400 text-lg mr-3 flex-shrink-0" />
                        <input
                          type="text"
                          placeholder="Search..."
                          value={feedSearchValue}
                          onChange={(e) => setFeedSearchValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && feedSearchValue.trim()) {
                              e.preventDefault();
                              router.push(
                                `/explore?q=${encodeURIComponent(feedSearchValue.trim())}`,
                              );
                              toggleSidebar();
                            }
                          }}
                          className="w-full outline-none text-gray-700 placeholder-gray-400 text-sm"
                        />
                      </div>
                    </div> */}
                    {loading ? (
                      <SkeletonLoader headerText={"Trending now"} />
                    ) : (
                      <TrendingNowCard
                        data={trendingPosts}
                        onClick={toggleSidebar}
                      />
                    )}
                  </>
                )}
                <div className="pt-4">
                  {pathname.includes("/messages") && !forceTrending ? (
                    <>
                      {chatsLoading ? (
                        <SkeletonLoader headerText={"Start Messaging"} />
                      ) : (
                        <MessagesCard
                          data={chats?.data}
                          filter={filter}
                          onClick={toggleSidebar}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {loading ? (
                        <SkeletonLoader headerText={"Follow People"} />
                      ) : (
                        <div>
                          <FollowPeopleCard
                            followSuggestions={followSuggestions}
                          />
                          <TrendingTopics trendingTopics={trendingTopics} />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer: fixed at bottom (does not scroll) */}
          <div className="flex flex-col gap-1 items-center">
          <div className="flex-shrink-0 pt-0 w-full flex justify-center items-center gap-3 text-xs xl:text-sm text-gray-500">
            <Link
              href="/privacy-policy"
              onClick={toggleSidebar}
              className="cursor-pointer hover:text-gray-700"
            >
              Privacy Policy
            </Link>
            <Link
              href="/impressum"
              onClick={toggleSidebar}
              className="cursor-pointer hover:text-gray-700"
            >
              Impressum (Legal)
            </Link>
            <Link
              href="/cookie-policy"
              onClick={toggleSidebar}
              className="cursor-pointer hover:text-gray-600"
            >
              Cookies
            </Link>
          </div>
            <div className="w-full text-center text-xs text-gray-500">
            {`${process.env.NEXT_PUBLIC_VERSION}`}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
