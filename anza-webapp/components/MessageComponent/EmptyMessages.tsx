"use client";

import { EmptyMessagesIcon } from "@/components/icons";
import Heading from "../ProfilePlan/Heading";
import { useRouter } from "next/navigation";

export default function EmptyMessages({ filter }: { filter?: string }) {
  const router = useRouter();

  // ✅ Conditions for specific filters
  const isRequestView = filter === "PENDING";
  const isBlockedView = filter === "BLOCKED";
  const isAcceptedView = filter === "ACCEPTED" || !filter;

  return (
    <>
      {/* Header stays visible */}
      <div className="flex items-center justify-between w-full">
        {!filter && (
          <Heading
            text="Messages"
            className="text-lg md:text-xl font-semibold flex items-center gap-2"
            button={true}
          />
        )}
      </div>

      <div className="flex flex-col items-center justify-center h-full text-gray-500 py-8">
        <EmptyMessagesIcon />

        {/* 🟡 Pending Requests */}
        {isRequestView ? (
          <>
            <p className="text-[#1C1C1C] text-base font-semibold mt-4">
              No message requests
            </p>
            <p className="text-[#8E8E8E] text-sm text-center mt-1">
              Messages from unverified users will appear here
            </p>
          </>
        ) : isBlockedView ? (
          /* 🔴 Blocked Users */
          <>
            <p className="text-[#1C1C1C] text-base font-semibold mt-4">
              No blocked users
            </p>
            <p className="text-[#8E8E8E] text-sm text-center mt-1">
              You haven't blocked anyone yet
            </p>
          </>
        ) : (
          /* 💬 Default (All / Accepted Chats) */
          <>
            <p className="text-[#1C1C1C] text-base font-semibold mt-4">
              No conversations
            </p>
            <p className="text-[#8E8E8E] text-sm text-center mt-1">
              Start a new chat to begin
            </p>
          </>
        )}

        {/* Show "Start Messaging" button for Chats tab (ACCEPTED or no filter) */}
        {isAcceptedView && (
          <div
            className="border rounded-full px-6 py-1.5 mt-4 border-[#3F51B5] text-[#3F51B5] cursor-pointer font-medium text-sm hover:bg-[#F5F6FF] transition-colors"
            onClick={() => router.push("/messages?new=true")}
          >
            Start Messaging
          </div>
        )}
      </div>
    </>
  );
}
