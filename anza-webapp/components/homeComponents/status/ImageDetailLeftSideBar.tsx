"use client";
import UserInfo from "@/components/ProfileComponent/tabsComponent/Posts/CardUserInfo";
import ImageDetailHeader from "./ImageDetailHeader";
import Icons from "./Icons";
import ReplyBox from "../PostCard/ReplyBox";
import {
  GetPostCommentsData,
  GetPostCommentsVars,
  Post,
  SharePostLinkResponse,
  SharePostLinkVariables,
  SinglePostType,
} from "@/utils/types";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client/react";
import {
  GET_POST_COMMENTS,
  SHARE_POST_LINK_MUTATION,
  TOGGLE_LIKE_POST,
} from "@/lib/graphql/apis";
import { useEffect, useRef, useState } from "react";
import CommentCard from "../PostCard/CommentModal";
import { Comment } from "@/utils/types";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import RepostCommentModal from "../PostCard/RepostCommentModal";
import Modal from "@/components/common/Modal";
import LoginModal from "@/components/common/LoginModal";
import { LinkIcon, WhatsappIcon } from "@/components/icons";
import Toast from "@/components/common/TostComponent";

export default function ImageDetailLeftSidebar({
  setCloseLeftSidebar,
  closeLeftSidebar,
  leftSideBarData,
}: {
  setCloseLeftSidebar: React.Dispatch<React.SetStateAction<boolean>>;
  closeLeftSidebar: boolean;
  leftSideBarData?: SinglePostType;
}) {
  const [commentsList, setCommentsList] = useState<Comment[]>([]);
  const [commentsCount, setCommentsCount] = useState<number>(
    leftSideBarData?.post?.commentsCount ?? 0,
  );
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [repostModalOpen, setRepostModalOpen] = useState<boolean>(false);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [liked, setLiked] = useState<boolean>(
    leftSideBarData?.post?.liked ?? false,
  );
  const [likesCount, setLikesCount] = useState<number>(
    leftSideBarData?.post?.likesCount ?? 0,
  );
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [copyToastVisible, setCopyToastVisible] = useState<boolean>(false);
  const [shareLinkSaved, setShareLinkSaved] = useState<string>("");
  const [sharePostLink, { loading: sharePostLinkLoading }] = useMutation<
    SharePostLinkResponse,
    SharePostLinkVariables
  >(SHARE_POST_LINK_MUTATION);

  const modalRef = useRef<HTMLDivElement>(null);
  const previousPostIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        setIsModalOpen(false);
      }
    };

    if (isModalOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isModalOpen]);

  // Sync state with leftSideBarData when post changes or data is first loaded
  useEffect(() => {
    const currentPostId = leftSideBarData?.post?.id;
    // Only sync when post ID changes (new post) or when data first becomes available
    if (
      currentPostId &&
      currentPostId !== previousPostIdRef.current &&
      leftSideBarData?.post
    ) {
      setLikesCount(leftSideBarData.post.likesCount ?? 0);
      setLiked(leftSideBarData.post.liked ?? false);
      setCommentsCount(leftSideBarData.post.commentsCount ?? 0);

      previousPostIdRef.current = currentPostId;
    }
  }, [
    leftSideBarData?.post?.id,
    leftSideBarData?.post?.likesCount,
    leftSideBarData?.post?.liked,
    leftSideBarData?.post?.commentsCount,
  ]);

  const [toggleLikePost, { loading: likeLoading }] =
    useMutation(TOGGLE_LIKE_POST);

  const handleLikeClick = async (postId: string) => {
    if (!postId || likeLoading) return;
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    try {
      await toggleLikePost({ variables: { postId } });
    } catch (error) {
      setLiked(!nextLiked);
      setLikesCount((prev) => (!nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    }
  };

  const getFullShareUrl = (path: string) => {
    // remove leading slash if exists
    const cleanPath = path.startsWith("/") ? path.slice(1) : path;

    // insert /status after username
    // NajibMian/s/...  →  NajibMian/status/s/...
    const finalPath = cleanPath.replace(/^([^/]+)\/s\//, "$1/status/s/");

    return `${window.location.origin}/${finalPath}`;
  };

  // WhatSapp Share Function
  const handleShareToWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!shareLinkSaved) return;

    const fullUrl = getFullShareUrl(shareLinkSaved);
    console.log("fullUrl", fullUrl);

    // Production-style share: keep it short (WhatsApp previews the link anyway).
    const authorName = leftSideBarData?.post?.author?.name || "Someone";
    const text = `${authorName} shared a post\n${fullUrl}`;

    const encodedText = encodeURIComponent(text);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;

    window.open(whatsappUrl, "_blank");
    setIsModalOpen(false);
  };
  // Handle Copy post Function

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!shareLinkSaved) return;

    const fullUrl = getFullShareUrl(shareLinkSaved);
    console.log("fullUrl", fullUrl);

    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopyToastVisible(true);
      setIsModalOpen(false);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  };

  const handleShare = async (id: string | undefined) => {
    if (!id) return;
    try {
      const { data } = await sharePostLink({
        variables: {
          postId: id,
          platform: "webapp",
        },
      });

      // ✅ open modal only if API confirms success
      if (data?.sharePostLink) {
        setShareLinkSaved(data?.sharePostLink);
        setIsModalOpen(true);
      }
    } catch (error) {
      console.error("Failed to share post:", error);
    }
  };

  const postId = leftSideBarData?.post?.id;
  const isValidPostId =
    postId && typeof postId === "string" && postId.trim() !== "";
  const {
    data: commentsData,
    loading: commentsLoading,
    error: commentsError,
    refetch,
  } = useQuery<GetPostCommentsData, GetPostCommentsVars>(GET_POST_COMMENTS, {
    variables: {
      postId: isValidPostId ? postId : "",
      cursor: null,
      limit: 10,
    },
    skip: !isValidPostId, // 🚀 Only runs when valid id exists
  });

  // Merge local comments with API comments, avoiding duplicates
  const apiComments = commentsData?.getPostComments?.comments ?? [];
  const allComments = [
    ...commentsList,
    ...apiComments.filter(
      (apiComment) =>
        !commentsList.some((localComment) => localComment.id === apiComment.id),
    ),
  ];

  return (
    <div
      className="w-full h-screen border-r border-r-gray-400 flex flex-col"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <ImageDetailHeader
        setCloseLeftSidebar={setCloseLeftSidebar}
        closeLeftSidebar={closeLeftSidebar}
      />
      <div
        className="w-full md:px-10 hidden md:block flex-1 overflow-hidden"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div className="w-full border border-[#3F51B5] rounded-lg py-2 px-4 bg-white opacity-95 h-full flex flex-col">
          {leftSideBarData?.post?.author?.name && (
            <UserInfo
              name={leftSideBarData?.post?.author?.name}
              verifiedBadge={leftSideBarData?.post?.author?.verifiedBadge}
              location={ leftSideBarData?.post?.location}
              time={leftSideBarData?.post?.createdAt}
              avatar={leftSideBarData?.post?.author?.profileImage}
              width={10}
              height={10}
              username={leftSideBarData?.post?.author?.username}
            />
          )}
          <div
            className="text-[#1C1C1C] flex flex-col gap-5 p-2 border border-transparent border-b-gray-400"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <p className="text-sm text-gray-700">
              {leftSideBarData?.post?.content &&
                leftSideBarData?.post.content
                  .split(/(@\w+)/g)
                  .map((part, index) =>
                    part.startsWith("@") ? (
                      <span
                        key={index}
                        className="text-blue-500 font-medium cursor-pointer"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const username = part.slice(1); // remove "@"
                          router.push(`/profile/${username}`);
                        }}
                      >
                        {part}
                      </span>
                    ) : (
                      part
                    ),
                  )}
            </p>
          </div>
          <div className="relative" ref={modalRef}>
            <Icons
              isLiked={liked}
              likeCount={likesCount}
              repost={
                leftSideBarData?.post?.repostsCount
                  ? leftSideBarData?.post?.repostsCount
                  : 0
              }
              commentCount={commentsCount}
              shareCount={leftSideBarData?.post?.shareCount ?? 0}
              onClickRepost={() => {
                if (!currentUser?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                setRepostModalOpen(!repostModalOpen);
              }}
              onClickLike={() => {
                if (!currentUser?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                if (leftSideBarData?.post)
                  handleLikeClick(leftSideBarData?.post.id);
              }}
              onClickComment={ () => {
                if (!currentUser?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                return;
              }}
              
              onClickShare={() => {
                handleShare(leftSideBarData?.post?.id ?? "");
              }}
            />
            {isModalOpen && (
              <div className="absolute z-50 right-0 -mt-20 w-40 bg-white shadow-lg rounded-xl border border-[#C6C6C6] p-2">
                <a
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-gray-100 text-[#3F51B5]"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleShareToWhatsApp(e);
                  }}
                >
                  <WhatsappIcon />
                  <span className="text-btnTextColor">WhatsApp</span>
                </a>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleCopyLink(e);
                  }}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-gray-100 w-full text-left text-[#3F51B5]"
                >
                  <LinkIcon />
                  <span className="text-btnTextColor">Copy link</span>
                </button>
              </div>
            )}
          </div>
          {currentUser?.profile?.verifiedBadge && (
            <div
              className="mt-2"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <ReplyBox
                postId={leftSideBarData?.post?.id}
                onPosted={async (newComment) => {
                  setCommentsList((prev) => [newComment, ...prev]);
                  setCommentsCount((c) => c + 1);
                  try {
                    await refetch?.({
                      postId: leftSideBarData?.post?.id!,
                      cursor: null,
                      limit: 10,
                    });
                    // Clear local comments after successful refetch to avoid duplicates
                    setCommentsList([]);
                  } catch (_) {
                    // keep local list if refetch fails
                  }
                }}
                authorName={leftSideBarData?.post?.author?.name
                  .charAt(0)
                  .toUpperCase()}
              />
            </div>
          )}
          {/* Comments Section */}
          <div
            className="mt-6 flex-1 overflow-y-auto scrollbar-hidden"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {allComments?.map((comment) => (
              <CommentCard
                key={comment.id}
                comment={comment}
                postId={leftSideBarData?.post?.id!}
                post={leftSideBarData?.post}
              />
            ))}
          </div>
          {copyToastVisible && (
            <Toast
              message="Post link copied to clipboard!"
              onClose={() => setCopyToastVisible(false)}
            />
          )}
          <Modal
            isOpen={repostModalOpen}
            onClose={() => setRepostModalOpen(false)}
            closeOnOverlayClick={false}
          >
            <RepostCommentModal
              isOpen={repostModalOpen}
              onClose={() => setRepostModalOpen(false)}
              post={leftSideBarData?.post as Post}
              // onPostComment={() => console.log("RepostModal")}
            />
          </Modal>
          {showLoginModal && (
            <LoginModal
              showLoginModal={showLoginModal}
              setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
