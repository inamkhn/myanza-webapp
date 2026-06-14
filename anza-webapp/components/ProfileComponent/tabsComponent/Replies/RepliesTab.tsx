import { useRouter } from "next/router";
import RepliesSection from "../Replies/RepliesSection";
import PostsSection from "../Posts/PostCardList";

const ProfileTabPage = () => {
  const router = useRouter();
  const { tab } = router.query;

  const renderTabContent = () => {
    switch (tab) {
      case "posts":
        return <PostsSection />;
      case "replies":
        return <RepliesSection />;
      // case "likes":
      //   return <LikesSection />;
      // case "media":
      //   return <MediaSection />;
      default:
        return <div className="p-4">Tab not found</div>;
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4">
      {renderTabContent()}
    </div>
  );
};

export default ProfileTabPage;
