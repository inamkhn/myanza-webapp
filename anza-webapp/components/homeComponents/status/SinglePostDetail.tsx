"use client";

import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useMutation,
  useQuery,
  useSubscription,
  useApolloClient,
} from "@apollo/client/react";

import {
  LikeGrayIcon,
  MenuNotificationIcon,
  MenuSavedIcon,
  RepostGraySvg2,
  MenuMessageIcon2,
  ShareUpdatedNewIcon2,
} from "@/components/icons";
import CommentCard, {
  REMOVED_COMMENT_TEXT,
} from "@/components/homeComponents/PostCard/CommentModal";
import ReplyBox from "@/components/homeComponents/PostCard/ReplyBox";
import PostImagesGrid from "@/components/homeComponents/PostCard/PostImages";
import PostCard from "../PostCard/PostCard";
import Head from "next/head";
import Image from "next/image";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { IoIosArrowBack } from "react-icons/io";
import { identityVerification } from "@/utils/enum";

import {
  TOGGLE_LIKE_POST,
  GET_POST_COMMENTS,
  GET_COMMENT_REPLIES,
  POST_LIKED_SUBSCRIPTION,
  SINGLE_POST_QUERY,
  SHARED_POST_QUERY,
  DELETE_COMMENT_MUTATION,
  SAVE_POST_MUTATION,
  DELETE_POST_MUTATION,
  NOT_INTERESTED_IN_POST_MUTATION,
  FOLLOW_USER,
  REPORT_POST_MUTATION,
  GET_REPORT_DATA_QUERY,
} from "@/lib/graphql/apis";
import { usePostProcessingSubscriptions } from "@/lib/hooks/usePostProcessingSubscriptions";
import {
  Author,
  Comment,
  DeleteCommentResponse,
  DeleteCommentVariables,
  DeletePostResponse,
  DeletePostVars,
  FollowUserResponse,
  FollowUserVars,
  GetPostCommentsData,
  GetPostCommentsVars,
  Post,
  PostLikedData,
  SharedPostType,
  SinglePostType,
} from "@/utils/types";

type CommentWithReplies = Comment & { replies?: Comment[] };

import { formatCount, getImageUrl, highlightText } from "@/utils/Helper";
import { usePostCommentsSubscription } from "@/lib/hooks/usePostCommentsSubscription";
import Toast from "@/components/common/TostComponent";
import {
  PostCardHeader,
  PostCardHeaderRight,
} from "../PostCard/PostCardHeader";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";
import Modal from "@/components/common/Modal";
import RepostCommentModal from "../PostCard/RepostCommentModal";
import LikesDetailModal from "../PostCard/LikesDetailModal";
import CommonError from "@/components/common/CommonError";
import {
  MenuDeleteIcon,
  MenuEditIcon,
  MenuNotInterestedIcon,
  MenuReportIcon,
} from "@/components/MenuIcon";
import { SavePostResponse, SavePostVariables } from "@/utils/savedPageTypes";
import {
  NotInterestedPostResponse,
  NotInterestedPostVariables,
  ReportPostVariables,
  ReportPostResponse,
  GetReportDataVars,
  GetReportData,
} from "@/utils/reportTypes";
import { EntityType, ReportEntityType } from "@/utils/enum";
import ReportModal from "../PostCard/ReportModal";
import CreatePostContent from "../CreatePostContent";
import OriginalContentUnavailable from "../PostCard/OriginalContentUnavailable";
import PostSkeleton from "../PostCard/PostSkeleton";
import useIsIOS from "@/lib/hooks/useIsIOS";

const DETAIL_POST_BODY_LINES_INITIAL = 8;
const DETAIL_POST_BODY_LINES_STEP = 8;

export default function SinglePostDetails({
  isNested,
  isShared,
  signature,
  slugOverride,
}: {
  isNested?: boolean;
  isShared?: boolean;
  signature?: string;
  /** Allows passing `postSlug?s=...` to the normal `post` API. */
  slugOverride?: string;
}) {
  const params = useParams();
  const router = useRouter();
  const modalRef = useRef<HTMLDivElement>(null);
  const client = useApolloClient();
  const user = useSelector((state: RootState) => state.auth.user);
  // Extract post slug/id from params
  const { id } = params as any;
  const effectiveSlug = (slugOverride ?? id) as any;

  // ✅ Delete Comment Mutation
  const [deleteComment, { loading: deleting }] = useMutation<
    DeleteCommentResponse,
    DeleteCommentVariables
  >(DELETE_COMMENT_MUTATION);

  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [likesModalOpen, setLikesModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [editPostData, setEditPostData] = useState<SinglePostType | null>(null);
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [postIdForReport, setPostIdForReport] = useState<string>("");
  const [savedPost, setSavedPost] = useState<string>("");
  const [isFollowingAuthor, setIsFollowingAuthor] = useState<boolean>(false);
  const [isTouchUI, setIsTouchUI] = useState(false);
  const isIOS = useIsIOS();
  const [composerBounds, setComposerBounds] = useState<{
    left: number;
    width: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const touch =
      "ontouchstart" in window ||
      (navigator as any).maxTouchPoints > 0 ||
      (navigator as any).msMaxTouchPoints > 0;
    setIsTouchUI(Boolean(touch));
  }, []);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;

    const updateBounds = () => {
      const el = modalRef.current;
      if (!el) {
        setComposerBounds(null);
        return false;
      }
      const rect = el.getBoundingClientRect();
      setComposerBounds({ left: rect.left, width: rect.width });
      return true;
    };

    const ensureBounds = () => {
      if (updateBounds()) return;
      raf = requestAnimationFrame(ensureBounds);
    };

    ensureBounds();
    window.addEventListener("resize", updateBounds);
    window.addEventListener("scroll", updateBounds, { passive: true });

    let ro: ResizeObserver | null = null;
    if (modalRef.current && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateBounds);
      ro.observe(modalRef.current);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateBounds);
      window.removeEventListener("scroll", updateBounds);
      ro?.disconnect();
    };
  }, []);

  // Update comment (or reply) by id in tree: replace content with removed text, keep node and replies
  const updateCommentContentById = (
    comments: Comment[],
    targetId: string,
    content: string,
  ): Comment[] =>
    comments.map((c) => {
      if (c.id === targetId) {
        return { ...c, content };
      }
      const replies = (c as Comment & { replies?: Comment[] }).replies;
      if (replies && Array.isArray(replies) && replies.length > 0) {
        return {
          ...c,
          replies: updateCommentContentById(
            replies,
            targetId,
            content,
          ) as Comment["replies"],
        } as Comment;
      }
      return c;
    });

  // Increment repliesCount for a target comment anywhere in the loaded tree.
  const incrementRepliesCountById = (
    comments: Comment[],
    targetId: string,
  ): Comment[] =>
    comments.map((c) => {
      if (c.id === targetId) {
        return { ...c, repliesCount: (c.repliesCount ?? 0) + 1 };
      }
      const replies = (c as Comment & { replies?: Comment[] }).replies;
      if (replies && Array.isArray(replies) && replies.length > 0) {
        return {
          ...c,
          replies: incrementRepliesCountById(
            replies,
            targetId,
          ) as Comment["replies"],
        } as Comment;
      }
      return c;
    });

  const handleDeleteComment = async (
    commentId: string,
    parentId?: string | null,
  ) => {
    if (!commentId) return;
    try {
      const { data } = await deleteComment({ variables: { commentId } });

      if (data?.deleteComment?.success) {
        if (parentId != null) {
          // Reply deleted: update the parent's replies so the correct node shows "removed" (not the parent)
          setCommentsList((prev) =>
            prev.map((c) => {
              if (c.id !== parentId) return c;
              const repls = (c as CommentWithReplies).replies;
              if (!repls || !Array.isArray(repls)) return c;
              return {
                ...c,
                replies: repls.map((r: Comment) =>
                  r.id === commentId
                    ? { ...r, content: REMOVED_COMMENT_TEXT }
                    : r,
                ),
              } as CommentWithReplies;
            }),
          );
        } else {
          // Top-level comment deleted
          setCommentsList((prev) =>
            updateCommentContentById(prev, commentId, REMOVED_COMMENT_TEXT),
          );
        }

        try {
          const cacheData = client.readQuery<
            GetPostCommentsData,
            GetPostCommentsVars
          >({
            query: GET_POST_COMMENTS,
            variables: { postId: postData?.id!, cursor: null, limit: 20 },
          });

          if (cacheData?.getPostComments?.comments) {
            const updatedComments =
              parentId != null
                ? cacheData.getPostComments.comments.map((c) => {
                  if (c.id !== parentId) return c;
                  const repls = (c as CommentWithReplies).replies;
                  if (!repls || !Array.isArray(repls)) return c;
                  return {
                    ...c,
                    replies: repls.map((r: Comment) =>
                      r.id === commentId
                        ? { ...r, content: REMOVED_COMMENT_TEXT }
                        : r,
                    ),
                  } as CommentWithReplies;
                })
                : updateCommentContentById(
                  cacheData.getPostComments.comments,
                  commentId,
                  REMOVED_COMMENT_TEXT,
                );
            client.writeQuery<GetPostCommentsData, GetPostCommentsVars>({
              query: GET_POST_COMMENTS,
              variables: { postId: postData?.id!, cursor: null, limit: 20 },
              data: {
                getPostComments: {
                  ...cacheData.getPostComments,
                  comments: updatedComments,
                },
              },
            });
          }
        } catch (cacheError) {
          console.log("Cache update failed, refetching comments...");
          refetch?.();
        }
      }
    } catch (error) {
      console.error("Error deleting comment", error);
    }
  };

  const handleRepliesLoaded = useCallback(
    (parentId: string, replies: Comment[]) => {
      setCommentsList((prev) =>
        prev.map((c) =>
          c.id === parentId ? ({ ...c, replies } as Comment) : c,
        ),
      );
    },
    [],
  );

  // -----------------------------
  // ✅ Fetch the single post
  // -----------------------------
  const isValidId =
    effectiveSlug && typeof effectiveSlug === "string" && effectiveSlug.trim() !== "";
  const isValidSignature =
    signature && typeof signature === "string" && signature.trim() !== "";

  const {
    data: singlePostData,
    loading: singlePostLoading,
    error: singlePostError,
    refetch: refetchSinglePost,
  } = useQuery<SinglePostType>(SINGLE_POST_QUERY, {
    variables: { slug: isValidId ? (effectiveSlug as string) : "" },
    // If it's a legacy shared-link screen without slugOverride, we use sharePost query below.
    skip: (isShared && !slugOverride) || !isValidId,
  });

  const {
    data: sharesPostData,
    loading: sharesPostLoading,
    error: sharesPostError,
    refetch: refetchSharedPost,
  } = useQuery<SharedPostType>(SHARED_POST_QUERY, {
    variables: {
      slug: isValidId ? (effectiveSlug as string) : "",
      sig: isValidSignature ? signature : "",
    },
    skip: !isShared || !!slugOverride || !isValidSignature || !isValidId,
  });

  // -----------------------------
  // ✅ Unified post data - use shared post if available, otherwise regular post
  // -----------------------------
  const postData = isShared && !slugOverride ? sharesPostData?.sharePost : singlePostData?.post;
  const isLoading = isShared && !slugOverride ? sharesPostLoading : singlePostLoading;
  const error = isShared && !slugOverride ? sharesPostError : singlePostError;
  const refetchPost = isShared && !slugOverride ? refetchSharedPost : refetchSinglePost;

  const isProcessingPost =
    postData?.processed === false ||
    (postData?.processed === undefined &&
      (postData?.images?.length ?? 0) > 0 &&
      postData?.images?.some(
        (img: { status?: string; mediumUrl?: string }) =>
          img?.status === "PROCESSING" ||
          img?.status === "PENDING" ||
          !img?.mediumUrl,
      ));
  const processingPostId =
    postData?.id && isProcessingPost ? postData.id : null;
  usePostProcessingSubscriptions(processingPostId, {
    onMediaProcessed: refetchPost,
    onProcessed: refetchPost,
  });

  // -----------------------------
  // ✅ Like state + mutation setup
  // -----------------------------
  const [toggleLikePost, { loading: likeLoading }] =
    useMutation(TOGGLE_LIKE_POST);
  const [liked, setLiked] = useState<boolean>(postData?.liked ?? false);
  const [likesCount, setLikesCount] = useState<number>(
    postData?.likesCount ?? 0,
  );

  useEffect(() => {
    if (postData) {
      setLiked(postData.liked);
      setLikesCount(postData.likesCount);
    }
  }, [postData]);

  // Clear processed comments when post changes
  useEffect(() => {
    processedCommentIdsRef.current.clear();
  }, [postData?.id]);

  // -----------------------------
  // ✅ Comments & repost states
  // -----------------------------
  const [commentsCount, setCommentsCount] = useState<number>(
    postData?.commentsCount ?? 0,
  );
  const [repostCount, setRepostCount] = useState<number>(
    postData?.repostsCount ?? 0,
  );

  const [commentsList, setCommentsList] = useState<Comment[]>([]);
  /** Thread path: path[0]=root parent, path[n]=current parent whose replies we show. Clicking a profile opens that parent's thread. */
  const [openThreadPath, setOpenThreadPath] = useState<Comment[]>([]);
  const [composerReplyTarget, setComposerReplyTarget] = useState<Comment | null>(null);
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);
  const [isComposerReplyInputFocused, setIsComposerReplyInputFocused] = useState(false);
  const composerContainerRef = useRef<HTMLDivElement | null>(null);
  const [repostModalOpen, setRepostModalOpen] = useState<boolean>(false);
  const [openRepostPost, setOpenRepostPost] = useState<boolean>(false);
  const [isDeleted, setIsDeleted] = useState<boolean>(false);
  /** True while any CommentCard has its inline reply box open → hides the top post ReplyBox */
  const [isAnyCommentReplyOpen, setIsAnyCommentReplyOpen] = useState<boolean>(false);

  const [toastVisible, setToastVisible] = useState<boolean>(false);
  // ✅ Save Post Mutation
  const [savePost] = useMutation<SavePostResponse, SavePostVariables>(
    SAVE_POST_MUTATION,
  );

  // ✅ Delete Post Mutation
  const [deletePost] = useMutation<DeletePostResponse, DeletePostVars>(
    DELETE_POST_MUTATION,
  );

  // ✅ Not Interested in Post Mutation
  const [notInterestedPost] = useMutation<
    NotInterestedPostResponse,
    NotInterestedPostVariables
  >(NOT_INTERESTED_IN_POST_MUTATION);

  // ✅ Follow User Mutation
  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );

  const [detailBodyLines, setDetailBodyLines] = useState(
    DETAIL_POST_BODY_LINES_INITIAL,
  );
  const [detailBodyFullyExpanded, setDetailBodyFullyExpanded] = useState(false);
  const [showDetailBodyMore, setShowDetailBodyMore] = useState(false);
  const detailBodyRef = useRef<HTMLDivElement>(null);
  const detailBodyMeasureRef = useRef<HTMLDivElement>(null);

  const highlightAndRevealComment = useCallback((comment: Comment) => {
    setComposerReplyTarget(comment);
    setHighlightedCommentId(comment.id);

    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-comment-id="${comment.id}"]`,
      );
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    });
    requestAnimationFrame(() => {
      const composerEl = composerContainerRef.current;
      const input = composerEl?.querySelector<HTMLTextAreaElement>("textarea");
      input?.focus();
      setIsComposerReplyInputFocused(Boolean(input));
    });
  }, []);

  const postBodyFragments = useMemo(
    () =>
      highlightText(postData?.content || "", (username) => {
        router.push(`/profile/${username}`);
      }),
    [postData?.content, router],
  );

  useEffect(() => {
    setDetailBodyLines(DETAIL_POST_BODY_LINES_INITIAL);
    setDetailBodyFullyExpanded(false);
  }, [postData?.id]);

  useLayoutEffect(() => {
    if (detailBodyFullyExpanded) {
      setShowDetailBodyMore(false);
      return;
    }
    const clamped = detailBodyRef.current;
    const natural = detailBodyMeasureRef.current;
    if (!clamped) return;

    const hasOverflow =
      natural != null
        ? natural.scrollHeight > clamped.clientHeight + 2
        : clamped.scrollHeight > clamped.clientHeight + 2;

    setShowDetailBodyMore(hasOverflow);
    if (!hasOverflow) {
      setDetailBodyFullyExpanded(true);
    }
  }, [postData?.content, detailBodyLines, detailBodyFullyExpanded]);

  // main container (flex column; post fixed, comments scroll inside commentsScrollRef)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  // comments area scroll container (only this scrolls for load-more)
  const commentsScrollRef = useRef<HTMLDivElement | null>(null);
  // Scroll to this after adding a reply in thread view
  const threadRepliesEndRef = useRef<HTMLDivElement | null>(null);
  // Sentinel for robust parent-comment pagination in list view.
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  // Track processed comment IDs to prevent double counting
  const processedCommentIdsRef = useRef<Set<string>>(new Set());

  // -----------------------------
  // ✅ Comments fetching logic
  // -----------------------------
  const {
    data: commentsData,
    loading: commentsLoading,
    fetchMore,
    refetch,
  } = useQuery<GetPostCommentsData, GetPostCommentsVars>(GET_POST_COMMENTS, {
    variables: { postId: postData?.id ?? "", cursor: null, limit: 10 },
    skip:
      !postData?.id ||
      typeof postData.id !== "string" ||
      postData.id.trim() === "", // skip until post is fetched
    notifyOnNetworkStatusChange: true,
  });

  const currentThreadParent =
    openThreadPath.length > 0
      ? openThreadPath[openThreadPath.length - 1]
      : null;
  const activeReplyTarget = composerReplyTarget ?? currentThreadParent;
  const hasExplicitReplyTarget = composerReplyTarget != null;
  const activeReplyUsername = activeReplyTarget?.authorUser?.username;
  const activeReplyLabel = activeReplyUsername
    ? `@${activeReplyUsername}`
    : activeReplyTarget?.authorUser?.name;
  const { data: threadRepliesData, refetch: refetchThreadReplies } = useQuery<{
    getCommentReplies: { comments: Comment[] };
  }>(GET_COMMENT_REPLIES, {
    variables: {
      commentId: currentThreadParent?.id ?? "",
      cursor: null,
      limit: 50,
    },
    skip: !currentThreadParent?.id,
  });
  const threadRepliesFromQuery = threadRepliesData?.getCommentReplies?.comments ?? [];

  // ✅ Optimistic reply: shown instantly after posting, before the query re-fetches
  const [optimisticThreadReply, setOptimisticThreadReply] = useState<Comment | null>(null);

  // Clear optimistic reply once the real query data includes it
  useEffect(() => {
    if (
      optimisticThreadReply &&
      threadRepliesFromQuery.some((r) => r.id === optimisticThreadReply.id)
    ) {
      setOptimisticThreadReply(null);
    }
  }, [threadRepliesFromQuery, optimisticThreadReply]);

  useEffect(() => {
    setOptimisticThreadReply((prev) => {
      if (!prev) return null;
      if (prev.parentId === currentThreadParent?.id) return prev;
      return null;
    });
  }, [currentThreadParent?.id]);

  useEffect(() => {
    if (!composerReplyTarget) return;
    if (openThreadPath.length === 0) return;
    const isTargetInPath = openThreadPath.some((c) => c.id === composerReplyTarget.id);
    const isTargetCurrentParent = currentThreadParent?.id === composerReplyTarget.id;
    const isDirectChildOfCurrentParent =
      currentThreadParent?.id != null &&
      composerReplyTarget.parentId === currentThreadParent.id;
    if (
      !isTargetInPath &&
      !isTargetCurrentParent &&
      !isDirectChildOfCurrentParent
    ) {
      setComposerReplyTarget(null);
      setHighlightedCommentId(null);
      setIsComposerReplyInputFocused(false);
    }
  }, [openThreadPath, currentThreadParent?.id, composerReplyTarget]);

  const threadReplies = optimisticThreadReply
    ? [
      ...threadRepliesFromQuery,
      ...(threadRepliesFromQuery.some((r) => r.id === optimisticThreadReply.id)
        ? []
        : [optimisticThreadReply]),
    ]
    : threadRepliesFromQuery;

  usePostCommentsSubscription(
    postData?.id ?? "",
    useCallback(
      (newComment) => {
        if (processedCommentIdsRef.current.has(newComment.id)) {
          return; // Already processed, skip
        }
        setCommentsList((prevComments: any) => {
          // prevent duplicates
          const isDuplicate = prevComments.some(
            (c: any) => c.id === newComment.id,
          );
          if (isDuplicate) {
            return prevComments;
          }
          // Mark as processed and add to list
          processedCommentIdsRef.current.add(newComment.id);
          return [...prevComments, newComment];
        });

        // Increment count for new comment
        setCommentsCount((prevCount) => prevCount + 1);
        if (!newComment.parentId && openThreadPath.length === 0) {
          requestAnimationFrame(() => {
            const el = commentsScrollRef.current;
            if (!el) return;
            el.scrollTo({
              top: el.scrollHeight,
              behavior: "smooth",
            });
          });
        }
      },
      [openThreadPath.length],
    ),
  );

  const isInitialLoadRef = useRef(true);
  const postIdRef = useRef<string | undefined>(postData?.id);

  // update hasMore and sync comments list from API
  useEffect(() => {
    if (!commentsData?.getPostComments) return;

    // Reset if postId changed
    if (postIdRef.current !== postData?.id) {
      isInitialLoadRef.current = true;
      postIdRef.current = postData?.id;
      processedCommentIdsRef.current.clear();
      setCommentsList([]);
    }

    const nextCursor = commentsData.getPostComments.nextCursor ?? null;
    setHasMore(Boolean(commentsData.getPostComments.hasMore));

    // Only replace commentsList on initial load
    // For pagination, Apollo's updateQuery handles merging in the cache
    if (isInitialLoadRef.current && commentsData.getPostComments.comments) {
      setCommentsList(commentsData.getPostComments.comments);
      setCommentsCount(postData?.commentsCount ?? 0);
      // Track all comment IDs from API to prevent double counting
      commentsData.getPostComments.comments.forEach((comment: Comment) => {
        processedCommentIdsRef.current.add(comment.id);
      });
      isInitialLoadRef.current = false;
    } else if (commentsData.getPostComments.comments) {
      // For pagination, Apollo cache already has merged comments via updateQuery
      // Just sync the state with the cache (which has all comments merged)
      const cacheComments = commentsData.getPostComments.comments;
      setCommentsList((prev) => {
        // Merge: keep subscription comments that aren't in cache, add cache comments
        const subscriptionOnly = prev.filter(
          (localComment) =>
            !cacheComments.some(
              (cacheComment: Comment) => cacheComment.id === localComment.id,
            ),
        );
        return [...cacheComments, ...subscriptionOnly];
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commentsData]);

  // Use commentsList for rendering (includes both API and subscription comments)
  const allComments = commentsList;

  // -----------------------------
  // ✅ Infinite scroll for comments
  // -----------------------------
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // stable loadMoreComments using useCallback so scroll handler can call it safely
  const loadMoreComments = useCallback(async () => {
    const nextCursor = commentsData?.getPostComments?.nextCursor;
    if (!nextCursor || !hasMore || isFetchingMore) {
      return;
    }

    setIsFetchingMore(true);

    try {
      await fetchMore({
        variables: {
          postId: postData?.id!,
          cursor: nextCursor,
          limit: 10,
        },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (!fetchMoreResult) return prev;

          const newComments = fetchMoreResult.getPostComments.comments.filter(
            (c) => !prev.getPostComments.comments.some((p) => p.id === c.id),
          );

          return {
            getPostComments: {
              ...fetchMoreResult.getPostComments,
              comments: [...prev.getPostComments.comments, ...newComments],
            },
          };
        },
      });
    } catch (err) {
      console.error("❌ Failed to load more comments:", err);
    } finally {
      setIsFetchingMore(false);
    }
  }, [
    commentsData?.getPostComments?.nextCursor,
    hasMore,
    isFetchingMore,
    fetchMore,
    postData?.id,
  ]);

  // Pagination trigger near bottom:
  // supports whichever container scrolls (comments container, parent scroll pane, or window).
  useEffect(() => {
    const commentsContainer = commentsScrollRef.current;
    const parentContainer = scrollContainerRef.current;

    let isThrottled = false;

    const triggerLoadMore = () => {
      if (
        isThrottled ||
        isFetchingMore ||
        !hasMore ||
        openThreadPath.length > 0
      )
        return;
      isThrottled = true;
      void loadMoreComments();
      setTimeout(() => {
        isThrottled = false;
      }, 800);
    };

    const handleElementScroll = (el: HTMLElement | null) => {
      if (!el) return;
      const { scrollTop, scrollHeight, clientHeight } = el;
      if (scrollHeight - scrollTop - clientHeight < 300) {
        triggerLoadMore();
      }
    };

    const onCommentsScroll = () => handleElementScroll(commentsContainer);
    const onParentScroll = () => handleElementScroll(parentContainer);

    const onWindowScroll = () => {
      const scrollTop =
        window.scrollY || document.documentElement.scrollTop || 0;
      const viewport = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - (scrollTop + viewport) < 500) {
        triggerLoadMore();
      }
    };

    commentsContainer?.addEventListener("scroll", onCommentsScroll);
    parentContainer?.addEventListener("scroll", onParentScroll);
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => {
      commentsContainer?.removeEventListener("scroll", onCommentsScroll);
      parentContainer?.removeEventListener("scroll", onParentScroll);
      window.removeEventListener("scroll", onWindowScroll);
    };
  }, [hasMore, isFetchingMore, loadMoreComments, openThreadPath.length]);

  // Additional robust trigger: observe a sentinel at the end of list view.
  useEffect(() => {
    if (openThreadPath.length > 0) return;
    const target = loadMoreSentinelRef.current;
    if (!target) return;

    let isThrottled = false;
    const tryLoadMore = () => {
      if (isThrottled || isFetchingMore || !hasMore) return;
      isThrottled = true;
      void loadMoreComments();
      setTimeout(() => {
        isThrottled = false;
      }, 800);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          tryLoadMore();
        }
      },
      {
        root: null,
        rootMargin: "500px 0px 500px 0px",
        threshold: 0.01,
      },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [
    openThreadPath.length,
    hasMore,
    isFetchingMore,
    loadMoreComments,
    allComments.length,
  ]);

  // -----------------------------
  // ✅ Like handler
  // -----------------------------
  const handleLikeClick = async (id?: string) => {
    if (!id || likeLoading) return;
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    try {
      await toggleLikePost({ variables: { postId: id } });
    } catch (error) {
      setLiked(!nextLiked);
      setLikesCount((prev) => (!nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    }
  };

  // -----------------------------
  // ✅ Like subscription updates
  // -----------------------------
  const { data: subscriptionData } = useSubscription<PostLikedData>(
    POST_LIKED_SUBSCRIPTION,
    { variables: { postId: postData?.id } },
  );
  useEffect(() => {
    if (subscriptionData?.postLikeToggled) {
      setLikesCount(subscriptionData.postLikeToggled.likeCount);
    }
  }, [subscriptionData]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const postUrl = `https://hostyai.com/status/${postData?.slug}`;
  let imageUrl = "/default-thumbnail.png";
  if (postData?.images?.[0]) {
    const img = postData?.images[0];
    // Handle image as string URL or { url: string } object or type Image
    if (typeof img === "string") {
      imageUrl = getImageUrl(img);
    } else if (typeof img === "object" && img !== null && "url" in img) {
      imageUrl = getImageUrl((img as any).url);
    } else {
      // fallback: if getImageUrl can receive the type, try it
      try {
        imageUrl = getImageUrl(img as any);
      } catch {
        imageUrl = "/default-thumbnail.png";
      }
    }
  }

  // ✅ Handle Save Post
  const handleSavePost = async (postId: string) => {
    if (!user?.profile) {
      setShowLoginModal(true);
      return;
    }

    try {
      const { data } = await savePost({ variables: { postId } });

      if (data?.savePost?.success) {
        setSavedPost("Added to your list");
        setToastVisible(true); // or show custom toast for saving
        setMenuOpen(false);
      }
    } catch (error) {
      console.error("Error saving post:", error);
    }
  };

  const handleFollowUser = async (id: string) => {
    try {
      const { data } = await followUser({
        variables: { targetId: id, targetType: "USER" as EntityType },
      });
      if (data?.toggleFollow) {
        // Update follow state based on response
        setIsFollowingAuthor(data.toggleFollow.isFollowing);
      }
    } catch (error) {
      console.error("Failed to follow user:", error);
    }
  };

  // Handle Menu Click
  const handleMenuClick = async (action: string, id: string) => {
    // Don't close modal for follow action, close for all others
    if (action !== "follow") {
      setMenuOpen(false);
    }

    if (action === "remove") {
      if (!user?.profile) {
        setShowLoginModal(true);
        return;
      }

      try {
        const { data } = await deletePost({
          variables: { postId: id },
        });

        if (data?.deletePost?.success) {
          // ✅ Show toast
          setToastVisible(true);
          router.back();
        }
      } catch (error) {
        console.error("Failed to delete post:", error);
      }
      return;
    }

    if (action === "report") {
      setPostIdForReport(id);
      setReportModalOpen(true);
      return;
    }

    if (action === "notInterested") {
      if (!user?.profile) {
        setShowLoginModal(true);
        return;
      }

      try {
        const { data } = await notInterestedPost({
          variables: { postId: id },
        });
        console.log(data, "data");
        if (data?.notInterestedPost?.success) {
          router.back(); // ✅ instantly remove post from frontend
        }
      } catch (error) {
        console.error("Failed to mark post as not interested:", error);
      }

      return;
    }

    if (action === "follow") {
      await handleFollowUser(id);
      // Modal stays open for follow action (already handled above)
    }
  };

  // ✅ Report Post Mutation
  const [
    reportPost,
    {
      data: repostPostData,
      loading: repostPostLoading,
      error: reportPosterror,
    },
  ] = useMutation<ReportPostResponse, ReportPostVariables>(
    REPORT_POST_MUTATION,
  );

  // Get Report data - always call hook, but skip when modal is closed
  const {
    data: reportData,
    loading: reportLoading,
    error: reportError,
  } = useQuery<GetReportData, GetReportDataVars>(GET_REPORT_DATA_QUERY, {
    variables: {
      entityType: ReportEntityType.POST, // ✅ Pass POST as entityType
    },
    skip: !reportModalOpen,
  });

  useEffect(() => {
    const setHeight = () => {
      document.documentElement.style.setProperty(
        "--vh",
        `${window.innerHeight * 0.01}px`
      );
    };

    setHeight();
    window.addEventListener("resize", setHeight);

    return () => window.removeEventListener("resize", setHeight);
  }, []);

  // Handle loading and error states
  if (isLoading) {
    return (
      <div className="w-full min-h-screen px-2 md:px-4 py-3 md:py-4">
        <div className="max-w-3xl mx-auto space-y-3">
          <PostSkeleton />
          <div className="bg-white rounded-xl p-4 space-y-3 animate-pulse">
            <div className="h-3 w-40 rounded bg-gray-200" />
            <div className="h-3 w-56 rounded bg-gray-200" />
            <div className="h-24 w-full rounded bg-gray-100" />
          </div>
          <div className="bg-white rounded-xl p-4 space-y-3 animate-pulse">
            <div className="h-3 w-32 rounded bg-gray-200" />
            <div className="h-3 w-48 rounded bg-gray-200" />
            <div className="h-20 w-full rounded bg-gray-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center gap-4">
        <CommonError
          title="This Content is no longer available"
          message={"Please try again later are explore other content"}
          showBackButton={true}
        />
      </div>
    );
  }

  if (!postData) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500">Post not found</p>
        <button
          onClick={() => router.push("/", { scroll: false })}
          className="px-4 py-2 bg-[#3F51B5] text-white rounded-lg"
        >
          Go Back
        </button>
      </div>
    );
  }

  // Render
  return (
    <>
      {/* Head Tags for copy link and share in whatsapp  */}
      <Head>
        <title>
          {postData?.author?.name} posted: {postData?.content?.slice(0, 50)}
        </title>
        <meta property="og:type" content="article" />
        <meta
          property="og:title"
          content={`${postData?.author?.name} posted:`}
        />
        <meta
          property="og:description"
          content={postData?.content?.slice(0, 150)}
        />
        <meta property="og:image" content={imageUrl} />
        <meta property="og:url" content={postUrl} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="twitter:title"
          content={`${postData?.author?.name} posted:`}
        />
        <meta
          name="twitter:description"
          content={postData?.content?.slice(0, 150)}
        />
        <meta name="twitter:image" content={imageUrl} />
      </Head>

      {/* Single post detail section start */}
      <div
        className="relative flex w-full flex-col md:h-auto md:min-h-full"
        style={{
          height: `calc(var(--vh, 1vh) * 100 - ${isIOS ? "2rem" : "6.1rem"})`,
        }}
        ref={modalRef}
      >
        <div
          ref={scrollContainerRef}
          className="flex flex-col pt-3 mt-0 md:mt-2 pb-2 md:pb-4 md:pt-2 px-2 md:px-4"
        >

          {/*  post section start */}
          <div className="flex-shrink-0 pb-2 md:pb-3">
            {/* Author + post content (same as before) */}
            <div className="flex items-center gap-1 w-full -ml-1">
              <IoIosArrowBack
                onClick={(e: any) => {
                  e?.stopPropagation?.();
                  if (typeof window !== "undefined" && window.history.length > 1) {
                    router.back();
                  } else {
                    router.push("/", { scroll: false });
                  }
                }}
                className="cursor-pointer text-[#1C1C1C]"
                size={20}
              />
              <PostCardHeader
                author={postData?.author as Author}
                // location={postData?.location}
                isNested={isNested}
                postedFor={postData?.postedFor}
              />
              <div className="w-full">
                <PostCardHeaderRight
                  author={postData?.author as Author}
                  location={postData?.location}
                  isNested={isNested}
                  postedFor={postData?.postedFor}
                  createdAt={postData?.createdAt ?? ""}
                  setMenuOpen={() => setMenuOpen(true)}
                  processingBadge={null}
                />
              </div>
              {/* Dropdown Menu */}
              {menuOpen && (
                <div
                  ref={menuRef}
                  className="absolute right-0 mt-14  w-72 bg-white shadow-md rounded-lg border border-gray-200 z-50"
                >
                  {user?.profile?.id === postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditPostData(postData as unknown as SinglePostType);
                        setEditModalOpen(true);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 border-b border-b-gray-300 "
                    >
                      <MenuEditIcon />
                      Edit
                    </button>
                  )}
                  {user?.profile?.id === postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuClick("turnOffNotifications", postData?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuNotificationIcon width={20} height={20} />
                      Turn off notifications for this post
                    </button>
                  )}
                  {user?.profile?.id !== postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuClick("follow", postData?.author?.id);
                      }}
                      className={`${
                        postData?.canFollow === false ? "hidden" : ""
                      } flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300`}
                    >
                      {/* <MenuFollowUserIcon /> */}
                      <div />
                      <div className={`flex items-center gap-1`}>
                        {isFollowingAuthor ? "Unfollow" : "Follow"}
                        {
                          <span className=" font-medium cursor-pointer">
                            @{postData?.author?.username}
                          </span>
                        }
                      </div>
                    </button>
                  )}
                  {user?.profile?.id !== postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuClick("notInterested", postData?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuNotInterestedIcon />
                      Not interested
                    </button>
                  )}
                  {user?.profile?.id === postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuClick("remove", postData?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuDeleteIcon />
                      Move to Bin
                    </button>
                  )}
                  {user?.profile?.id !== postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuClick("report", postData?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuReportIcon />
                      Report
                    </button>
                  )}
                  {user?.profile?.id !== postData?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSavePost(postData?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuSavedIcon width={18} height={18} color="#6a7282" />
                      Save post
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="relative min-w-0 mt-3">
              {!detailBodyFullyExpanded && (
                <div
                  ref={detailBodyMeasureRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 -z-[1] w-full select-none text-sm whitespace-pre-line break-words text-gray-700"
                  style={{
                    visibility: "hidden",
                    height: "auto",
                    overflow: "visible",
                  }}
                >
                  {postBodyFragments}
                </div>
              )}
              <div
                ref={detailBodyRef}
                className="text-sm text-gray-700 whitespace-pre-line break-words"
                style={
                  !detailBodyFullyExpanded
                    ? {
                        display: "-webkit-box",
                        WebkitBoxOrient: "vertical",
                        WebkitLineClamp: detailBodyLines,
                        overflow: "hidden",
                      }
                    : undefined
                }
              >
                {postBodyFragments}
              </div>
              {showDetailBodyMore && (
                <button
                  type="button"
                  className="mt-1 text-sm font-medium text-btnColor hover:underline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDetailBodyLines((n) => n + DETAIL_POST_BODY_LINES_STEP);
                  }}
                >
                  See more...
                </button>
              )}
              {detailBodyFullyExpanded &&
                detailBodyLines > DETAIL_POST_BODY_LINES_INITIAL && (
                  <button
                    type="button"
                    className="mt-1 text-sm font-medium text-btnColor hover:underline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDetailBodyFullyExpanded(false);
                      setDetailBodyLines(DETAIL_POST_BODY_LINES_INITIAL);
                    }}
                  >
                    See less...
                  </button>
                )}
            </div>

            {/* images: show repost's own images when present (then originalPost below if repost) */}
            {!isNested && (postData?.images?.length ?? 0) > 0 && (
              <div className="rounded-xl overflow-hidden mt-2">
                <PostImagesGrid
                  images={postData?.images ?? []}
                  postUsername={postData?.author?.username}
                  slug={postData?.slug}
                />
              </div>
            )}

            {postData?.originalPost && (
              <div
                className={`relative border border-gray-200 p-2 rounded-md mt-2 overflow-hidden ${
                  openRepostPost
                    ? ""
                    : postData?.originalPost?.images?.length > 0
                      ? "h-50"
                      : "h-24"
                }`}
              >
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(
                      `/status/${postData?.originalPost?.slug}`,
                    );
                  }}
                >
                  <PostCard
                    post={
                      {
                        ...postData.originalPost,
                        liked: postData.originalPost.liked ?? false,
                        likesCount: postData.originalPost.likesCount ?? 0,
                        commentsCount: postData.originalPost.commentsCount ?? 0,
                        repostsCount: postData.originalPost.repostsCount ?? 0,
                        originalPostUnavailable:
                          postData.originalPostUnavailable,
                        originalPostUnavailableMessage:
                          postData.originalPostUnavailableMessage,
                      } as unknown as Post
                    }
                    isNested={true}
                  />
                </div>
                {postData?.originalPost?.images?.length > 0 && (
                  <div
                    className={`${
                      openRepostPost
                        ? "w-full max-w-full ml-0 mt-2"
                        : "h-[110px] absolute left-12 w-[calc(100%-3rem)] max-w-[calc(100%-3rem)]"
                    } overflow-hidden`}
                  >
                    <PostImagesGrid
                      images={postData.originalPost.images}
                      postUsername={postData.originalPost?.author?.username}
                      slug={postData.originalPost?.slug}
                    />
                  </div>
                )}
                <div
                  className="absolute bottom-0 left-5 text-xl font-bold text-btnColor pl-1 cursor-pointer z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!user?.profile) {
                      setShowLoginModal(true);
                      return;
                    }
                    setOpenRepostPost(!openRepostPost);
                  }}
                >
                  ...
                </div>
              </div>
            )}
            {postData?.originalPostUnavailable &&
              postData?.originalPostUnavailableMessage && (
                <OriginalContentUnavailable
                  title={postData?.originalPostUnavailableMessage ?? ""}
                />
              )}

            <div className="flex items-center justify-between text-gray-500 text-sm mt-4 pb-1 border-b border-[#C6C6C6]">
              {/* <div className="flex items-center gap-2 cursor-pointer">
                <FiThumbsUp
                  size={20}
                  className={`${liked ? "text-[#3F51B5] fill-current" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!user?.profile) {
                      setShowLoginModal(true);
                      return;
                    }
                    if (postData) handleLikeClick(postData.id);
                  }}
                />
                <span className="text-xs md:text-sm leading-none">
                  {formatCount(likesCount ?? 0)}
                </span>
              </div> */}
              <div className="flex items-center gap-2 cursor-pointer">
                {liked ? (
                  <div
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (postData) handleLikeClick(postData.id);
                    }}
                  >
                    <span className="md:hidden">
                      <LikeGrayIcon color="#3F51B5" width={24} height={24} />
                    </span>
                    <span className="hidden md:inline">
                      <LikeGrayIcon color="#3F51B5" width={26} height={26} />
                    </span>
                  </div>
                ) : (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!user?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      if (postData) handleLikeClick(postData.id);
                    }}
                  >
                    <span className="md:hidden">
                      <LikeGrayIcon color="#8E8E8E" width={24} height={24} />
                    </span>
                    <span className="hidden md:inline">
                      <LikeGrayIcon color="#8E8E8E" width={26} height={26} />
                    </span>
                  </div>
                )}

                <span
                  role="button"
                  tabIndex={0}
                  className={`${user?.profile ? "hover:underline" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!user?.profile) {
                      setShowLoginModal(true);
                      setLikesModalOpen(false);
                      return;
                    }
                    setLikesModalOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (!user?.profile) {
                        setShowLoginModal(true);
                        setLikesModalOpen(false);
                        return;
                      }
                      setLikesModalOpen(true);
                    }
                  }}
                >
                  {formatCount(likesCount ?? 0)}
                </span>
              </div>

              <div
                className={`flex items-center gap-2 relative group ${
                  !user?.profile
                    ? "cursor-pointer"
                    : user?.profile?.verifiedBadge
                      ? "cursor-pointer"
                      : "cursor-default"
                }`}
                title={
                  isTouchUI && user?.profile && !user?.profile?.verifiedBadge
                    ? "Verification is required"
                    : undefined
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (!user?.profile) {
                    setShowLoginModal(true);
                    return;
                  } else if (
                    user?.profile &&
                    "identityVerificationStatus" in user.profile &&
                    (
                      user.profile as {
                        identityVerificationStatus?: string;
                      }
                    )?.identityVerificationStatus ===
                      identityVerification.PENDING_IDENTITY_VERIFICATION
                  ) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  }
                  if (!user?.profile?.verifiedBadge) {
                    return;
                  }
                  setRepostModalOpen(!repostModalOpen);
                }}
              >
                <span className="md:hidden">
                  <RepostGraySvg2 color="#8E8E8E" width={20} height={20} />
                </span>
                <span className="hidden md:inline">
                  <RepostGraySvg2 color="#8E8E8E" width={22} height={22} />
                </span>
                <span className="text-xs md:text-sm leading-none">
                  {repostCount}
                </span>
                {user?.profile && !user?.profile?.verifiedBadge && (
                  <div
                    className="absolute top-full mt-2 left-1/2 -translate-x-1/2
                    bg-gray-800 text-white text-xs rounded-md px-2 py-1
                    opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-200
                    whitespace-nowrap z-50"
                  >
                    Verification is required
                  </div>
                )}
                {/* {repostModalOpen && (
                  <div className="absolute z-50 right-0 -mt-20 bg-white shadow-lg rounded-xl border border-[#C6C6C6] p-2">
                    <button className="flex items-center gap-2 p-2 rounded-md hover:bg-gray-100 w-full text-left text-[#3F51B5]">
                      <RepostGraySvg color="black" />
                      <span className="text-black">Repost</span>
                    </button>
                  </div>
                )} */}
              </div>

              {/* <div className="flex items-center  gap-2 cursor-pointer">
                <TbMessageDots size={24} />
                <span>{formatCount(commentsCount)}</span>
              </div> */}

              <div
                className={`flex items-center gap-2 relative group ${
                  !user?.profile
                    ? "cursor-pointer"
                    : user?.profile?.verifiedBadge
                      ? "cursor-pointer"
                      : "cursor-default"
                }`}
                title={
                  isTouchUI && user?.profile && !user?.profile?.verifiedBadge
                    ? "Verification is required"
                    : undefined
                }
                onClick={(e) => {
                  e.stopPropagation();

                  if (!user?.profile) {
                    setShowLoginModal(true);
                  } else if (
                    user?.profile &&
                    "identityVerificationStatus" in user.profile &&
                    (
                      user.profile as {
                        identityVerificationStatus?: string;
                      }
                    )?.identityVerificationStatus ===
                      identityVerification.PENDING_IDENTITY_VERIFICATION
                  ) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  } else if (!user?.profile?.verifiedBadge) {
                    // Disabled when verifiedBadge is false
                    return;
                  }
                  // else {
                  //   setCommentModalOpen(!commentModalOpen);
                  // }
                }}
              >
                {/* <TbMessageDots size={24} /> */}
                <span className="md:hidden">
                  <MenuMessageIcon2 color="#8E8E8E" width={20} height={20} />
                </span>
                <span className="hidden md:inline">
                  <MenuMessageIcon2 color="#8E8E8E" width={22} height={22} />
                </span>
                <span className="text-xs md:text-sm leading-none">
                  {formatCount(commentsCount)}
                </span>
                {user?.profile && !user?.profile?.verifiedBadge && (
                  <div
                    className="absolute top-full mt-2 left-1/2 -translate-x-1/2
                    bg-gray-800 text-white text-xs rounded-md px-2 py-1
                    opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-200
                    whitespace-nowrap z-50"
                  >
                    Verification is required
                  </div>
                )}
              </div>

              <div
                className="relative flex items-center gap-2 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!postData?.slug) return;
                  const url = `${window.location.origin}/status/${postData.slug}`;
                  const raw = (
                    postData?.content ||
                    postData?.originalPost?.content ||
                    ""
                  ).trim();
                  const text =
                    raw.length > 0
                      ? raw.length > 140
                        ? `${raw.slice(0, 140)}…`
                        : raw
                      : "";
                  window.dispatchEvent(
                    new CustomEvent("OPEN_EXTERNAL_SHARE_MODAL", {
                      detail: { url, text },
                    }),
                  );
                }}
              >
                <span className="md:hidden">
                  <ShareUpdatedNewIcon2 color="#8E8E8E" width={20} height={20} />
                </span>
                <span className="hidden md:inline">
                  <ShareUpdatedNewIcon2 color="#8E8E8E" width={22} height={22} />
                </span>
                <span className="text-xs md:text-sm leading-none">
                  {postData?.shareCount}
                </span>
              </div>
            </div>
          </div>
          {/*  post section end */}

          {/* Comment section start */}



          <div
            ref={commentsScrollRef}
            className="overflow-x-hidden"
          >
            <div className="">
              {openThreadPath.length > 0 ? (
                /* Thread view: profile icons at top, current parent, only its replies (others hidden) */
                <>
                  <div className="">
                    {/* Profile icons at top: full path (parent, then child when opened) — click opens that level */}
                    <div className="mb-3 flex items-center -space-x-2">
                      {openThreadPath.map((c, i) => {
                        const author =
                          "authorUser" in c
                            ? c.authorUser
                            : (c as Comment).authorUser;
                        const name = author?.name;
                        const img = author?.profileImage;
                        const first = name?.charAt(0)?.toUpperCase() ?? "?";
                        const targetPath =
                          openThreadPath.length === 1 && i === 0
                            ? [] /* back to list */
                            : openThreadPath.slice(0, i + 1);
                        return (
                          <button
                            key={`${c.id}-${i}`}
                            type="button"
                            onClick={() => setOpenThreadPath(targetPath)}
                            className="relative rounded-full border-2 border-white bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-[#3F51B5]/30"
                            style={{ zIndex: openThreadPath.length - i }}
                          >
                            {img ? (
                              <Image
                                src={getImageUrl(img)}
                                alt={name ?? ""}
                                width={30}
                                height={30}
                                unoptimized
                                className="h-7 w-7 rounded-full object-cover md:h-[30px] md:w-[30px] flex-shrink-0"
                              />
                            ) : (
                              <TextShowOnProfile
                                firstLetter={first}
                                className="rounded-full bg-btnColor h-7 w-7 md:h-[30px] md:w-[30px] text-[10px]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {/* Parent comment block hidden when depth > 1; parent profile stays in top row only */}
                    {/* Current parent comment */}
                    <div className="mb-2">
                      <CommentCard
                        comment={currentThreadParent!}
                        postId={postData?.id!}
                        post={postData}
                        depth={0}
                        isHighlighted={highlightedCommentId === currentThreadParent?.id}
                        hideRepliesInline
                        hideReplyAction
                        replyCountOverride={threadReplies.length}
                        onOpenThread={(_c, newReply) => {
                          // ✅ Parent card is already the current thread — just capture
                          // the optimistic reply; don't push to openThreadPath again.
                          if (newReply) setOptimisticThreadReply(newReply);
                        }}
                        onDeleteComment={(id, parentId) =>
                          handleDeleteComment(id, parentId)
                        }
                        onRepliesLoaded={handleRepliesLoaded}
                        onReplyClick={highlightAndRevealComment}
                      />
                    </div>
                    {/* Only this parent's replies (others hidden) */}
                    <div className="space-y-0 ">
                      {threadReplies.map((reply) => (
                        <CommentCard
                          key={reply.id}
                          comment={reply}
                          postId={postData?.id!}
                          post={postData}
                          depth={1}
                          isHighlighted={highlightedCommentId === reply.id}
                          hideRepliesInline
                          // ✅ No replyOnlyIncrementCount here: when user replies to a
                          // depth-1 card, handleReplySubmit posts the reply and then
                          // onOpenThread navigates deeper so the user sees their new reply.
                          onOpenThread={(replyComment, optimisticReply) => {
                            if (optimisticReply) setOptimisticThreadReply(optimisticReply);
                            setOpenThreadPath((p) => [...p, replyComment]);
                          }}
                          onDeleteComment={(id, parentId) =>
                            handleDeleteComment(id, parentId)
                          }
                          onRepliesLoaded={handleRepliesLoaded}
                          onReplyClick={highlightAndRevealComment}
                          parentCommentAuthorId={
                            currentThreadParent &&
                            "authorUser" in currentThreadParent
                              ? (currentThreadParent as Comment).authorUser?.id
                              : null
                          }
                        />
                      ))}
                      <div ref={threadRepliesEndRef} />
                    </div>
                  </div>
                </>
              ) : (
                /* List view: only parent comments; click "X replies" to open thread */
                <>
                  {allComments?.map((comment) => (
                    <CommentCard
                      key={comment.id}
                      comment={comment}
                      postId={postData?.id!}
                      post={postData}
                      isHighlighted={highlightedCommentId === comment.id}
                      onDeleteComment={(id, parentId) =>
                        handleDeleteComment(id, parentId)
                      }
                      onRepliesLoaded={handleRepliesLoaded}
                      hideRepliesInline
                      onOpenThread={(c, optimisticReply) => {
                        if (optimisticReply) setOptimisticThreadReply(optimisticReply);
                        setOpenThreadPath([c]);
                        setComposerReplyTarget(null);
                        setHighlightedCommentId(null);
                        setIsComposerReplyInputFocused(false);
                      }}
                      onReplyingChange={(open) => setIsAnyCommentReplyOpen(open)}
                      onReplyClick={highlightAndRevealComment}
                    />
                  ))}
                  <div ref={loadMoreSentinelRef} className="h-px w-full  " />

                  {isFetchingMore && (
                    <div className="flex items-center justify-center py-4 mt-3">
                      <div
                        role="status"
                        className="flex items-center justify-center"
                      >
                        <svg
                          aria-hidden="true"
                          className="w-6 h-6 text-neutral-tertiary animate-spin fill-brand"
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
                        <span className="sr-only">
                          Loading more comments...
                        </span>
                      </div>
                    </div>
                  )}
                  {/* {!hasMore && allComments.length > 0 && (
                    <p className="text-center text-gray-400 text-sm mt-3">
                      No more comments
                    </p>
                  )} */}
                </>
              )}
            </div>
          </div>
          {/* Comment section end */}
          {/* Keep last thread/list comment visible above fixed composer */}
          {user?.profile?.verifiedBadge &&
            postData?.id &&
            !isAnyCommentReplyOpen && <div className="h-24 md:h-24" />}

          {/* List view: sticky composer at bottom (Facebook-like) */}
          <div
            className="fixed z-40 bottom-[38px] md:bottom-0"
            style={
              composerBounds
                ? { left: composerBounds.left, width: composerBounds.width }
                : { left: 0, right: 0 }
            }
          >
            {user?.profile &&
              postData?.id &&
              !isAnyCommentReplyOpen && (
                <div
                  ref={composerContainerRef}
                  className="mt-2 w-full px-1 md:px-2 bg-white"
                  onFocusCapture={(e) => {
                    if (e.target instanceof HTMLTextAreaElement) {
                      setIsComposerReplyInputFocused(true);
                    }
                  }}
                  onBlurCapture={() => {
                    requestAnimationFrame(() => {
                      const active = document.activeElement;
                      const stillInsideComposer =
                        composerContainerRef.current?.contains(active) ?? false;
                      if (!stillInsideComposer) {
                        setIsComposerReplyInputFocused(false);
                        setHighlightedCommentId(null);
                      }
                    });
                  }}
                >
                  {hasExplicitReplyTarget && activeReplyLabel && (
                    <div className="mb-1 text-xs text-gray-600">
                      Replying to {activeReplyLabel}
                    </div>
                  )}
                  {user?.profile?.verifiedBadge && (
                    <ReplyBox
                      variant="facebook"
                      postId={postData.id}
                      parentId={activeReplyTarget?.id ?? undefined}
                      authorName={activeReplyLabel}
                      onPosted={async (newComment) => {
                        if (newComment?.id) {
                          const alreadyProcessed = processedCommentIdsRef.current.has(
                            newComment.id,
                          );
                          if (!alreadyProcessed) {
                            processedCommentIdsRef.current.add(newComment.id);
                            setCommentsCount((prev) => prev + 1);
                          }

                          // In root list view, append the freshly posted root comment immediately.
                          if (!newComment.parentId && openThreadPath.length === 0) {
                            setCommentsList((prev) =>
                              prev.some((c) => c.id === newComment.id)
                                ? prev
                                : [...prev, newComment],
                            );
                            requestAnimationFrame(() => {
                              const el = commentsScrollRef.current;
                              if (!el) return;
                              el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
                            });
                          } else if (newComment.parentId) {
                            setCommentsList((prev) =>
                              incrementRepliesCountById(prev, newComment.parentId!),
                            );
                            setOpenThreadPath((prev) =>
                              prev.map((node) =>
                                node.id === newComment.parentId
                                  ? {
                                      ...node,
                                      repliesCount: (node.repliesCount ?? 0) + 1,
                                    }
                                  : node,
                              ),
                            );
                          }
                        }

                        if (currentThreadParent?.id) {
                          await refetchThreadReplies?.();
                          requestAnimationFrame(() => {
                            threadRepliesEndRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "end",
                            });
                          });
                        }
                        setComposerReplyTarget(null);
                        setHighlightedCommentId(null);
                        setIsComposerReplyInputFocused(false);
                      }}
                    />
                  )}
                </div>
              )}
          </div>

          {/* Thread view only: fixed reply box at bottom – "Reply to [name]" style (second screenshot) */}
          
          {reportModalOpen && (
            <ReportModal
              isOpen={reportModalOpen}
              onClose={() => setReportModalOpen(false)}
              reportData={reportData}
              onSubmit={(reasonId) => {
                reportPost({
                  variables: { postId: postIdForReport, reasonId: reasonId },
                });
              }}
              repostPostData={repostPostData}
              reportPosterror={
                reportPosterror?.message ?? reportPosterror?.message
              }
              entityType={ReportEntityType.POST} // ✅ Pass POST as entityType
            />
          )}
          {showLoginModal && (
            <LoginModal
              showLoginModal={showLoginModal}
              setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
            />
          )}
        </div>
        <Modal
          isOpen={repostModalOpen}
          onClose={() => setRepostModalOpen(false)}
          closeOnOverlayClick={false}
        >
          <RepostCommentModal
            isOpen={repostModalOpen}
            onClose={() => setRepostModalOpen(false)}
            post={postData}
          // onPostComment={() => console.log("RepostModal")}
          />
        </Modal>
        <Modal
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          closeOnOverlayClick={false}
        >
          <CreatePostContent
            onClose={() => setEditModalOpen(false)}
            editPostData={editPostData as unknown as Post}
          />
        </Modal>
        {postData?.id && (
          <LikesDetailModal
            isOpen={likesModalOpen}
            onClose={() => setLikesModalOpen(false)}
            postId={postData.id}
            likesCount={likesCount}
            onLikeClick={() => handleLikeClick(postData.id)}
          />
        )}
      </div>
    </>
  );
}
