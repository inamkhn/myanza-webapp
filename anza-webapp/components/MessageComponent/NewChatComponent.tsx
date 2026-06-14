"use client";

import { RxCross1 } from "react-icons/rx";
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

type ModalProps = {
  setShowModal: React.Dispatch<React.SetStateAction<boolean>>;
};

const NewChatModal = ({ setShowModal }: ModalProps) => {
  const router = useRouter();
  const dispatch = useDispatch();
  const [searchText, setSearchText] = useState<string>("");

  const { data, error } = useQuery<
    SearchUserForChatResponse,
    SearchUserForChatVars
  >(SEARCH_USER_FOR_CHAT, {
    variables: { query: searchText, limit: 10 },
  });

  return (
    <div className="min-h-[60svh] max-h-[60svh] overflow-y-auto scrollbar-hidden">
      {/* Header  */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-4 w-40">
          <RxCross1
            className="text-[#3F51B5] cursor-pointer"
            size={20}
            onClick={() => setShowModal(false)}
          />
          <p className="text-lg font-bold text-black">New Message</p>
        </div>
      </div>
      {/* Search Bar */}
      <SearchBar
        placeholder="Search"
        searchText={searchText}
        setSearchText={setSearchText}
      />
      {/* Main Content */}
      <div className="mt-3">
        {Array.isArray(data?.searchUserForChat?.users) &&
          data?.searchUserForChat?.users?.length > 0 &&
          data?.searchUserForChat?.users?.map((item: any) => (
            <div
              key={item.id || item.username}
              className="flex items-center justify-between mb-4"
            >
              <div className="flex items-center gap-3">
                {item?.profileImage ? (
                  <Image
                    src={getImageUrl(item?.profileImage)}
                    alt={"Profile"}
                    className="w-10 h-10 rounded-full"
                    width={40}
                    height={40}
                    unoptimized
                  />
                ) : (
                  <TextShowOnProfile
                    firstLetter={item?.name?.charAt(0).toUpperCase() ?? "A"}
                  />
                )}

                <div>
                  <p className="font-medium text-sm text-[#1C1C1C] flex items-center gap-1">
                    {item?.name}
                    <span>{item?.verifiedBadge && <VerifiedBadge />}</span>
                  </p>
                  <p className="text-xs text-gray-500">@{item?.username}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  const userDetail = {
                    name: item?.name,
                    username: item?.username,
                    profileImage: item?.profileImage,
                    verifiedBadge: item?.verifiedBadge,
                  };
                  dispatch(setMessageUser(userDetail));
                  dispatch(clearChatMeta());
                  router.push(`/messages/${item?.id}`);
                  setShowModal(false);
                }}
                className="px-4 py-0.5 border text-[#3F51B5] cursor-pointer rounded-full text-sm"
              >
                Message
              </button>
            </div>
          ))}
      </div>
    </div>
  );
};

export default NewChatModal;
