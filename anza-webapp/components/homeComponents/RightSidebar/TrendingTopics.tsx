"use client";
import {
  TrendingTopic,
  ToggleTrendingTopicFollowResponse,
  ToggleTrendingTopicFollowVars,
} from "@/utils/trendingTopicTypes";
import { useMutation } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { TRENDING_TOPIC_FOLLOW } from "@/lib/graphql/apis";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";

const TrendingTopics = ({
  trendingTopics,
}: {
  trendingTopics: TrendingTopic[];
}) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  // ✅ Store follow state and loading state per user
  const [followState, setFollowState] = useState<
    Record<string, { isFollowing: boolean; loading: boolean }>
  >({});

  const [hovered, setHovered] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Trending topic follow mutation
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
    <div className="mt-4 px-2 2xl:px-2 py-2 rounded-3xl border border-[#C6C6C6] shadow-sm">
      <h2 className="font-bold text-lg mb-4 text-[#1C1C1C]">Trending Topics</h2>

      {trendingTopics?.length > 0 ? (
        <>
          {trendingTopics?.map((trendTopics, index) => {
            const topicState = followState[trendTopics.topic] || {
              isFollowing: false,
              loading: false,
            };

            const { isFollowing, loading } = topicState;

            return (
              <div
                key={index}
                className="flex items-center justify-between mb-4"
              >
                <div className="flex items-center gap-3">
                  <div>
                    <p className="font-medium text-[12px] lg:text-sm text-[#1C1C1C]">
                      #{trendTopics?.topic}
                      {/* <span>{userDetails?.me?.verified && <VerifiedBadge />}</span> */}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!user?.profile) {
                      setShowLoginModal(true);
                      return;
                    }
                    handleFollowTopic(trendTopics.topic);
                  }}
                  disabled={loading}
                  onMouseEnter={() => setHovered(trendTopics.topic)}
                  onMouseLeave={() => setHovered(null)}
                  className={`px-2 lg:px-4 lg:py-0.5 rounded-[40px] border transition-colors duration-200 cursor-pointer
                ${
                  isFollowing
                    ? hovered === trendTopics.topic
                      ? "bg-red-500 text-white border-red-500"
                      : "bg-[#3F51B5] text-white border-[#3F51B5]"
                    : "text-[#3F51B5] border-[#3F51B5] bg-transparent"
                }`}
                >
                  {loading
                    ? `${isFollowing ? "Unfollowing..." : "Following..."}`
                    : isFollowing
                    ? hovered === trendTopics.topic
                      ? "Unfollow"
                      : "Following"
                    : "Follow"}
                </button>
              </div>
            );
          })}
        </>
      ) : (
        <p className="text-sm text-gray-500 text-center mt-10">
          No trending topics available
        </p>
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </div>
  );
};

export default TrendingTopics;
