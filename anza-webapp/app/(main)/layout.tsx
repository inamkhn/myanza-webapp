import { ReactNode } from "react";
import ClientLayout from "./ClientLayout";
import {
  GetFollowSuggestion,
  GetFollowSuggestionsVar,
  NotificationCountQuery,
  ProfileData,
  TrendingPost,
  TrendingPostVars,
} from "@/utils/types";
import { UserHydrator } from "@/components/common/UserHydrator";
import {
  ChatItem,
  GetChatsResponse,
  GetChatsVariables,
  TotalChatsUnreadCountResponse,
} from "@/utils/chatType";
import {
  FOLLOW_SUGGESTIONS_QUERY,
  GET_CHATS_QUERY,
  GET_NOTIFICATION_COUNT,
  PROFILE_QUERY,
  TOTAL_UNREAD_COUNT_CHAT,
  TRANDENG_TOPICS_QUERY,
  TRENDING_POSTS,
} from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import {
  TrendingTopic,
  TrendingTopicsQueryData,
  TrendingTopicsQueryVariables,
} from "@/utils/trendingTopicTypes";
import { redirect } from "next/navigation";

export default async function HomeLayout({
  children,
}: {
  children: ReactNode;
}) {
  // const _cookieHeader = cookieStore
  //   .getAll()
  //   .map((c) => `${c.name}=${c.value}`)
  //   .join("; ");

  const serverClients = serverClient();

  let user: ProfileData | null = null;
  let chatsData: {
    data: ChatItem[];
    pending: number;
    accepted: number;
    blocked: number;
  } = {
    data: [],
    pending: 0,
    accepted: 0,
    blocked: 0,
  };
  let unreadChat: {
    count: number;
    userId: string;
  } = {
    count: 0,
    userId: "",
  };

  let notificationCount: number = 0;

  // ✅ New: Follow Suggestions
  let followSuggestions: GetFollowSuggestion["followSuggestions"] = [];
  // Trending Topics
  let trendingTopics: TrendingTopic[] = [];
  // Trending Posts
  let trendingPosts: TrendingPost | null = null;

  try {
    const { data } = await (
      await serverClients
    ).query<ProfileData>({
      query: PROFILE_QUERY,
      fetchPolicy: "no-cache",
    });
    user = data ?? null; // 👈 Make sure only "me" gets stored
  } catch (error) {
    console.log("Guest user (no auth):", error);
    // clearAuthCookies();
    // Use typesafe handling for possible error types
    interface GraphQLError {
      message?: string;
    }

    interface ApolloError {
      graphQLErrors?: GraphQLError[];
      message?: string;
    }

    let message: string | null = null;
    if (typeof error === "object" && error !== null) {
      const apolloError = error as ApolloError;
      if (
        "graphQLErrors" in apolloError &&
        Array.isArray(apolloError.graphQLErrors)
      ) {
        message = apolloError.graphQLErrors?.[0]?.message ?? null;
      }
      if (
        !message &&
        "message" in apolloError &&
        typeof apolloError.message === "string"
      ) {
        message = apolloError.message;
      }
    }

    // // Handle "Unauthorized" - clear cookies and set flag for middleware
    // if (message === "Unauthorized") {
    //    // remove token cookie

    // }

    if (message === "Please verify your email first.") {
      redirect("/verify-email");
    }
  }

  if (user) {
    // ✅ Fetch chats only if authenticated
    const { data: chatsDatas } = await (
      await serverClients
    ).query<GetChatsResponse, GetChatsVariables>({
      query: GET_CHATS_QUERY,
      variables: { limit: 5, filter: "ACCEPTED" },
      fetchPolicy: "no-cache",
    });
    chatsData = {
      data: chatsDatas?.getChats.data ?? [],
      pending: chatsDatas?.getChats.pending ?? 0,
      accepted: chatsDatas?.getChats.accepted ?? 0,
      blocked: chatsDatas?.getChats.blocked ?? 0,
    };
  }

  if (user) {
    const { data: unreadChats } = await (
      await serverClients
    ).query<TotalChatsUnreadCountResponse>({
      query: TOTAL_UNREAD_COUNT_CHAT,
      fetchPolicy: "no-cache",
    });
    unreadChat = {
      count: unreadChats?.totalChatsUnreadCount?.count ?? 0,
      userId: unreadChats?.totalChatsUnreadCount?.userId ?? "",
    };
  }

  if (user) {
    const { data: notificationCountData } = await (
      await serverClients
    ).query<NotificationCountQuery>({
      query: GET_NOTIFICATION_COUNT,
      fetchPolicy: "no-cache",
    });
    notificationCount = notificationCountData?.notificationsCount?.count ?? 0;
  }

  // ✅ Fetch Follow Suggestions
  const { data: followData } = await (
    await serverClients
  ).query<GetFollowSuggestion, GetFollowSuggestionsVar>({
    query: FOLLOW_SUGGESTIONS_QUERY,
    variables: { limit: 4 },
    fetchPolicy: "no-cache",
  });
  followSuggestions = followData?.followSuggestions ?? [];

  // Trending Post Query
  try {
    const { data: trendingPostsData } = await (
      await serverClients
    ).query<TrendingPost, TrendingPostVars>({
      query: TRENDING_POSTS,
      variables: { limit: 3 },
      fetchPolicy: "network-only",
    });

    trendingPosts = trendingPostsData ?? null;
  } catch (error) {
    console.log("Error fetching trending posts:", error);
    trendingPosts = null;
  }

  // Fetch Trending Topics
  try {
    const { data: trendingData } = await (
      await serverClients
    ).query<TrendingTopicsQueryData, TrendingTopicsQueryVariables>({
      query: TRANDENG_TOPICS_QUERY,
      variables: { limit: 5 }, // set limit as needed
      fetchPolicy: "no-cache",
    });

    trendingTopics = trendingData?.trendingTopics ?? [];
  } catch (error) {
    console.log("Error fetching trending topics:", error);
  }

  return (
    <>
      {user && <UserHydrator user={user} />}
      <ClientLayout
        data={chatsData}
        unreadMsgCount={unreadChat}
        followSuggestions={followSuggestions}
        trendingTopics={trendingTopics}
        notificationCount={notificationCount}
        trendingPosts={trendingPosts}
      >
        {children}
      </ClientLayout>
    </>
  );
}
