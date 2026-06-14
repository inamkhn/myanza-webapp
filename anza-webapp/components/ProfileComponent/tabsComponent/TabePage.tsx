"use client";

import { useParams } from "next/navigation";
import TabsNav from "@/components/ProfileComponent/tabsComponent/TabsNav";
import PostPage from "@/components/ProfileComponent/tabsComponent/Posts/PostPage";
import RepliesPage from "@/components/ProfileComponent/tabsComponent/Replies/RepliesSection";
import MediaCard from "@/components/ProfileComponent/tabsComponent/Media/MediaCard";

export default function ProfileTabPage({
  userId,
  blockedByMe = false,
}: {
  userId?: string;
  blockedByMe?: boolean;
}) {
  const { id, tab } = useParams();

  const currentTab = (tab as string) || "posts";

  return (
    <div className="mx-auto">
      {/* ✅ Always render the TabsNav */}
      {currentTab === "posts" && (
        <div className="mt-4">
          <TabsNav profileId={id as string} currentTab={currentTab} />
        </div>
      )}

      {/* ✅ Render tab content below; when blockedByMe, posts/replies/media are read-only */}
      {currentTab === "replies" ? (
        <RepliesPage userId={userId} readOnly={blockedByMe} />
      ) : currentTab === "media" ? (
        <MediaCard userId={userId} readOnly={blockedByMe} />
      ) : (
        <PostPage userId={userId} readOnly={blockedByMe} />
      )}
    </div>
  );
}
