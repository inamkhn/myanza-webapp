import SavedPage from "@/components/SavedItems/SavedPage";
import { GET_SAVED_POSTS_QUERY } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { GetSavedPostsResponse } from "@/utils/savedPageTypes";

export default async function SavedItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ collectionId?: string }>;
}) {
  const client = await serverClient();
  const params = await searchParams;
  const collectionId = params?.collectionId;

  // Default: fetch all saved posts
  const { data } = await client.query<GetSavedPostsResponse>({
    query: GET_SAVED_POSTS_QUERY,
    variables: {
      cursor: null,
      limit: 20,
    },
    fetchPolicy: "no-cache",
  });

  return (
    <SavedPage
      savedPosts={data?.savedPosts?.savedPosts ?? []}
      collectionId={collectionId}
    />
  );
}
