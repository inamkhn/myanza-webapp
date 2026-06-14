import MessageComponent from "@/components/MessageComponent/ChatComponent";
import { GET_CHAT_MESSAGE, GET_CHATS_QUERY } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { GetChatsResponse, GetChatsVariables, GetMessagesResponse, GetMessagesVariables } from "@/utils/chatType";
import { AccountStatus } from "@/utils/enum";

export default async function MessageByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const client = await serverClient();

  const newData: GetMessagesResponse = {
    getMessages: {
      data: [],
      hasMore: false,
      nextCursor: null,
      member: {
        user: {
          id: "",
          name: "",
          profileImage: null,
          username: "",
          verifiedBadge: false,
          accountStatus: "",
          canReceiveMessages: false,
        },
      },
    },
  };

  // Fetch isBlockedByMe for this specific chat from the chats list
  let isBlockedByMe = false;
  try {
    const { data: chatsData } = await client.query<GetChatsResponse, GetChatsVariables>({
      query: GET_CHATS_QUERY,
      variables: { limit: 50, filter: "BLOCKED" },
      fetchPolicy: "no-cache",
    });
    const thisChat = chatsData?.getChats?.data?.find((c) => c.id === id);
    isBlockedByMe = thisChat?.isBlockedByMe ?? false;
  } catch {
    // non-critical, default to false
  }

  try {
    const { data } = await client.query<
      GetMessagesResponse,
      GetMessagesVariables
    >({
      query: GET_CHAT_MESSAGE,
      variables: { chatId: id, limit: 20, filter: "ACCEPTED" },
      fetchPolicy: "no-cache",
    });

    const safeData: GetMessagesResponse = data ?? {
      getMessages: {
        data: [],
        hasMore: false,
        nextCursor: null,
        member: {
          user: {
            id: "",
            name: "",
            profileImage: null,
            username: "",
            verifiedBadge: false,
            accountStatus: AccountStatus.ACTIVE,
            canReceiveMessages: false,
          },
        },
      },
    };
    return <MessageComponent chatMessages={safeData} chatId={id} isBlockedByMe={isBlockedByMe} />;
  } catch (error: any) {
    console.error("GraphQL Error:", error);
    return <MessageComponent chatMessages={newData} chatId={id} isBlockedByMe={isBlockedByMe} />;
  }
}
