"use client";
import { EmptySearchIcon } from "@/components/icons";
import { TRENDING_TOPIC_FOLLOW } from "@/lib/graphql/apis";
import {
  ToggleTrendingTopicFollowResponse,
  ToggleTrendingTopicFollowVars,
} from "@/utils/trendingTopicTypes";
import { Topic } from "@/utils/types";
import { useMutation } from "@apollo/client/react";
import { useState } from "react";

interface TopicsComponentProps {
  topics: Topic[];
  hasMore: boolean;
  nextCursor: string | null;
}

export default function TopicsComponent({
  topics,
  hasMore: _hasMore,
  nextCursor: _nextCursor,
}: TopicsComponentProps) {
  // ✅ Store follow state and loading state per user
  const [followState, setFollowState] = useState<
    Record<string, { isFollowing: boolean; loading: boolean }>
  >({});
  const [toggleTopicFollow] = useMutation<
    ToggleTrendingTopicFollowResponse,
    ToggleTrendingTopicFollowVars
  >(TRENDING_TOPIC_FOLLOW);

  // Handle follow UI
  const handleFollowTopic = async (topic: string) => {
    try {
      setFollowState((prev) => ({
        ...prev,
        [topic]: { ...prev[topic], loading: true },
      }));

      const response = await toggleTopicFollow({
        variables: { topic },
      });

      const following = response?.data?.toggleTopicFollow?.following ?? false;

      setFollowState((prev) => ({
        ...prev,
        [topic]: { isFollowing: following, loading: false },
      }));
    } catch (err) {
      console.error("Follow topic error:", err);
      setFollowState((prev) => ({
        ...prev,
        [topic]: { ...prev[topic], loading: false },
      }));
    }
  };

  return (
    <div className="min-h-screen bg-white p-1 md:p-4">
      {topics.length > 0 ? (
        <div className="max-w-3xl mx-auto space-y-6">
          {topics.map((topic) => {
            const currentFollowState =
              followState[topic.topic]?.isFollowing ?? topic.isFollowing;

            const isLoading = followState[topic.topic]?.loading ?? false;

            return (
              <div key={topic.id} className="flex items-center justify-between">
                {/* Left */}
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center text-[#3F51B5] font-semibold text-lg">
                    #
                  </div>

                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {topic.topic}
                    </p>
                    <p className="text-xs text-gray-500">
                      {topic.followers} Followers
                    </p>
                  </div>
                </div>

                {/* Right */}
                <button
                  onClick={() => handleFollowTopic(topic.topic)}
                  disabled={isLoading}
                  className="rounded-full border border-[#3F51B5] px-4 py-1 text-sm text-[#3F51B5] hover:bg-blue-50 transition disabled:opacity-60"
                >
                  {isLoading
                    ? "..."
                    : currentFollowState
                    ? "Unfollow"
                    : "Follow"}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
          <EmptySearchIcon />
          <p className="text-[#8E8E8E] text-sm text-center">
            You&apos;re not following any topics yet
          </p>
        </div>
      )}
    </div>
  );
}
