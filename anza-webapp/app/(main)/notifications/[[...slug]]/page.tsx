"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import NotificationTabs from "@/components/notificationComponent/NotificationTabs";
import NotificationList from "@/components/notificationComponent/NotificationList";
import NotificationListSkeleton from "@/components/notificationComponent/NotificationListSkeleton";
import SearchBar from "@/components/homeComponents/Header/SearchBar";
import { usePathname, useRouter } from "next/navigation";
import {
  GetNotificationsResponse,
  NotificationItem,
  DeleteNotificationsResponse,
  DeleteNotificationsVariables,
} from "@/utils/notificationTypes";
import { NetworkStatus } from "@apollo/client";
import { useQuery, useMutation } from "@apollo/client/react";
import {
  GET_NOTIFICATION_QUERY,
  DELETE_NOTIFICATION_MUTATION,
  DELETE_MULTIPLE_NOTIFICATIONS_MUTATION,
} from "@/lib/graphql/apis";
import {
  AllNotificationsEmptyIcon,
  MentionNotificationsEmptyIcon,
  SilentNotificationsEmptyIcon,
} from "@/components/icons";
import Modal from "@/components/common/Modal";

export default function NotificationsPage() {
  const router = useRouter();
  const pathname = usePathname();

  // Single source of truth: tab is derived from URL so the query runs only once when switching tabs (no state → pathname sync → extra refetch)
  const getTabFromPathname = (p: string | null): "All" | "Mentions" | "Silent" => {
    if (p?.includes("/mentions")) return "Mentions";
    if (p?.includes("/silent")) return "Silent";
    return "All";
  };
  const activeTab = getTabFromPathname(pathname);

  const [notificationQuery, setNotificationQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(notificationQuery);
    }, 500); // ⏱️ wait 500ms after user stops typing

    return () => clearTimeout(timer);
  }, [notificationQuery]);

  // Determine the type to send to API based on activeTab
  const getTypeFromTab = (tab: "All" | "Mentions" | "Silent") => {
    if (tab === "Mentions") return "mention";
    if (tab === "Silent") return "silent";
    return null;
  };

  // Apollo Query
  // Note: Query automatically refetches when activeTab changes (variables change)
  const notificationType =
    getTypeFromTab(activeTab)?.toUpperCase() || undefined;
  const { data, loading, error, fetchMore, networkStatus } =
    useQuery<GetNotificationsResponse>(GET_NOTIFICATION_QUERY, {
      variables: {
        limit: 20,
        type: notificationType,
        query: debouncedQuery || "",
        cursor: null,
      },
      fetchPolicy: "cache-and-network",
      notifyOnNetworkStatusChange: true,
    });

  // Selection and delete state; removedIds = hide deleted from UI instantly (no refetch)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());

  const [notificationToDelete, setNotificationToDelete] = useState<
    string | null
  >(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [deleteNotification] = useMutation(DELETE_NOTIFICATION_MUTATION, {
    onError: (err) => {
      console.error("Delete notification error:", err);
    },
  });

  const [deleteNotifications] = useMutation<
    DeleteNotificationsResponse,
    DeleteNotificationsVariables
  >(DELETE_MULTIPLE_NOTIFICATIONS_MUTATION, {
    onError: (err) => {
      console.error("Delete notifications error:", err);
    },
  });

  // Clear removedIds when tab or query changes
  useEffect(() => {
    setRemovedIds(new Set());
  }, [activeTab, debouncedQuery]);

  // Reset loadingMore when query variables change
  useEffect(() => {
    setLoadingMore(false);
    loadingLock.current = false;
  }, [activeTab, debouncedQuery]);

  const rawNotifications: NotificationItem[] =
    data?.getNotifications.items ?? [];
  const notifications = rawNotifications.filter((n) => !removedIds.has(n.id));
  const hasMore = data?.getNotifications.hasMore ?? false;
  const nextCursor = data?.getNotifications.nextCursor ?? null;

  /** Wait for network (incl. cache-and-network refetch) before empty state — avoids flash of “no notifications” while fetching. */
  const awaitingNotifications =
    notifications.length === 0 &&
    !error &&
    (networkStatus === NetworkStatus.loading ||
      networkStatus === NetworkStatus.setVariables ||
      networkStatus === NetworkStatus.refetch);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(notifications.map((n) => n.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleConfirmDeleteSingle = (id?: string) => {
    const toDelete = id ?? notificationToDelete;
    if (!toDelete) return;
    setRemovedIds((prev) => new Set(prev).add(toDelete));
    setNotificationToDelete(null);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(toDelete);
      return next;
    });
    deleteNotification({ variables: { notificationId: toDelete } });
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    setShowBulkDeleteConfirm(false);
    try {
      const result = await deleteNotifications({
        variables: { notificationIds: ids },
      });
      const deletedIds =
        result.data?.deleteNotifications?.notificationIds ?? [];
      if (deletedIds.length === 0) return;
      setRemovedIds((prev) => {
        const next = new Set(prev);
        deletedIds.forEach((id) => next.add(id));
        return next;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        deletedIds.forEach((id) => next.delete(id));
        return next;
      });
      if (deletedIds.length === ids.length) setSelectionMode(false);
    } catch (err) {
      console.error("Bulk delete error:", err);
    }
  };

  const allSelected =
    notifications.length > 0 && selectedIds.size === notifications.length;
  const someSelected = selectedIds.size > 0;

  // Loader ref for infinite scroll
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const loadingLock = useRef(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Load more notifications — preserve scroll position so list stays where user was
  const handleLoadMore = useCallback(async () => {
    if (
      !fetchMore ||
      !nextCursor ||
      loadingLock.current ||
      !hasMore ||
      loadingMore
    )
      return;

    const scrollEl = notificationsContentRef.current;
    const savedScrollTop = scrollEl?.scrollTop ?? 0;

    loadingLock.current = true;
    setLoadingMore(true);
    try {
      await fetchMore({
        variables: {
          limit: 20,
          type: getTypeFromTab(activeTab)?.toUpperCase() || undefined,
          query: debouncedQuery,
          cursor: nextCursor,
        },
        updateQuery: (previousResult, { fetchMoreResult }) => {
          if (!fetchMoreResult?.getNotifications) {
            return previousResult;
          }

          const previousItems = previousResult.getNotifications.items || [];
          const newItems = fetchMoreResult.getNotifications.items || [];

          // Filter out duplicates
          const uniqueNewItems = newItems.filter(
            (newItem) =>
              !previousItems.some((prevItem) => prevItem.id === newItem.id),
          );

          return {
            getNotifications: {
              ...fetchMoreResult.getNotifications,
              items: [...previousItems, ...uniqueNewItems],
            },
          };
        },
      });

      // Restore scroll position after React has rendered the new items (no jump to top)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (notificationsContentRef.current) {
            notificationsContentRef.current.scrollTop = savedScrollTop;
          }
        });
      });
    } catch (error) {
      console.error("❌ Error loading more notifications:", error);
    } finally {
      loadingLock.current = false;
      setLoadingMore(false);
    }
  }, [fetchMore, nextCursor, hasMore, activeTab, debouncedQuery, loadingMore]);

  // Infinite scroll observer — use list scroll container as root so we trigger when user reaches bottom of list (no scroll to top)
  useEffect(() => {
    const currentLoader = loaderRef.current;
    const scrollRoot = notificationsContentRef.current;
    if (!currentLoader || !scrollRoot || !hasMore || loadingMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !loadingLock.current &&
          !loadingMore &&
          hasMore &&
          nextCursor
        ) {
          handleLoadMore();
        }
      },
      { root: scrollRoot, rootMargin: "200px", threshold: 0 },
    );

    observer.observe(currentLoader);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, nextCursor, loadingMore, handleLoadMore]);

  // Click outside to exit selection mode
  const notificationsContentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectionMode) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        notificationsContentRef.current &&
        !notificationsContentRef.current.contains(target)
      ) {
        setSelectionMode(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [selectionMode]);

  // Tab change: only update URL; activeTab is derived from pathname so the query runs once
  const handleTabChange = (tab: "All" | "Mentions" | "Silent") => {
    const base = "/notifications";
    const path = tab === "All" ? base : `${base}/${tab.toLowerCase()}`;
    router.push(path);
  };

  // 🔹 Empty message based on tab
  const getEmptyMessage = () => {
    switch (activeTab) {
      case "Mentions":
        return "You don’t have any mention notifications yet.";
      case "Silent":
        return "No silent notifications right now.";
      default:
        return "You don’t have any notifications yet.";
    }
  };
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const getEmptyIcon = () => {
    switch (activeTab) {
      case "Mentions":
        return (
          <MentionNotificationsEmptyIcon
            width={isMobile ? 50 : 70}
            height={isMobile ? 50 : 70}
          />
        );
      case "Silent":
        return (
          <SilentNotificationsEmptyIcon
            width={isMobile ? 50 : 58}
            height={isMobile ? 50 : 58}
          />
        );
      default:
        return (
          <AllNotificationsEmptyIcon
            width={isMobile ? 50 : 70}
            height={isMobile ? 50 : 70}
          />
        );
    }
  };

  return (
    <div className="mx-auto px-1 md:px-4 w-full flex-1 min-h-0 flex flex-col pt-1 md:pt-4">
      <SearchBar
        setSearchText={setNotificationQuery}
        searchText={notificationQuery}
        placeholder="Search notifications"
      />
      <h1 className="text-sm md:text-sm text-[#1C1C1C] font-bold mt-4 md:mt-10 hidden">
        Notifications
      </h1>

      <div className="mt-2 md:mt-5 w-full">
        <NotificationTabs
          activeTab={activeTab}
          setActiveTab={handleTabChange}
        />
      </div>

      {/* Fills remaining main column height; scrolls inside main (no bottom gap on large screens) */}
      <div
        ref={notificationsContentRef}
        className="flex-1 min-h-0 overflow-y-auto mt-2 space-y-4 pr-1 scrollbar-hidden w-full"
      >
        {awaitingNotifications ? (
          <NotificationListSkeleton />
        ) : error ? (
          <p className="text-red-500 text-center py-6">
            Error loading notifications.
          </p>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-12 w-full">
            {getEmptyIcon()}
            <p className="text-[#8E8E8E] text-xl mt-4">{getEmptyMessage()}</p>
          </div>
        ) : (
          <>
            {/* Mark as all + Delete bar (only when selection mode after long-press) */}
            {selectionMode && (
              <div className="flex items-center justify-between py-3 px-2 md:px-4 border-b border-gray-200 w-full">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-gray-300 text-[#3F51B5] focus:ring-[#3F51B5]"
                  />
                  <span className="text-sm text-[#1C1C1C]">Mark as all</span>
                </label>
                <span className="text-sm text-[#1C1C1C]">
                  {selectedIds.size}–{notifications.length} of{" "}
                  {data?.getNotifications?.totalCount ?? 0}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      someSelected && setShowBulkDeleteConfirm(true)
                    }
                    disabled={!someSelected}
                    className="text-sm text-[#3F51B5] font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:underline"
                  >
                    Delete All
                  </button>
                </div>
              </div>
            )}
            <NotificationList
              notifications={notifications}
              notificationQuery={notificationQuery}
              selectionMode={selectionMode}
              onEnterSelectionMode={() => setSelectionMode(true)}
              selectedIds={selectedIds}
              onToggleOne={selectionMode ? handleToggleOne : undefined}
              onRemoveSingle={handleConfirmDeleteSingle}
            />
            {/* Bottom: loader when loading more, or "No more" when done */}
            {hasMore ? (
              <div
                ref={loaderRef}
                className="min-h-12 w-full flex flex-col items-center justify-center py-6 gap-2"
              >
                {(loading || loadingMore) && (
                  <div
                    role="status"
                    className="flex flex-col items-center justify-center gap-2"
                  >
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
                    <p className="text-gray-500 text-sm hidden">Loading...</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full flex items-center justify-center">
              </div>
            )}
          </>
        )}
      </div>

      {/* Bulk delete confirmation */}
      <Modal
        isOpen={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
      >
        <div className="space-y-1 p-4 md:p-6">
          <h3 className="text-lg font-semibold text-[#1C1C1C]">
            Delete notifications?
          </h3>
          <p className="text-gray-600 text-sm">
            Are you sure you want to delete {selectedIds.size} notification
            {selectedIds.size === 1 ? "" : "s"}? This cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-0 md:pt-2">
            <button
              type="button"
              onClick={() => setShowBulkDeleteConfirm(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
            >
              No
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
            >
              Yes
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
