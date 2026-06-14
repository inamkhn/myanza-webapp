// File: components/Search/SearchPeopleList.tsx
"use client";

import { useEffect, useRef } from "react";
import { SearchUser } from "@/utils/searchSuggestionTypes";
import SearchUserCard from "./SearchUserCard";
import EmptyPeople from "./EmptyPeople";

export default function SearchPeopleList({
  users,
  activeTab,
  hasMore,
  nextCursor,
  onLoadMore,
  loading,
}: {
  users: SearchUser[];
  activeTab: string;
  hasMore?: boolean;
  nextCursor?: string | null;
  onLoadMore?: () => void;
  loading?: boolean;
}) {
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const loadingLock = useRef(false);
  const hasMoreRef = useRef<boolean>(hasMore ?? false);

  // Keep ref in sync with prop
  useEffect(() => {
    hasMoreRef.current = hasMore ?? false;
  }, [hasMore]);

  /**
   * ✅ Infinite scroll observer for loading more users
   * Only active when:
   * - activeTab is "People" (not "All")
   * - hasMore is true
   * - not currently loading
   */
  useEffect(() => {
    // Only enable pagination on "People" tab, not "All" tab
    if (
      activeTab !== "People" ||
      !hasMoreRef.current ||
      loading ||
      !onLoadMore
    ) {
      return;
    }

    if (!loaderRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !loadingLock.current &&
          hasMoreRef.current &&
          onLoadMore
        ) {
          loadingLock.current = true;
          onLoadMore();
          // Reset lock after a short delay to allow next load
          setTimeout(() => {
            loadingLock.current = false;
          }, 1000);
        }
      },
      { rootMargin: "200px" }
    );

    const currentLoader = loaderRef.current;
    observer.observe(currentLoader);

    return () => {
      observer.disconnect();
    };
  }, [activeTab, hasMore, loading, onLoadMore]);

  return (
    <div className="">
      {users.length === 0 ? (
        <EmptyPeople />
      ) : (
        <>
          {activeTab === "All" && (
            <h1 className="font-bold text-xl text-black pb-3">People</h1>
          )}

          {users.map((user) => (
            <SearchUserCard key={user.username || user.name} user={user} />
          ))}

          {/* ✅ Loader element for infinite scroll - only show on "People" tab */}
          {activeTab === "People" && hasMore && (
            <div
              ref={loaderRef}
              className="h-10 w-full flex items-center justify-center py-4"
            >
              {loading && (
                <div role="status" className="flex items-center justify-center">
                  <svg
                    aria-hidden="true"
                    className="w-8 h-8 text-neutral-tertiary animate-spin fill-brand"
                    viewBox="0 0 100 101"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                      fill="#8D52A1"
                    />
                    <path
                      d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                      fill="#48C4F2"
                    />
                  </svg>
                  <span className="sr-only">Loading...</span>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
