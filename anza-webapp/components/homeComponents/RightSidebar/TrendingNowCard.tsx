"use client";

import ClientFormattedTime from "@/components/common/ClientFormattedTime";
import { TrendingPost } from "@/utils/types";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useState } from "react";
import LoginModal from "@/components/common/LoginModal";

const TrendingNowCard = ({
  data,
  onClick,
}: {
  data: TrendingPost | null;
  onClick: () => void;
}) => {
  const router = useRouter();

  const posts = data?.trendingPosts ?? [];
  const user = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  return (
    <div className="w-full mt-4 p-2 rounded-3xl border shadow-sm border-[#C6C6C6]  overflow-y-auto scrollbar-hidden">
      <h2 className="font-bold text-lg mb-4 text-[#1C1C1C]">Trending now</h2>

      {posts.length === 0 ? (
        <p className="text-sm text-gray-500 text-center mt-10">
          No trending posts available
        </p>
      ) : (
        posts.map((item, index) => (
          <div
            key={index}
            className="mb-3 cursor-pointer"
            onClick={() => {
              // if (!user?.profile) {
              //   setShowLoginModal(true);
              //   return;
              // }
              router.push(`/status/${item?.slug}`);
            }}
          >
            <p className="text-[12px] lg:text-sm text-gray-700">
              {item.content.split(/(@\w+)/g).map((part, idx) =>
                part.startsWith("@") ? (
                  <span
                    key={idx}
                    className="text-blue-500 font-medium cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      const username = part.slice(1);
                      router.push(`/profile/${username}`);
                      onClick();
                    }}
                  >
                    {part}
                  </span>
                ) : (
                  part
                )
              )}
            </p>
            <p className="text-xs text-gray-500">
              Germany • <ClientFormattedTime createdAt={item.createdAt} className="text-xs text-gray-500" />
            </p>
          </div>
        ))
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </div>
  );
};

export default TrendingNowCard;
