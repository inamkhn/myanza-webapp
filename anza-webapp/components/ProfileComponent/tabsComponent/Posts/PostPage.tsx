"use client";

import { PROFILE_POSTS_QUERY } from "@/lib/graphql/apis";
import {
  ProfilePostsResponse,
  ProfilePostsVariables,
  Post,
  Author,
  PostImage,
  Image,
  OriginalPostData,
  PostedFor,
  ProfilePostItem,
} from "@/utils/types";
import { useQuery } from "@apollo/client/react";
import PostCardList from "./PostCardList";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { usePathname } from "next/navigation";
import { EntityType } from "@/utils/enum";
import { useEffect, useMemo, useState } from "react";
import { EmptyPostsIcon } from "@/components/icons";
import PostSkeleton from "@/components/common/PostSkeleton";

const PostPage = ({
  userId,
  readOnly = false,
}: {
  userId?: string;
  readOnly?: boolean;
}) => {
  const pathname = usePathname(); // 👉 e.g. "/profile/najibmian"
  const currentUser = useSelector((state: any) => state.auth.user);
  const reduxPosts = useSelector((state: RootState) => state.posts.posts);

  // Extract username from "/profile/[username]"
  const pathParts = pathname.split("/");
  const profileUsername = pathParts[2]; // ✅ "najibmian"

  const isCurrentUser = profileUsername === currentUser?.profile?.username;

  /** Avoid hydration mismatch: Redux/path can differ SSR vs client; enable badge only after mount. */
  const [showProcessingHeaderBadge, setShowProcessingHeaderBadge] =
    useState(false);
  useEffect(() => {
    setShowProcessingHeaderBadge(isCurrentUser);
  }, [isCurrentUser]);

  const { data, loading, error } = useQuery<
    ProfilePostsResponse,
    ProfilePostsVariables
  >(PROFILE_POSTS_QUERY, {
    variables: {
      entityId: isCurrentUser ? undefined : userId,
      entityType: EntityType.USER,
      limit: 10,
      cursor: null,
    },
    fetchPolicy: "network-only",
  });

  // Map API response to Post type
  const mappedPosts: Post[] = useMemo(() => {
    if (!data?.profilePosts?.posts) return [];

    return data.profilePosts.posts.map((item: ProfilePostItem) => {
      // Map author - API returns: name, profileImage, username, verified (no id)
      const author: Author = {
        id: item.author.id,
        name: item.author.name,
        profileImage: item.author.profileImage || null,
        username: item.author.username,
        verifiedBadge: item.author.verifiedBadge,
        location: item.location,
      };

      // Map images - sync with reduxPosts to catch real-time processing updates!
      const livePost = reduxPosts.find((p) => p.id === item.id);

      const images: PostImage[] = (livePost && livePost.images && livePost.images.length > 0)
        ? livePost.images
        : (item.images || []).map(
            (img, index): PostImage => ({
              id: img.id ?? `img-${item.id}-${index}`,
              originalUrl: img.originalUrl || "",
              largeUrl: img.largeUrl || "",
              mediumUrl: img.mediumUrl || "",
              smallUrl: img.smallUrl || "",
              order: img.order ?? index,
              orientation:
                img.orientation === "PORTRAIT" ||
                img.orientation === "LANDSCAPE" ||
                img.orientation === "SQUARE"
                  ? img.orientation
                  : "SQUARE",
              thumbnailUrl: img.thumbnailUrl || img.smallUrl || "",
              preview: img.preview ?? null,
              status: img.status,
            }),
          );

      // Map postedFor if exists
      let postedFor: PostedFor | null = null;
      if (item.postedFor) {
        postedFor = {
          id: item.postedFor.id,
          name: item.postedFor.name,
          displayName: item.postedFor.displayName,
          logo: item.postedFor.logo || null,
        };
      }

      // Map originalPost if exists
      let originalPost: OriginalPostData | undefined;
      if (item.originalPost) {
        const origPost = item.originalPost;
        // `OriginalPostData.images` uses `Image` (no id) in our types.
        const origImages: Image[] = (origPost.images || []).map(
          (img, index): Image => ({
            originalUrl: img.originalUrl || img.mediumUrl || img.largeUrl || "",
            extension: "",
            largeUrl: img.largeUrl || "",
            mediumUrl: img.mediumUrl || "",
            smallUrl: img.smallUrl || "",
            order: index,
            orientation: "SQUARE" as const,
            thumbnailUrl: img.smallUrl || "",
          }),
        );

        // Map postedFor for originalPost if exists
        let origPostedFor: PostedFor | null = null;
        if (origPost.postedFor) {
          origPostedFor = {
            id: origPost.postedFor.id,
            name: origPost.postedFor.name,
            displayName: origPost.postedFor.displayName,
            logo: origPost.postedFor.logo || null,
          };
        }

        originalPost = {
          id: origPost.id,
          content: origPost.content,
          location: origPost.location,
          slug: origPost.slug,
          createdAt: origPost.createdAt,
          author: {
            id: origPost.author.username,
            name: origPost.author.name,
            profileImage: origPost.author.profileImage || null,
            username: origPost.author.username,
            verifiedBadge: origPost.author.verifiedBadge,
            location: origPost.location,
          },
          images: origImages,
          liked: false,
          likesCount: 0,
          commentsCount: 0,
          repostsCount: 0,
          postedFor: origPostedFor,
        };
      }

      const post: Post = {
        id: item.id,
        originalPostUnavailable: false,
        originalPostUnavailableMessage: null,
        content: item.content,
        slug: item.slug,
        createdAt: item.createdAt,
        author,
        location: item.location,
        images,
        liked: item.liked,
        likesCount: item.likesCount,
        commentsCount: item.commentsCount,
        repostsCount: item.repostsCount,
        originalPost,
        postedFor,
        shareCount: item?.shareCount || 0,
        processed: livePost !== undefined ? livePost.processed : item.processed,
      };

      return post;
    });
  }, [data, reduxPosts]);

  if (loading)
    return (
      <div className="flex flex-col gap-4">
        <PostSkeleton />
        <PostSkeleton />
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  if (error) return <p>Error: {error.message}</p>;

  return (
    <>
      {mappedPosts.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
          <EmptyPostsIcon />
          <p className="text-[#8E8E8E] text-sm text-center">
            You haven’t created any posts yet. Share your first post and start
            engaging with the community.
          </p>
        </div>
      ) : (
        <PostCardList
          replies={mappedPosts}
          readOnly={readOnly}
          showProcessingHeaderBadge={showProcessingHeaderBadge}
        />
      )}
    </>
  );
};

export default PostPage;
