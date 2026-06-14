"use client";

import { GET_COLLECTIONS_QUERY } from "@/lib/graphql/apis";
import { useLazyQuery } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";
import {
  GetCollectionsResponse,
  GetCollectionsVariables,
} from "@/utils/savedPageTypes";
import { TickIcon } from "../SettingComponent/Verified/icons";
export default function CollectionPickerModal({
  isOpen,
  onClose,
  onSelect,
  onCreateNew,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
}) {
  const [savedToCollection, setSavedToCollection] = useState<string>("");
  const [fetchCollection, { data, loading }] = useLazyQuery<
    GetCollectionsResponse,
    GetCollectionsVariables
  >(GET_COLLECTIONS_QUERY, { fetchPolicy: "network-only" });

  useEffect(() => {
    if (isOpen) fetchCollection({ variables: { cursor: null, limit: 20 } });
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white w-full max-w-lg p-6 rounded-2xl relative">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSavedToCollection("");
            onClose();
          }}
          className="absolute top-4 right-4 transition "
        >
          <IoClose size={24} className="text-[#3F51B5] cursor-pointer" />
        </button>

        <h2 className="text-2xl font-semibold mb-4 text-[#222222]">
          Save to Collection
        </h2>

        <div className="space-y-4 max-h-72 overflow-y-auto">
          {loading && <p>Loading...</p>}

          {data?.collections?.collections?.map((col) => (
            <div
              key={col.id}
              onClick={() => {
                setSavedToCollection(col.id);
              }}
              className="p-4 border rounded-xl cursor-pointer hover:bg-gray-100 relative"
            >
              <p className="font-medium text-[#222222]">{col.name}</p>
              <p className="text-sm text-gray-500">{col.posts ?? 0} items</p>
              {savedToCollection === col.id && (
                <div className="absolute top-2 right-0  text-white px-2 py-0.5  text-xs">
                  <TickIcon />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* CREATE NEW */}
        <button
          onClick={() => {
            if (savedToCollection) {
              onSelect(savedToCollection);
            } else {
              onCreateNew();
            }
          }}
          className="mt-6 w-full py-3 bg-[#3F51B5] text-white rounded-full"
        >
          {savedToCollection ? `Saved` : " + Create new collection"}
        </button>
      </div>
    </div>
  );
}
