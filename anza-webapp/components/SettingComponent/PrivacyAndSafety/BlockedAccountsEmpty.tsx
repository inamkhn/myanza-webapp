"use client";

import { BlockedAccountsEmptyIcon } from "@/components/icons";

export default function BlockedAccountsEmpty() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 py-12 text-center">
      {/* Circle with diagonal line (blocked / no icon) */}
      <div
        className="relative mb-4 flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200"
        aria-hidden
      >
        <div className="absolute ">
          <BlockedAccountsEmptyIcon />
        </div>
      </div>
      <h2 className="text-lg font-semibold text-gray-900">
        No Blocked Accounts
      </h2>
      <p className="mt-2 max-w-sm text-sm text-gray-500">
        You haven&apos;t blocked anyone yet
      </p>
      <p className="mt-1 max-w-sm text-sm text-gray-500">
        When you block someone, they&apos;ll appear here
      </p>
    </div>
  );
}
