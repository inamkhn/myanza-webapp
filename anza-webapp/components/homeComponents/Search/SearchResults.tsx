"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import SearchPeopleList from "./SearchPeopleList";
import SearchTabs from "./SearchTabs";
import PostCard from "../PostCard/PostCard";
import Topics from "./Topics";
import {
  SearchSuggestedProfiles,
  SearchUser,
  Topic,
  Post as SearchPost,
  SearchTopicsData,
  SearchTopicsVars,
  SearchUsersData,
  SearchUsersVars,
} from "@/utils/searchSuggestionTypes";
import { EmptyPostsIcon, EmptySearchIcon } from "@/components/icons";
import {
  SEARCH_POSTS_QUERY,
  SEARCH_TOPICS_QUERY,
  SEARCH_USERS_QUERY,
} from "@/lib/graphql/apis";
import { useQuery } from "@apollo/client/react";
import { SearchPostsData, SearchPostsVars } from "@/utils/types";

export default function SearchResults({
  newPosts,
  topics,
  users,
  searchValue,
}: {
  newPosts: SearchPost[];
  searchPeople: SearchSuggestedProfiles[];
  topics: Topic[];
  users: SearchUser[];
  searchValue: string;
}) {
  const [activeTab, setActiveTab] = useState("All");
  const isValidSearchValue =
    searchValue && typeof searchValue === "string" && searchValue.trim() !== "";

  const {
    data,
    loading,
    fetchMore: fetchMorePosts,
  } = useQuery<SearchPostsData, SearchPostsVars>(SEARCH_POSTS_QUERY, {
    variables: {
      query: isValidSearchValue ? searchValue : "",
      cursor: null,
      limit: 10,
    },
    skip: !isValidSearchValue || (activeTab !== "Post" && activeTab !== "All"),
    notifyOnNetworkStatusChange: true,
  });

  const {
    data: topicsData,
    loading: topicsLoading,
    fetchMore: fetchMoreTopics,
  } = useQuery<SearchTopicsData, SearchTopicsVars>(SEARCH_TOPICS_QUERY, {
    variables: {
      query: isValidSearchValue ? searchValue : "",
      cursor: null,
      limit: 10,
    },
    skip: !isValidSearchValue || activeTab !== "Topics",
    notifyOnNetworkStatusChange: true,
  });

  const {
    data: usersData,
    loading: usersLoading,
    fetchMore: fetchMoreUsers,
  } = useQuery<SearchUsersData, SearchUsersVars>(SEARCH_USERS_QUERY, {
    variables: {
      query: isValidSearchValue ? searchValue : "",
      cursor: null,
      limit: 10,
    },
    skip: !isValidSearchValue || activeTab !== "People",
    notifyOnNetworkStatusChange: true,
  });

  const queriedPosts = data?.searchPosts?.posts || [];
  // For "All" tab: merge initial newPosts with queried posts, removing duplicates
  // For "Post" tab: use only queried posts
  const posts =
    activeTab === "All"
      ? [
          ...newPosts,
          ...queriedPosts.filter(
            (qPost) => !newPosts.some((nPost) => nPost.id === qPost.id),
          ),
        ]
      : queriedPosts;
  const visiblePosts = posts.filter(
    (post) => (post as any)?.processed !== false,
  );

  const searchTopics = topicsData?.searchTopic?.topics || [];
  const searchUsers = usersData?.searchUsers?.users || [];

  // Refs for posts pagination
  const postsLoaderRef = useRef<HTMLDivElement | null>(null);
  const allTabPostsLoaderRef = useRef<HTMLDivElement | null>(null);
  const postsLoadingLock = useRef(false);
  const postsHasMoreRef = useRef<boolean>(data?.searchPosts?.hasMore ?? false);

  // Refs for topics pagination
  const topicsLoaderRef = useRef<HTMLDivElement | null>(null);
  const topicsLoadingLock = useRef(false);
  const topicsHasMoreRef = useRef<boolean>(
    topicsData?.searchTopic?.hasMore ?? false,
  );

  // Keep refs in sync with data
  useEffect(() => {
    postsHasMoreRef.current = data?.searchPosts?.hasMore ?? false;
  }, [data?.searchPosts?.hasMore]);

  useEffect(() => {
    topicsHasMoreRef.current = topicsData?.searchTopic?.hasMore ?? false;
  }, [topicsData?.searchTopic?.hasMore]);

  /**
   * ✅ Load more users when scrolling to bottom
   * Uses Apollo's fetchMore to append new users to existing list
   */
  const handleLoadMoreUsers = useCallback(async () => {
    if (!fetchMoreUsers || !searchValue) return;

    const currentCursor = usersData?.searchUsers?.nextCursor;
    const hasMore = usersData?.searchUsers?.hasMore;

    // ✅ Stop if no more data or no cursor
    if (!hasMore || !currentCursor) return;

    try {
      await fetchMoreUsers({
        variables: {
          query: searchValue,
          cursor: currentCursor,
          limit: 10,
        },
        // ✅ Merge new users with existing users
        updateQuery: (previousResult, { fetchMoreResult }) => {
          if (!fetchMoreResult?.searchUsers) {
            return previousResult;
          }

          const previousUsers = previousResult.searchUsers.users || [];
          const newUsers = fetchMoreResult.searchUsers.users || [];

          // ✅ Filter out duplicates (in case backend returns same users)
          const uniqueNewUsers = newUsers.filter(
            (newUser) =>
              !previousUsers.some(
                (prevUser) =>
                  prevUser.id === newUser.id ||
                  prevUser.username === newUser.username,
              ),
          );

          return {
            searchUsers: {
              ...fetchMoreResult.searchUsers,
              users: [...previousUsers, ...uniqueNewUsers],
            },
          };
        },
      });
    } catch (error) {
      console.error("❌ Error loading more users:", error);
    }
  }, [fetchMoreUsers, searchValue, usersData]);

  /**
   * ✅ Load more posts when scrolling to bottom
   * Uses Apollo's fetchMore to append new posts to existing list
   */
  const handleLoadMorePosts = useCallback(async () => {
    if (!fetchMorePosts || !searchValue) return;

    const currentCursor = data?.searchPosts?.nextCursor;
    const hasMore = data?.searchPosts?.hasMore;

    // ✅ Stop if no more data or no cursor
    if (!hasMore || !currentCursor) return;

    try {
      await fetchMorePosts({
        variables: {
          query: searchValue,
          cursor: currentCursor,
          limit: 10,
        },
        // ✅ Merge new posts with existing posts
        updateQuery: (previousResult, { fetchMoreResult }) => {
          if (!fetchMoreResult?.searchPosts) {
            return previousResult;
          }

          const previousPosts = previousResult.searchPosts.posts || [];
          const newPosts = fetchMoreResult.searchPosts.posts || [];

          // ✅ Filter out duplicates (in case backend returns same posts)
          const uniqueNewPosts = newPosts.filter(
            (newPost) =>
              !previousPosts.some((prevPost) => prevPost.id === newPost.id),
          );

          return {
            searchPosts: {
              ...fetchMoreResult.searchPosts,
              posts: [...previousPosts, ...uniqueNewPosts],
            },
          };
        },
      });
    } catch (error) {
      console.error("❌ Error loading more posts:", error);
    }
  }, [fetchMorePosts, searchValue, data]);

  /**
   * ✅ Load more topics when scrolling to bottom
   * Uses Apollo's fetchMore to append new topics to existing list
   */
  const handleLoadMoreTopics = useCallback(async () => {
    if (!fetchMoreTopics || !searchValue) return;

    const currentCursor = topicsData?.searchTopic?.nextCursor;
    const hasMore = topicsData?.searchTopic?.hasMore;

    // ✅ Stop if no more data or no cursor
    if (!hasMore || !currentCursor) return;

    try {
      await fetchMoreTopics({
        variables: {
          query: searchValue,
          cursor: currentCursor,
          limit: 10,
        },
        // ✅ Merge new topics with existing topics
        updateQuery: (previousResult, { fetchMoreResult }) => {
          if (!fetchMoreResult?.searchTopic) {
            return previousResult;
          }

          const previousTopics = previousResult.searchTopic.topics || [];
          const newTopics = fetchMoreResult.searchTopic.topics || [];

          // ✅ Filter out duplicates (in case backend returns same topics)
          const uniqueNewTopics = newTopics.filter(
            (newTopic) =>
              !previousTopics.some(
                (prevTopic) =>
                  prevTopic.id === newTopic.id ||
                  prevTopic.topic === newTopic.topic,
              ),
          );

          return {
            searchTopic: {
              ...fetchMoreResult.searchTopic,
              topics: [...previousTopics, ...uniqueNewTopics],
            },
          };
        },
      });
    } catch (error) {
      console.error("❌ Error loading more topics:", error);
    }
  }, [fetchMoreTopics, searchValue, topicsData]);

  /**
   * ✅ Infinite scroll observer for posts in "Post" tab
   * Triggers when user scrolls near the bottom of the posts list
   */
  useEffect(() => {
    if (activeTab !== "Post" || loading) {
      return;
    }

    if (!postsLoaderRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !postsLoadingLock.current &&
          postsHasMoreRef.current
        ) {
          postsLoadingLock.current = true;
          handleLoadMorePosts();
          // Reset lock after a short delay to allow next load
          setTimeout(() => {
            postsLoadingLock.current = false;
          }, 1000);
        }
      },
      { rootMargin: "200px" },
    );

    const currentLoader = postsLoaderRef.current;
    observer.observe(currentLoader);

    return () => {
      observer.disconnect();
    };
  }, [activeTab, loading, handleLoadMorePosts, data?.searchPosts?.hasMore]);

  /**
   * ✅ Infinite scroll observer for posts in "All" tab
   * Triggers when user scrolls near the bottom of the posts list
   */
  useEffect(() => {
    if (activeTab !== "All" || !postsHasMoreRef.current || loading) {
      return;
    }

    if (!allTabPostsLoaderRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !postsLoadingLock.current &&
          postsHasMoreRef.current
        ) {
          postsLoadingLock.current = true;
          handleLoadMorePosts();
          // Reset lock after a short delay to allow next load
          setTimeout(() => {
            postsLoadingLock.current = false;
          }, 1000);
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(allTabPostsLoaderRef.current);

    return () => {
      observer.disconnect();
    };
  }, [activeTab, loading, handleLoadMorePosts]);

  /**
   * ✅ Infinite scroll observer for topics in "Topics" tab
   * Triggers when user scrolls near the bottom of the topics list
   */
  useEffect(() => {
    if (activeTab !== "Topics" || !topicsHasMoreRef.current || topicsLoading) {
      return;
    }

    if (!topicsLoaderRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !topicsLoadingLock.current &&
          topicsHasMoreRef.current
        ) {
          topicsLoadingLock.current = true;
          handleLoadMoreTopics();
          // Reset lock after a short delay to allow next load
          setTimeout(() => {
            topicsLoadingLock.current = false;
          }, 1000);
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(topicsLoaderRef.current);

    return () => {
      observer.disconnect();
    };
  }, [activeTab, topicsLoading, handleLoadMoreTopics]);

  return (
    <div className="flex flex-col h-full space-y-6">
      {/* Tabs */}
      <SearchTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {posts.length > 0 ||
      newPosts.length > 0 ||
      users.length > 0 ||
      topics.length > 0 ? (
        <div className="flex-1 overflow-hidden">
          {activeTab === "All" && (
            <div className="h-full flex flex-col space-y-4">
              {/* People / Topics (auto height based on data) */}
              {(users.length > 0 || topics.length > 0) && (
                <div className="shrink-0 border-b border-[#c6c6c6]">
                  {users.length > 0 && (
                    <>
                      <SearchPeopleList activeTab={activeTab} users={users} />
                      <div
                        onClick={() => setActiveTab("People")}
                        className="text-sm text-btnColor flex justify-center items-center my-1.5 hover:underline cursor-pointer"
                      >
                        View All
                      </div>
                    </>
                  )}

                  {topics.length > 0 && (
                    <Topics topics={topics} activeTab={activeTab} />
                  )}
                </div>
              )}

              {/* Posts (takes remaining full height) */}
              <div className="flex-1 overflow-y-auto space-y-4 scrollbar-hidden">
                {visiblePosts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
                    <EmptyPostsIcon />
                    <p className="text-[#8E8E8E] text-sm text-center">
                      There are no posts matching your search. Try different
                      keywords or explore trending posts
                    </p>
                  </div>
                ) : (
                  <>
                    {visiblePosts.map((post) => (
                      <PostCard key={post.id} post={post as any} />
                    ))}

                    {/* ✅ Loader element for infinite scroll pagination */}
                    {data?.searchPosts?.hasMore && (
                      <div
                        ref={allTabPostsLoaderRef}
                        className="h-10 w-full flex items-center justify-center py-4"
                      >
                        {loading && (
                          <div
                            role="status"
                            className="flex items-center justify-center"
                          >
                            <svg
                              aria-hidden="true"
                              className="w-8 h-8 text-neutral-tertiary animate-spin fill-brand"
                              viewBox="0 0 100 101"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                                fill="#8D52A1"
                              />
                              <path
                                d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                                fill="#48C4F2"
                              />
                            </svg>
                            <span className="sr-only">Loading...</span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === "People" && (
            <SearchPeopleList
              users={searchUsers}
              activeTab={activeTab}
              hasMore={usersData?.searchUsers?.hasMore}
              nextCursor={usersData?.searchUsers?.nextCursor}
              onLoadMore={handleLoadMoreUsers}
              loading={usersLoading}
            />
          )}

          {activeTab === "Post" && (
            <div className="h-full overflow-y-auto space-y-4 scrollbar-hidden">
              {visiblePosts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
                  <EmptyPostsIcon />
                  <p className="text-[#8E8E8E] text-sm text-center">
                    There are no posts matching your search. Try different
                    keywords or explore trending posts
                  </p>
                </div>
              ) : (
                <>
                  {visiblePosts.map((post) => (
                    <PostCard key={post.id} post={post as any} />
                  ))}

                  {/* ✅ Loader element for infinite scroll pagination */}
                  {data?.searchPosts?.hasMore && (
                    <div
                      ref={postsLoaderRef}
                      className="h-10 w-full flex items-center justify-center py-4"
                    >
                      {loading && (
                        <div
                          role="status"
                          className="flex items-center justify-center"
                        >
                          <svg
                            aria-hidden="true"
                            className="w-8 h-8 text-neutral-tertiary animate-spin fill-brand"
                            viewBox="0 0 100 101"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                              fill="#8D52A1"
                            />
                            <path
                              d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                              fill="#48C4F2"
                            />
                          </svg>
                          <span className="sr-only">Loading...</span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === "Topics" && (
            <Topics
              topics={searchTopics}
              activeTab={activeTab}
              hasMore={topicsData?.searchTopic?.hasMore}
              nextCursor={topicsData?.searchTopic?.nextCursor}
              onLoadMore={handleLoadMoreTopics}
              loading={topicsLoading}
              loaderRef={topicsLoaderRef}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
          <EmptySearchIcon />
          <p className="text-[#8E8E8E] text-sm text-center">
            We couldn’t find anything matching your search. Try using different
            keywords.
          </p>
        </div>
      )}
    </div>
  );
}
