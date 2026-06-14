import RecycleBinComponent from "@/components/SettingComponent/YourActivity/RecycleBinComp";
import { THRASHED_POST_QUERY } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { TrashedPostsResponse } from "@/utils/settingTypes";

export default async function RecycleBinPage() {
  const client = await serverClient();
  // ✅ Fetch chats
  const { data } = await client.query<TrashedPostsResponse>({
    query: THRASHED_POST_QUERY,
    variables: { limit: 5 },
    fetchPolicy: "no-cache",
  });

  // ✅ Fallback in case data or trashedPosts is undefined
  const trashedPosts = data?.trashedPosts ?? {
    hasMore: false,
    nextCursor: null,
    posts: [],
  };

  return <RecycleBinComponent trashedPosts={trashedPosts} />;
}
