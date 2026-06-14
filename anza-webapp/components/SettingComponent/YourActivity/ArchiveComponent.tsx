"use client";

import { useState } from "react";
import Image from "next/image";
import { FiSearch } from "react-icons/fi";
import { HiChevronDown } from "react-icons/hi";
import { PiTrashLight } from "react-icons/pi";
import { RiArrowGoBackFill } from "react-icons/ri";
import Heading from "@/components/ProfilePlan/Heading";

const PLACEHOLDER_TEXT =
  "Lorem ipsum dolor sit amet consectetur. Scelerisque vestibulum diam vel sed porttitor lectus elementum. Tortor suscipit";

// Mock archived items for the design (thumbnail can be replaced with real post image when wired to API)
const MOCK_ARCHIVED_ITEMS = Array.from({ length: 10 }, (_, i) => ({
  id: `archive-${i + 1}`,
  thumbnailUrl: "/images/emptyImage.png",
  content: PLACEHOLDER_TEXT,
  likesCount: 112,
  repostsCount: 16,
  commentsCount: 16,
  sharesCount: 5,
}));

export default function ArchiveComponent() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [selectAll, setSelectAll] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [items] = useState(MOCK_ARCHIVED_ITEMS);

  const toggleSelectAll = () => {
    const next = !selectAll;
    setSelectAll(next);
    setSelectedIds(next ? new Set(items.map((i) => i.id)) : new Set());
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRestore = (id: string) => {
    // TODO: wire to restore API
    console.log("Restore", id);
  };

  const handleDelete = (id: string) => {
    // TODO: wire to delete API
    console.log("Delete", id);
  };

  return (
    <div className="flex flex-col h-full max-h-[100vh] p-3 md:py-6 text-[#1C1C1C] max-w-4xl mx-auto overflow-hidden">
      <div className="flex-shrink-0">
        <Heading text="Archive" buttonText="Go Back" button />

        {/* Search + Date filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-6 mb-4">
          <div className="flex items-center px-4 py-1.5 border border-[#C6C6C6] rounded-full flex-1">
            <FiSearch className="text-gray-400 text-lg mr-3 " />
            <input
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full outline-none text-gray-700 placeholder-gray-400 bg-transparent"
            />
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setDateFilterOpen((o) => !o)}
              className="flex items-center justify-between gap-2 px-4 py-1.5 border border-[#C6C6C6] rounded-full w-full sm:w-auto min-w-[180px] text-gray-700"
            >
              <span className="text-sm">Date Archived</span>
              <HiChevronDown className="text-gray-500 w-5 h-5 " />
            </button>
            {dateFilterOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  aria-hidden
                  onClick={() => setDateFilterOpen(false)}
                />
                <div className="absolute top-full right-0 mt-2 w-56 py-2 bg-white border border-gray-200 rounded-xl shadow-lg z-20">
                  <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">
                    Most recent
                  </button>
                  <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">
                    Oldest first
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Select All */}
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="text-sm font-medium text-[#3F51B5] border border-[#3F51B5] px-4 py-1.5 rounded-full hover:bg-[#EEF1FF] transition"
          >
            {selectAll ? "Unselect All" : "Select All"}
          </button>
          <button
            type="button"
            onClick={() => handleRestore(Array.from(selectedIds).join(","))}
            className="inline-flex items-center justify-center gap-2 px-4 py-1.5 bg-[#3F51B5] text-white text-sm font-medium rounded-full hover:bg-[#32408F] transition"
          >
            <RiArrowGoBackFill className="w-4 h-4" />
            Restore
          </button>
        </div>
      </div>

      {/* Archived items list — only this section scrolls */}
      <div className="flex-1 min-h-0 max-h-[calc(100vh-280px)] overflow-y-auto border-t border-gray-200 pt-4 space-y-4 scrollbar-hidden">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col sm:flex-row gap-4 p-4 border border-gray-200 rounded-xl bg-white hover:bg-gray-50/50 transition"
          >
            <div className="flex flex-1 gap-4 min-w-0">
              <input
                type="checkbox"
                checked={selectedIds.has(item.id)}
                onChange={() => toggleItem(item.id)}
                className="mt-1 w-4 h-4 accent-[#3F51B5] cursor-pointer shrink-0"
              />
              <div className="relative w-16 h-16  rounded-lg overflow-hidden shrink-0 bg-gray-100">
                <Image
                  src={item.thumbnailUrl}
                  alt=""
                  fill
                  className="object-cover"
                  unoptimized
                  sizes="96px"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-800">{item.content}</p>
                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <svg
                      className="w-4 h-4"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 01-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 2 2 0 00-2 2v4H4.48a2 2 0 00-1.923 1.424l-1.2 6A2 2 0 003.48 18H6.057a2 2 0 001.1-1.79l.05-.025A2 2 0 006 15.763v-5.43z" />
                    </svg>
                    {item.likesCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    {item.repostsCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                    {item.commentsCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                      />
                    </svg>
                    {item.sharesCount}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col  gap-2 sm:items-center sm:shrink-0">
              <button
                type="button"
                onClick={() => handleRestore(item.id)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3F51B5] text-white text-xs font-medium rounded-full hover:bg-[#32408F] transition"
              >
                <RiArrowGoBackFill className="w-4 h-4" />
                Restore
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="inline-flex items-center justify-center gap-2 px-4 py-1.5 bg-white text-gray-700 text-xs font-medium rounded-full border border-gray-300 hover:bg-gray-50 transition"
              >
                <PiTrashLight className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
