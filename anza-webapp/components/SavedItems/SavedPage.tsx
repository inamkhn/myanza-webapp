"use client";

import SavedItemList from "@/components/SavedItems/SavedItemsList";
import {
  GetCollectionItemsResponse,
  GetCollectionItemsVariables,
  SavedPostItem,
} from "@/utils/savedPageTypes";
import { VscSettings } from "react-icons/vsc";
import SavedEmpty from "./SavedEmpty";
import { GET_COLLECTION_ITEMS_QUERY } from "@/lib/graphql/apis";
import { useQuery } from "@apollo/client/react";
import { IoIosArrowBack } from "react-icons/io";
import { useRouter } from "next/navigation";

export default function SavedPage({
  savedPosts,
  collectionId,
}: {
  savedPosts: SavedPostItem[];
  collectionId?: string;
}) {
  const router = useRouter();
  // If collectionId is provided, fetch collection items, otherwise fetch saved posts
  const { data } = useQuery<
    GetCollectionItemsResponse,
    GetCollectionItemsVariables
  >(GET_COLLECTION_ITEMS_QUERY, {
    variables: {
      collectionId: collectionId ?? "",
      cursor: null,
      limit: 20,
    },
    skip: !collectionId,
  });

  const collectionPosts = data?.collectionItems?.savedPosts ?? [];
  const items = collectionId ? collectionPosts : savedPosts;
  return (
    <div className="px-1 w-full md:py-2 mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center justify-between mt-2 lg:mt-2 w-full">
          <div className="flex items-center gap-3">
            <IoIosArrowBack
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/", { scroll: false });
                }
              }}
              className="cursor-pointer text-[#1C1C1C]"
              size={18}
            />
            <h1 className="text-lg md:text-3xl text-[#1C1C1C] font-bold">
              Saved items
            </h1>
          </div>
          <VscSettings className="text-lg md:text-xl text-gray-600 cursor-pointer size-6 md:size-8" />
        </div>
      </div>
      {items.length === 0 ? (
        <SavedEmpty />
      ) : (
        <div
          className="overflow-y-auto mt-2 space-y-4 pr-1 scrollbar-hidden"
          style={{ maxHeight: "calc(100vh - 140px)" }}
          onWheel={(e) => {
            const container = e.currentTarget;
            if (
              container.scrollHeight - container.scrollTop <=
                container.clientHeight + 1 &&
              e.deltaY > 0
            ) {
              e.preventDefault(); // Prevent page scroll when reaching bottom
            } else if (container.scrollTop <= 0 && e.deltaY < 0) {
              e.preventDefault(); // Prevent page scroll when at top
            }
          }}
        >
          <SavedItemList items={items} />
        </div>
      )}
    </div>
  );
}
