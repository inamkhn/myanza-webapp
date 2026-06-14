"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useDispatch } from "react-redux";
import SearchBar from "@/components/homeComponents/Header/SearchBar";
import MessagesCard from "@/components/homeComponents/RightSidebar/MessagesCard";
import ChatAndRequestOption from "@/components/homeComponents/RightSidebar/ChatAndRequestOption";
import { VerifiedBadge } from "@/components/icons";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { getImageUrl } from "@/utils/Helper";
import { GET_CHATS_QUERY, SEARCH_USER_FOR_CHAT } from "@/lib/graphql/apis";
import { useQuery } from "@apollo/client/react";
import {
  GetChatsResponse,
  GetChatsVariables,
  SearchUserForChatResponse,
  SearchUserForChatVars,
} from "@/utils/chatType";
import { setMessageUser } from "@/redux/store/slices/authSlices";
import EmptyMessages from "./EmptyMessages";
import { ChatsListSectionSkeleton } from "./MessagesSkeleton";

type ChatData = {
  data: import("@/utils/chatType").ChatItem[];
  pending: number;
  accepted: number;
  blocked: number;
};

export default function MessagesListScreen() {
  const router = useRouter();
  const dispatch = useDispatch();

  const [filter, setFilter] = useState<"ACCEPTED" | "PENDING" | "BLOCKED">(
    "ACCEPTED",
  );
  const [searchUser, setSearchUser] = useState("");
  const [chats, setChats] = useState<ChatData>({
    data: [],
    pending: 0,
    accepted: 0,
    blocked: 0,
  });

  const { data: chatsData, loading: chatsLoading } = useQuery<
    GetChatsResponse,
    GetChatsVariables
  >(GET_CHATS_QUERY, {
    variables: { limit: 20, filter },
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });

  const { data: asSuggestedUser } = useQuery<
    SearchUserForChatResponse,
    SearchUserForChatVars
  >(SEARCH_USER_FOR_CHAT, {
    variables: { query: searchUser, limit: 10 },
    skip: !searchUser || searchUser.trim().length === 0,
  });

  useEffect(() => {
    if (chatsData?.getChats) {
      setChats({
        data: chatsData.getChats.data ?? [],
        pending: chatsData.getChats.pending ?? 0,
        accepted: chatsData.getChats.accepted ?? 0,
        blocked: chatsData.getChats.blocked ?? 0,
      });
    }
  }, [chatsData]);

  const hasChats = chats.data.length > 0;
  const suggestedUsers = asSuggestedUser?.searchUserForChat?.users ?? [];
  const showSearchResults = searchUser.trim().length > 0;
  const showEmpty = !hasChats && !showSearchResults;
  const showList = hasChats && !showSearchResults;
  const showChatsSkeleton =
    chatsLoading && !showSearchResults && !hasChats;

  return (
    <section className="box-border flex h-full min-h-0 flex-col text-black px-[2%]">
      {/* Pinned under app header: does not scroll with the list */}
      <div className="mx-auto w-full max-w-[650px] flex-shrink-0 bg-white md:pt-2 md:pt-4 md:pb-3 z-20 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <SearchBar
            placeholder="Search"
            setSearchText={setSearchUser}
            searchText={searchUser}
          />
          <button
            type="button"
            onClick={() => router.push("/messages?new=true")}
            className="flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#3F51B5] px-4 py-2 text-sm font-semibold text-[#3F51B5] transition-colors hover:bg-[#F5F6FF]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
          </button>
        </div>
        <div className="mt-3">
          <ChatAndRequestOption
            filter={filter}
            setFilter={setFilter}
            pending={chats.pending}
            accepted={chats.accepted}
            blocked={chats.blocked}
          />
        </div>
      </div>

      <div
        data-messages-scroll
        className="min-h-0 flex-1 overflow-y-auto scrollbar-hidden pb-8 md:pb-10"
      >
        <div className="mx-auto flex w-full max-w-[650px] flex-col">
          {showChatsSkeleton && <ChatsListSectionSkeleton />}

          {showEmpty && !showChatsSkeleton && (
            <EmptyMessages filter={filter} />
          )}

          {showSearchResults && (
            <div className="space-y-4 pt-2">
              {Array.isArray(suggestedUsers) && suggestedUsers.length > 0 ? (
                suggestedUsers.map((item: any) => (
                  <div
                    key={item.id || item.username}
                    className="mb-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {item?.profileImage ? (
                        <Image
                          src={
                            getImageUrl(item?.profileImage) ||
                            "/images/defaultProfile.jpg"
                          }
                          alt="Profile"
                          className="h-10 w-10 rounded-full"
                          width={40}
                          height={40}
                          unoptimized
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (
                              target.src !== "/images/defaultProfile.jpg"
                            ) {
                              target.src = "/images/defaultProfile.jpg";
                            }
                          }}
                        />
                      ) : (
                        <TextShowOnProfile
                          firstLetter={
                            item?.name?.charAt(0).toUpperCase() ?? "A"
                          }
                        />
                      )}
                      <div>
                        <p className="flex items-center gap-1 text-sm font-medium text-[#1C1C1C]">
                          {item?.name}
                          <span>
                            {item?.verifiedBadge && <VerifiedBadge />}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500">
                          @{item?.username}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(
                          setMessageUser({
                            name: item?.name,
                            username: item?.username,
                            profileImage: item?.profileImage,
                            verifiedBadge: item?.verifiedBadge,
                          }),
                        );
                        setSearchUser("");
                        router.push(`/messages/${item?.id}`);
                      }}
                      className="cursor-pointer rounded-full border px-4 py-0.5 text-sm text-[#3F51B5]"
                    >
                      Message
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500">No users found</p>
              )}
            </div>
          )}

          {showList && !showChatsSkeleton && (
            <MessagesCard
              data={chats.data}
              filter={filter}
              suggestedUser={asSuggestedUser}
              onClick={() => {}}
            />
          )}
        </div>
      </div>
    </section>
  );
}
