import { serverClient } from "@/lib/graphql/serverClient";
import { GET_CHATS_QUERY } from "@/lib/graphql/apis";
import { GetChatsResponse, GetChatsVariables } from "@/utils/chatType";
import MessagesPageClient from "@/components/MessageComponent/MessagesPageClient";

/**
 * /messages: On mobile shows full-screen chat list (then tap chat → /messages/[id]).
 * On desktop/tablet redirects to first chat if any, else shows empty state.
 */
export default async function MessagesPage() {
  const client = await serverClient();
  const { data } = await client.query<GetChatsResponse, GetChatsVariables>({
    query: GET_CHATS_QUERY,
    variables: { limit: 5, filter: "ACCEPTED" },
    fetchPolicy: "no-cache",
  });
  const chats = data?.getChats?.data ?? [];
  const firstChatId = chats?.[0]?.id ?? null;

  return <MessagesPageClient firstChatId={firstChatId} />;
}
