import Button from "@/components/button";
import { EmptyTopicsIcon } from "@/components/icons";
import { FOLLOW_TOPIC_MUTATION } from "@/lib/graphql/apis";
import {
  ToggleTopicFollowResponse,
  ToggleTopicFollowVars,
  Topic,
} from "@/utils/searchSuggestionTypes";
import { useMutation } from "@apollo/client/react";
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";

export default function Topics({
  topics: initialTopics,
  activeTab,
  hasMore,
  nextCursor,
  onLoadMore,
  loading,
  loaderRef,
}: {
  topics: Topic[];
  activeTab: string;
  hasMore?: boolean;
  nextCursor?: string | null;
  onLoadMore?: () => void;
  loading?: boolean;
  loaderRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loadingTopic, setLoadingTopic] = useState<Record<string, boolean>>({});
  const authUser = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  // Follow Topic Mutation
  const [toggleTopicFollow] = useMutation<
    ToggleTopicFollowResponse,
    ToggleTopicFollowVars
  >(FOLLOW_TOPIC_MUTATION);

  // Update Topics State
  useEffect(() => {
    if (initialTopics.length) {
      setTopics(initialTopics);
    }
  }, [initialTopics]);
  // Handle Follow Topic
  const handleFollowTopic = async (topicName: string) => {
    try {
      setLoadingTopic((prev) => ({ ...prev, [topicName]: true }));

      const response = await toggleTopicFollow({
        variables: { topic: topicName },
      });

      const following = response.data?.toggleTopicFollow?.following ?? false;

      // ✅ UPDATE UI STATE
      setTopics((prevTopics) =>
        prevTopics.map((t) =>
          t.topic === topicName ? { ...t, isFollowing: following } : t
        )
      );
    } catch (error) {
      console.error("Follow topic error:", error);
    } finally {
      setLoadingTopic((prev) => ({ ...prev, [topicName]: false }));
    }
  };

  return (
    <>
      {topics.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
          <EmptyTopicsIcon />
          <p className="text-[#8E8E8E] text-sm text-center">
            We couldn’t find any topics for this search. Try searching for a
            broader topic
          </p>
        </div>
      ) : (
        <>
          {activeTab === "All" ? (
            <>
              <h1 className="font-bold text-xl  text-black py-3 ">Topics</h1>
              <div className="flex flex-wrap gap-2">
                {topics.map((topic) => (
                  <Button
                    key={topic.id}
                    disabled={loadingTopic[topic.topic]}
                    className={`rounded-full py-0.5 px-2 mb-3 text-sm cursor-pointer ${
                      topic.isFollowing && !loadingTopic[topic.topic]
                        ? "border-[#3F51B5] text-white bg-[#3F51B5]"
                        : "border border-[#c6c6c6] text-[#8E8E8E] bg-transparent"
                    }`}
                    onClick={() => {
                      if (!authUser?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      handleFollowTopic(topic.topic);
                    }}
                  >
                    <span
                      className={`font-medium ${
                        topic.isFollowing && !loadingTopic[topic.topic]
                          ? "text-white"
                          : "text-[#8E8E8E]"
                      }`}
                    >
                      {topic.topic}
                    </span>
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              {topics.map((topic) => (
                <div
                  key={topic.id}
                  className=" flex items-center justify-between"
                >
                  <span className="text-[#8E8E8E]  border border-[#c6c6c6] rounded-full py-1 px-4 text-sm">
                    {topic.topic}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!authUser?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      handleFollowTopic(topic.topic);
                    }}
                    disabled={loadingTopic[topic.topic]}
                    className={`text-sm  px-4 py-1 rounded-full cursor-pointer ${
                      topic.isFollowing && !loadingTopic[topic.topic]
                        ? " bg-[#3F51B5] border-[#3F51B5] text-white"
                        : "border border-[#3F51B5] text-[#3F51B5]"
                    } disabled:opacity-50`}
                  >
                    {loadingTopic[topic.topic]
                      ? "..."
                      : topic.isFollowing
                      ? "Unfollow"
                      : "Follow"}
                  </button>
                </div>
              ))}

              {/* ✅ Loader element for infinite scroll pagination */}
              {hasMore && (
                <div
                  ref={loaderRef}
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
            </div>
          )}
        </>
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </>
  );
}
