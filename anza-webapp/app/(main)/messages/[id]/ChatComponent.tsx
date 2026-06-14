import MessageComponent from "@/components/MessageComponent/ChatComponent";
import { GetMessagesResponse } from "@/utils/chatType";

export default function ChatComponent({
  initialData,
  chatId
}: {
  initialData: GetMessagesResponse;
  chatId: string
}) {
  return <MessageComponent chatMessages={initialData} chatId={chatId}/>;
}
