import { GetMessagesResponse } from "@/utils/chatType";
import Heading from "../ProfilePlan/Heading";
import ChatSection from "./ChatSection";

export default function MessageComponent({
  chatMessages,
  chatId,
  isBlockedByMe = false,
}: {
  chatMessages?: GetMessagesResponse;
  chatId: string;
  isBlockedByMe?: boolean;
}) {
  return (
    <section
      className="flex h-full min-h-0 w-full max-w-full flex-col px-0 py-0 text-black max-md:pb-[calc(2.65rem+env(safe-area-inset-bottom,0px))] md:h-[calc(100vh-140px)] md:px-[2%] md:pb-0 lg:py-5"
    >
      {/* Heading */}
      <div className="items-center justify-between hidden md:block">
        <Heading
          text="Messages"
          className="text-lg md:text-xl font-semibold flex items-center gap-2"
          button={false}
        />
      </div>
      <div className="flex min-h-0 w-full max-w-full flex-1 flex-col">
        <ChatSection data={chatMessages} chatId={chatId} initialIsBlockedByMe={isBlockedByMe} />
      </div>
    </section>
  );
}
