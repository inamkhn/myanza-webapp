"use client";

import { useMemo } from "react";
import { useQuery } from "@apollo/client/react";
import { PROFILE_REPLIES_QUERY } from "@/lib/graphql/apis";
import {
  Reply,
  Post,
  Author,
  CommentMedia,
  CommentType,
  PostImage,
  Image,
  OriginalPostData,
  PostedFor,
} from "@/utils/types";
import PostCardList from "../Posts/PostCardList";
import {
  ProfileRepliesResponse,
  ProfileRepliesVariables,
} from "@/utils/profileRepliesSectionTypes";
import { EntityType } from "@/utils/enum";
import { ProfileEmptyRepliesIcon } from "@/components/icons";
import RepliesSkeletonLoader from "./RepliesSkeletonLoader";

const RepliesSection = ({
  userId,
  readOnly = false,
}: {
  userId?: string;
  readOnly?: boolean;
}) => {
  const {
    data: profileReplies,
    loading: profileRepliesLoading,
    error,
    fetchMore,
  } = useQuery<ProfileRepliesResponse, ProfileRepliesVariables>(
    PROFILE_REPLIES_QUERY,
    {
      variables: {
        entityId: userId,
        entityType: EntityType.USER,
        limit: 20,
        cursor: null,
      },
    },
  );

  // Map ProfileReplyItem to Reply format based on API response
  const mappedReplies: Reply[] = useMemo(() => {
    if (!profileReplies?.profilePostReplies?.replies) return [];

    return profileReplies.profilePostReplies.replies.map((item) => {
      // Map post author
      const author: Author = {
        id: item.post.author.username,
        name: item.post.author.name,
        profileImage: item.post.author.profileImage || null,
        username: item.post.author.username,
        verifiedBadge: item.post.author.verifiedBadge,
        location: item.post.location,
      };

      // Map post images - API returns: originalUrl, smallUrl, mediumUrl, largeUrl
      const postImages: PostImage[] = (item.post.images || []).map(
        (img, index): PostImage => ({
          id: `img-${item.post.id}-${index}`,
          originalUrl: img.originalUrl || "",
          largeUrl: img.largeUrl || img.originalUrl || "",
          mediumUrl: img.mediumUrl || img.smallUrl || "",
          smallUrl: img.smallUrl || "",
          order: index,
          orientation: "SQUARE" as const,
          thumbnailUrl: img.smallUrl || "",
        }),
      );

      // Map postedFor for main post if exists
      let postedFor: PostedFor | null = null;
      if (item.post.postedFor) {
        postedFor = {
          id: item.post.postedFor.id,
          name: item.post.postedFor.name,
          displayName: item.post.postedFor.displayName,
          logo: item.post.postedFor.logo || null,
        };
      }

      // Map original post if exists
      let originalPost: OriginalPostData | undefined;
      if (item.post.originalPost) {
        const origPost = item.post.originalPost;
        // API returns: mediumUrl, largeUrl, smallUrl (no originalUrl)
        const origImages: Image[] = (origPost.images || []).map(
          (img, index): Image => ({
            originalUrl: img.mediumUrl || img.largeUrl || img.smallUrl || "",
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
        id: item.post.id,
        content: item.post.content,
        location: item.post.location,
        slug: item.post.slug,
        createdAt: item.post.createdAt,
        author,
        images: postImages,
        liked: item.post.liked,
        likesCount: item.post.likesCount,
        commentsCount: item.post.commentsCount,
        repostsCount: 0, // API doesn't return this
        originalPostUnavailable: false,
        originalPostUnavailableMessage: null,
        originalPost,
        postedFor,
      };

      // Map comment - API returns comment with authorUser/authorCompany
      const commentAuthorUser = item.comment.authorUser
        ? {
            id: item.comment.authorUser.username,
            name: item.comment.authorUser.name,
            profileImage: item.comment.authorUser.profileImage || null,
            username: item.comment.authorUser.username,
            verifiedBadge: item.comment.authorUser.verifiedBadge,
            location: undefined,
          }
        : {
            id: "",
            name: "",
            profileImage: null,
            username: "",
            verifiedBadge: false,
            location: undefined,
          };

      // Map comment media - API returns: id, order, originalUrl, preview
      const commentMedia: CommentMedia[] = (item.comment.media || []).map(
        (m): CommentMedia => ({
          order: m.order || 0,
          originalUrl: m.originalUrl,
          preview: m.preview || "",
        }),
      );

      // Map parentComment if exists
      let parentComment: CommentType | null = null;
      if (item.parentComment) {
        const parentCommentAuthorUser = item.parentComment.authorUser
          ? {
              id: item.parentComment.authorUser.username,
              name: item.parentComment.authorUser.name,
              profileImage: item.parentComment.authorUser.profileImage || null,
              username: item.parentComment.authorUser.username,
              verifiedBadge: item.parentComment.authorUser.verifiedBadge,
              location: undefined,
            }
          : {
              id: "",
              name: "",
              profileImage: null,
              username: "",
              verifiedBadge: false,
              location: undefined,
            };

        // Map parentComment media - API returns: order, originalUrl, preview (no id)
        const parentCommentMedia: CommentMedia[] = (
          item.parentComment.media || []
        ).map(
          (m): CommentMedia => ({
            order: m.order || 0,
            originalUrl: m.originalUrl,
            preview: m.preview || "",
          }),
        );

        parentComment = {
          id: item.parentComment.id,
          content: item.parentComment.content,
          createdAt: item.parentComment.createdAt,
          authorUser: parentCommentAuthorUser,
          authorCompany: item.parentComment.authorCompany
            ? {
                id: item.parentComment.authorCompany.id,
                name: item.parentComment.authorCompany.name,
                displayName: item.parentComment.authorCompany.displayName,
                logo: item.parentComment.authorCompany.logo || null,
                verifiedBadge: item.parentComment.authorCompany.verifiedBadge,
              }
            : undefined,
          repliesCount: item.parentComment.repliesCount,
          likesCount: item.parentComment.likesCount,
          postId: item.parentComment.postId,
          media: parentCommentMedia,
          liked: item.parentComment.liked,
          isDeleted: (item.parentComment as { isDeleted?: boolean }).isDeleted ?? false,
        };
      }

      return {
        post,
        comment: {
          id: item.comment.id,
          content: item.comment.content,
          createdAt: item.comment.createdAt,
          authorUser: commentAuthorUser,
          authorCompany: item.comment.authorCompany
            ? {
                id: item.comment.authorCompany.id,
                name: item.comment.authorCompany.name,
                displayName: item.comment.authorCompany.displayName,
                logo: item.comment.authorCompany.logo || null,
                verifiedBadge: item.comment.authorCompany.verifiedBadge,
              }
            : undefined,
          repliesCount: item.comment.repliesCount,
          likesCount: item.comment.likesCount,
          postId: item.comment.postId,
          media: commentMedia,
          liked: item.comment.liked,
          isDeleted: (item.comment as { isDeleted?: boolean }).isDeleted ?? false,
        },
        parentComment,
      };
    });
  }, [profileReplies]);

  if (profileRepliesLoading)
    return (
      <div className="flex flex-col gap-4">
        <RepliesSkeletonLoader />
        <RepliesSkeletonLoader />
        <RepliesSkeletonLoader />
        <RepliesSkeletonLoader />
      </div>
    );
  if (error) return <p className="text-red-500">Error: {error.message}</p>;

  return (
    <div className="">
      {mappedReplies.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
          <ProfileEmptyRepliesIcon />
          <p className="text-[#8E8E8E] text-sm text-center">
            you haven’t replied to any posts yet. Join a discussion and share
            your thoughts.
          </p>
        </div>
      ) : (
        <PostCardList
          replies={mappedReplies}
          from="Replies"
          readOnly={readOnly}
          showProcessingHeaderBadge={false}
        />
      )}
    </div>
  );
};

export default RepliesSection;
