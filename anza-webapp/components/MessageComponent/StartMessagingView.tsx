"use client";

import SearchBar from "../homeComponents/Header/SearchBar";
import Image from "next/image";
import { useQuery } from "@apollo/client/react";
import { SEARCH_USER_FOR_CHAT } from "@/lib/graphql/apis";
import { useState } from "react";
import { getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { setMessageUser } from "@/redux/store/slices/authSlices";
import {
  SearchUserForChatResponse,
  SearchUserForChatVars,
} from "@/utils/chatType";
import { clearChatMeta } from "@/redux/store/slices/chatMetaSlice";
import { VerifiedBadge } from "../icons";

const StartMessagingView = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const [searchText, setSearchText] = useState<string>("");

  const { data, error } = useQuery<
    SearchUserForChatResponse,
    SearchUserForChatVars
  >(SEARCH_USER_FOR_CHAT, {
    variables: { query: searchText, limit: 10 },
  });

  const handleUserSelect = (item: any) => {
    const userDetail = {
      name: item?.name,
      username: item?.username,
      profileImage: item?.profileImage,
      verifiedBadge: item?.verifiedBadge,
    };
    dispatch(setMessageUser(userDetail));
    dispatch(clearChatMeta());
    router.push(`/messages/${item?.id}`);
  };

  return (
    <div
      data-messages-scroll
      className="flex h-full min-h-0 max-h-full flex-col overflow-y-auto scrollbar-hidden bg-white w-full p-6"
    >
      <div>
        <h1 className="text-[32px] font-bold text-black pb-2">Messages</h1>
      </div>
      
      {/* Search Bar */}
      <div className="mb-6">
        <SearchBar
          placeholder="Search"
          searchText={searchText}
          setSearchText={setSearchText}
        />
      </div>
      
      {/* Start Messaging Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-bold text-black mb-6">Start messaging</h2>
        
        {/* User List */}
        <div className="space-y-4">
          {Array.isArray(data?.searchUserForChat?.users) &&
          data?.searchUserForChat?.users?.length > 0 ? (
            data?.searchUserForChat?.users?.map((item: any) => (
              <div
                key={item.id || item.username}
                className="flex items-center justify-between py-2"
              >
                <div className="flex items-center gap-3">
                  {item?.profileImage ? (
                    <Image
                      src={getImageUrl(item?.profileImage)}
                      alt={"Profile"}
                      className="w-12 h-12 rounded-full object-cover"
                      width={48}
                      height={48}
                      unoptimized
                    />
                  ) : (
                    <TextShowOnProfile
                      firstLetter={item?.name?.charAt(0).toUpperCase() ?? "A"}
                    />
                  )}
                  <div>
                    <p className="font-semibold text-[#1C1C1C] flex items-center gap-1">
                      {item?.name}
                      <span>{item?.verifiedBadge && <VerifiedBadge />}</span>
                    </p>
                    <p className="text-sm text-gray-500">
                      {item?.city && item?.country 
                        ? `${item.city}, ${item.country}` 
                        : item?.city || item?.country || `@${item?.username}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleUserSelect(item)}
                  className="px-5 py-1.5 border border-[#3F51B5] text-[#3F51B5] cursor-pointer rounded-full text-sm font-medium hover:bg-[#F5F6FF] transition-colors"
                >
                  Message
                </button>
              </div>
            ))
          ) : searchText ? (
            <p className="text-gray-500 text-sm text-center py-8">
              No users found
            </p>
          ) : (
            <p className="text-gray-400 text-sm text-center py-8">
              Start typing to search for users
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default StartMessagingView;
