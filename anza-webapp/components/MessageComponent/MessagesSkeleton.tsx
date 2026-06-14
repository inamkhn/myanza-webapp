"use client";

type ChatsListSectionSkeletonProps = {
  /** Number of placeholder rows */
  rows?: number;
};

/**
 * Skeleton for the chat list rows only (avatar, name, preview, time, menu).
 * Search bar and Chats/Requests tabs stay real — use inside MessagesListScreen scroll area.
 */
export function ChatsListSectionSkeleton({ rows = 7 }: ChatsListSectionSkeletonProps) {
  return (
    <div className="mx-auto flex w-full max-w-[650px] animate-pulse flex-col">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <div className="flex items-center gap-3 px-3 py-3">
            <div className="h-11 w-11 shrink-0 rounded-full bg-gray-200" />
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="h-4 max-w-[45%] rounded bg-gray-200" />
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="h-3 w-16 rounded bg-gray-200" />
                  <div className="h-4 w-4 rounded bg-gray-200" />
                </div>
              </div>
              <div className="h-3 max-w-[85%] rounded bg-gray-100" />
            </div>
          </div>
          <div className="mx-3 border-b border-gray-200" />
        </div>
      ))}
    </div>
  );
}

export default ChatsListSectionSkeleton;
