"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import MessagesListScreen from "./MessagesListScreen";
import { ChatsListSectionSkeleton } from "./MessagesSkeleton";
import EmptyMessages from "./EmptyMessages";
import StartChattingPlaceholder from "./StartChattingPlaceholder";
import StartMessagingView from "./StartMessagingView";

const MOBILE_BREAKPOINT = 1024;

/**
 * On mobile: show full-screen messages list (user taps a chat to open conversation).
 * On desktop/tablet: 
 *   - If ?new=true query param, show StartMessagingView (user search list)
 *   - Otherwise show "Start chatting now" placeholder or empty state
 */
export default function MessagesPageClient({
  firstChatId,
}: {
  firstChatId: string | null;
}) {
  const searchParams = useSearchParams();
  const isNewMessage = searchParams.get("new") === "true";
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Keep data-messages-scroll in the tree so ClientLayout attaches to the inner scroller (not main) after hydration.
  if (isMobile === null) {
    return (
      <section className="box-border flex h-full min-h-0 flex-col px-[2%] text-black">
        <div
          data-messages-scroll
          className="min-h-0 flex-1 overflow-y-auto scrollbar-hidden pb-8 md:pb-10"
        >
          <ChatsListSectionSkeleton />
        </div>
      </section>
    );
  }

  // ✅ "New Message" mode: show user search list (CHECK THIS FIRST for both mobile & desktop!)
  if (isNewMessage) {
    return (
      <section className="flex h-[calc(100vh-120px)] min-h-0 flex-col md:h-[calc(100vh-140px)]">
        <StartMessagingView />
      </section>
    );
  }

  // Mobile: show full-screen chat list
  if (isMobile) {
    return <MessagesListScreen />;
  }

  // Desktop, no chats: show empty state
  if (!firstChatId) {
    return (
      <section className="py-10 px-[2%] text-black h-screen flex flex-col">
        <EmptyMessages />
      </section>
    );
  }

  // Desktop, has chats: show "Start chatting now" placeholder
  // User can click on a chat in the right sidebar to open it
  return (
    <section className="h-[calc(100vh-120px)] md:h-[calc(100vh-140px)] flex flex-col">
      <StartChattingPlaceholder />
    </section>
  );
}
