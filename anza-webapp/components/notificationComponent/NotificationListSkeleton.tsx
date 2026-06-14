"use client";

function NotificationRowSkeleton({ index }: { index: number }) {
  const titleWidth = index % 3 === 0 ? "w-[72%]" : index % 3 === 1 ? "w-[58%]" : "w-[64%]";
  const subWidth = index % 2 === 0 ? "w-[40%]" : "w-[48%]";

  return (
    <div className="flex items-start gap-3 py-4 md:px-4 px-2 border-b border-gray-200 w-full animate-pulse">
      <div className="h-10 w-10 flex-shrink-0 rounded-full bg-gray-200" />
      <div className="min-w-0 flex-1 flex flex-col gap-2">
        <div className="flex w-full items-start justify-between gap-2">
          <div className={`h-4 rounded-md bg-gray-200 ${titleWidth} max-w-full`} />
          <div className="h-4 w-4 flex-shrink-0 rounded bg-gray-200" />
        </div>
        <div className={`h-3 rounded-md bg-gray-200 ${subWidth}`} />
        <div className="h-3 w-full max-w-[85%] rounded-md bg-gray-200" />
        <div className="flex justify-end">
          <div className="h-3 w-16 rounded-md bg-gray-200" />
        </div>
      </div>
    </div>
  );
}

interface Props {
  count?: number;
}

export default function NotificationListSkeleton({ count = 7 }: Props) {
  return (
    <div className="w-full" aria-busy="true" aria-label="Loading notifications">
      {Array.from({ length: count }, (_, i) => (
        <NotificationRowSkeleton key={i} index={i} />
      ))}
    </div>
  );
}
