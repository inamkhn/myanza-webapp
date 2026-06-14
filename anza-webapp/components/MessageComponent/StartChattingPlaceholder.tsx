"use client";

import { StartChattingIcon } from "@/components/icons";

/**
 * Placeholder shown when no chat is selected on the messages page.
 * Displays "Start chatting now" with a group of people icon.
 */
export default function StartChattingPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-4">
      <StartChattingIcon />
      <h2 className="text-xl font-semibold text-[#555555] mt-2">
        Start chatting now
      </h2>
      <p className="text-#717171E] text-sm mt-2 max-w-[280px]">
        Pick someone from the chat list and get started
      </p>
    </div>
  );
}
