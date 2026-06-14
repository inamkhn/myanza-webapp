import TopicsComponent from "@/components/ProfileComponent/tabsComponent/Topics/TopicsComponent";
import { MyTopicsResponse, MyTopicsVars } from "@/utils/types";
import { MY_TOPICS } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";

export default async function TopicsPage() {
  const client = await serverClient();
  const { data } = await client.query<MyTopicsResponse, MyTopicsVars>({
    query: MY_TOPICS,
    variables: {
      limit: 10,
    },
    fetchPolicy: "no-cache",
  });

  const topics = data?.followedTopics?.topics || [];

  return (
    <TopicsComponent
      topics={topics}
      hasMore={data?.followedTopics?.hasMore || false}
      nextCursor={data?.followedTopics?.nextCursor || null}
    />
  );
}
