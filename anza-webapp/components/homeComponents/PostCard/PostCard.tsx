"use client";
import {
  Post,
  PostLikedData,
  ToggleLikePostResponse,
  ToggleLikePostVars,
  DeletePostResponse,
  DeletePostVars,
  Author,
  SharePostLinkResponse,
  SharePostLinkVariables,
  FollowUserResponse,
  FollowUserVars,
} from "@/utils/types";
import {
  LikeGrayIcon,
  LinkIcon,
  MenuSavedIcon,
  RepostGraySvg,
  RepostGraySvg2,
  MenuMessageIcon2,
  ShareUpdatedNewIcon2,
  WhatsappIcon,
} from "@/components/icons";
import { TbMessageDots } from "react-icons/tb";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useMutation, useQuery, useSubscription } from "@apollo/client/react";
import {
  TOGGLE_LIKE_POST,
  POST_LIKED_SUBSCRIPTION,
  DELETE_POST_MUTATION,
  GET_REPORT_DATA_QUERY,
  REPORT_POST_MUTATION,
  SAVE_POST_MUTATION,
  NOT_INTERESTED_IN_POST_MUTATION,
  SHARE_POST_LINK_MUTATION,
  FOLLOW_USER,
} from "@/lib/graphql/apis";
import { usePostProcessingSubscriptions } from "@/lib/hooks/usePostProcessingSubscriptions";
import PostImagesGrid from "./PostImages";
import { formatCount } from "@/utils/Helper";
import Modal from "@/components/common/Modal";
import MediaCardUserInfo from "@/components/ProfileComponent/tabsComponent/Media/MediaCardUserInfo";
import RepostCommentModal from "./RepostCommentModal";
import LoginModal from "@/components/common/LoginModal";
import { RootState } from "@/redux/store";
import { showPostAvailableToast } from "@/redux/store/slices/uiToastSlice";
import Toast from "@/components/common/TostComponent";
import ReportModal from "./ReportModal";
import { identityVerification } from "@/utils/enum";
import {
  GetReportData,
  GetReportDataVars,
  NotInterestedPostResponse,
  NotInterestedPostVariables,
  ReportPostResponse,
  ReportPostVariables,
} from "@/utils/reportTypes";
import { EntityType, ReportEntityType } from "@/utils/enum";
import CreatePostContent from "../CreatePostContent";
import {
  MenuDeleteIcon,
  MenuEditIcon,
  MenuNotInterestedIcon,
  MenuReportIcon,
  MenuNotificationIcon,
} from "@/components/MenuIcon";
import { SavePostResponse, SavePostVariables } from "@/utils/savedPageTypes";
import { PostCardHeader, PostCardHeaderRight } from "./PostCardHeader";
import OriginalContentUnavailable from "./OriginalContentUnavailable";
import LikesDetailModal from "./LikesDetailModal";
import type { PostImage } from "@/utils/types";

interface PostCardProps {
  post: Post;
  isNested?: boolean;
  openRepost?: boolean;
  from?: string;
  setSearchValue?: (value: string) => void;
  /** When true (e.g. viewing a profile you blocked), only read: no like, comment, repost, share, or menu */
  readOnly?: boolean;
  /**
   * When true (own profile posts/replies only), the author may see the header PROCESSING badge.
   * Home, explore, status detail, and other profiles stay clean.
   */
  showProcessingHeaderBadge?: boolean;
}

/** Split post body for @mentions, #hashtags, and URLs */
const POST_BODY_SPLIT_RE =
  /(@\w+)|(#\w+)|(https?:\/\/[^\s]+)|(www\.[^\s]+)/g;

const FEED_BODY_LINES_INITIAL = 8;
const FEED_BODY_LINES_STEP = 8;

/** Same post id can get new images after edit+Redux merge — resync local media state. */
function fingerprintPostImages(images: PostImage[] | undefined): string {
  if (!images?.length) return "";
  return images
    .map((i) =>
      [
        i.id,
        i.status ?? "",
        i.mediumUrl ?? "",
        i.largeUrl ?? "",
        i.smallUrl ?? "",
        String(i.preview?.length ?? 0),
      ].join(":"),
    )
    .join("|");
}

const PostCard: React.FC<PostCardProps> = ({
  post,
  isNested,
  openRepost,
  from,
  setSearchValue,
  readOnly = false,
  showProcessingHeaderBadge = false,
}) => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [toggleLikePost, { data, loading }] = useMutation<
    ToggleLikePostResponse,
    ToggleLikePostVars
  >(TOGGLE_LIKE_POST);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const router = useRouter();
  const modalRef = useRef<HTMLDivElement>(null);
  const [liked, setLiked] = useState<boolean>(post?.liked ?? false);
  const [likesCount, setLikesCount] = useState<number>(post?.likesCount ?? 0);
  const [repostModalOpen, setRepostModalOpen] = useState<boolean>(false);
  const [commentModalOpen, setCommentModalOpen] = useState<boolean>(false);
  const [newCommentCount, setNewCommentCount] = useState<number>(0); // ✅ Track count of new comments
  const [openRepostPost, setOpenRepostPost] = useState<boolean>(false);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [isDeleted, setIsDeleted] = useState<boolean>(false);
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [postIdForReport, setPostIdForReport] = useState<string>("");
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [editPostData, setEditPostData] = useState<Post | null>(null);
  const [copyToastVisible, setCopyToastVisible] = useState<boolean>(false);
  const [savedPost, setSavedPost] = useState<string>("");
  const [shareLinkSaved, setShareLinkSaved] = useState<string>("");
  const [isFollowingAuthor, setIsFollowingAuthor] = useState<boolean>(
    post?.isFollowing ?? false,
  );
  const [likesModalOpen, setLikesModalOpen] = useState(false);
  const [isTouchUI, setIsTouchUI] = useState(false);

  const [feedContentLines, setFeedContentLines] = useState(
    FEED_BODY_LINES_INITIAL,
  );
  const [feedContentFullyExpanded, setFeedContentFullyExpanded] =
    useState(false);
  const [showFeedLoadMore, setShowFeedLoadMore] = useState(false);
  const feedContentRef = useRef<HTMLDivElement>(null);
  /** Full-height copy for overflow checks (-webkit-line-clamp often makes scrollHeight === clientHeight on the clamped node). */
  const feedContentMeasureRef = useRef<HTMLDivElement>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const isOpenRepost = openRepost ?? openRepostPost;
  const pendingLikeByMeRef = useRef<boolean | null>(null);
  const prevProcessedRef = useRef<boolean | undefined>(post?.processed);
  const [liveProcessed, setLiveProcessed] = useState<boolean | undefined>(
    post?.processed,
  );
  const [liveImages, setLiveImages] = useState<PostImage[] | undefined>(
    post?.images,
  );

  const postMediaSyncKey = fingerprintPostImages(post?.images);

  useEffect(() => {
    setLiveProcessed(post?.processed);
    setLiveImages(post?.images);
    prevProcessedRef.current = post?.processed;
    setFeedContentLines(FEED_BODY_LINES_INITIAL);
    setFeedContentFullyExpanded(false);
    // Do not reset showFeedLoadMore here — it runs after useLayoutEffect and was clearing "See more".
  }, [post?.id, post?.processed, postMediaSyncKey, post?.content]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const touch =
      "ontouchstart" in window ||
      (navigator as any).maxTouchPoints > 0 ||
      (navigator as any).msMaxTouchPoints > 0;
    setIsTouchUI(Boolean(touch));
  }, []);

  const isNestedCollapsed = Boolean(isNested && !isOpenRepost);

  useLayoutEffect(() => {
    if (isNestedCollapsed) return;
    if (feedContentFullyExpanded) {
      setShowFeedLoadMore(false);
      return;
    }
    const clamped = feedContentRef.current;
    const natural = feedContentMeasureRef.current;
    if (!clamped) return;

    const hasOverflow =
      natural != null
        ? natural.scrollHeight > clamped.clientHeight + 2
        : clamped.scrollHeight > clamped.clientHeight + 2;

    setShowFeedLoadMore(hasOverflow);
    if (!hasOverflow) {
      setFeedContentFullyExpanded(true);
    }
  }, [
    post?.content,
    feedContentLines,
    feedContentFullyExpanded,
    isNestedCollapsed,
  ]);

  const renderPostContentFragments = useCallback(() => {
    const safeContent = post?.content || "";
    const parts = safeContent.split(POST_BODY_SPLIT_RE);
    const isUrl = (s: string) =>
      Boolean(s && (s.startsWith("http") || s.startsWith("www.")));
    const hrefForUrl = (s: string) =>
      s.startsWith("http") ? s : `https://${s}`;

    return parts.map((part, index) => {
      if (!part) return null;
      if (part.startsWith("@")) {
        const username = part.slice(1);
        return (
          <Link
            key={index}
            href={`/profile/${username}`}
            scroll={false}
            onClick={(e) => e.stopPropagation()}
            className="text-blue-500 font-medium cursor-pointer hover:underline"
          >
            {part}
          </Link>
        );
      }
      if (part.startsWith("#")) {
        return (
          <span
            key={index}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSearchValue?.("#" + part.slice(1));
            }}
            className="text-blue-500 font-medium cursor-pointer hover:underline"
          >
            {part}
          </span>
        );
      }
      if (isUrl(part)) {
        return (
          <a
            key={index}
            href={hrefForUrl(part)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-blue-500 font-medium cursor-pointer hover:underline hover:text-blue-600"
          >
            {part}
          </a>
        );
      }
      return <span key={index}>{part}</span>;
    });
  }, [post?.content, setSearchValue]);

  // Determine if this post is still being processed (for media placeholders + subscriptions)
  // const hasUnprocessedImages =
  //   (post?.images?.length ?? 0) > 0 &&
  //   post.images.some(
  //     (img) =>
  //       img.status === "PROCESSING" ||
  //       img.status === "PENDING" ||
  //       !(img.mediumUrl || img.largeUrl || img.smallUrl),
  //   );
  const effectiveProcessed = liveProcessed ?? post?.processed;
  const effectiveImages = liveImages ?? post?.images;

  const hasUnprocessedImages =
    (effectiveImages?.length ?? 0) > 0 &&
    (effectiveImages ?? []).some(
      (img) => img.status === "PROCESSING" || img.status === "PENDING",
    );

  const hasImagesWithoutUrls =
    (effectiveImages?.length ?? 0) > 0 &&
    (effectiveImages ?? []).some((img) => {
      const u =
        img.mediumUrl || img.largeUrl || img.smallUrl || img.originalUrl;
      return !u || (typeof u === "string" && u.trim() === "");
    });

  // Keep subscribing until we get post.processed === true (profile pages may start with processed undefined).
  const isUnprocessedPost =
    effectiveProcessed === false ||
    effectiveProcessed == null ||
    hasUnprocessedImages ||
    hasImagesWithoutUrls;

  const isMyPost =
    Boolean(post?.author?.id) && user?.profile?.id === post.author.id;

  const processingPostId =
    post?.id && isUnprocessedPost && isMyPost ? post.id : null;

  usePostProcessingSubscriptions(processingPostId, {
    onMediaProcessed: (args) => {
      if (!args) return;
      setLiveImages((prev) => {
        const base = prev ?? (post?.images ?? []);
        if (!base || base.length === 0) return base;
        const next = [...base];
        next[args.index] = args.image;
        return next;
      });
    },
    onProcessed: (args) => {
      setLiveProcessed(args?.processed);
    },
  });

  const processingBadge = (() => {
    if (effectiveProcessed === true || !(effectiveImages?.length ?? 0)) return null;
    const total = (effectiveImages ?? []).length;
    // const processedCount = post.images.filter(
    //   (img) =>
    //     img.status !== "PROCESSING" &&
    //     img.status !== "PENDING" &&
    //     (img.mediumUrl || img.largeUrl || img.smallUrl),
    // ).length;
    const processedCount = (effectiveImages ?? []).filter(
      (img) => img.status === "PROCESSED",
    ).length;
    if (processedCount >= total) return null;
    if (processedCount === 0) return "PROCESSING";
    return `${processedCount} of ${total} PROCESSED`;
  })();

  const headerProcessingBadge =
    showProcessingHeaderBadge && isMyPost
      ? processingBadge ??
        (effectiveProcessed === false ? "PROCESSING" : null)
      : null;

  // ✅ subscribe to like updates
  const { data: subscriptionData } = useSubscription<PostLikedData>(
    POST_LIKED_SUBSCRIPTION,
    {
      variables: { postId: post?.id },
    },
  );
  // ✅ Not Interested in Post Mutation
  const [notInterestedPost] = useMutation<
    NotInterestedPostResponse,
    NotInterestedPostVariables
  >(NOT_INTERESTED_IN_POST_MUTATION);

  // ✅ Share post link Mutation
  const [sharePostLink] = useMutation<
    SharePostLinkResponse,
    SharePostLinkVariables
  >(SHARE_POST_LINK_MUTATION);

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

  const [deletePost] = useMutation<DeletePostResponse, DeletePostVars>(
    DELETE_POST_MUTATION,
  );

  // ✅ Save Post Mutation
  const [savePost] = useMutation<SavePostResponse, SavePostVariables>(
    SAVE_POST_MUTATION,
  );

  const [followUser] = useMutation<FollowUserResponse, FollowUserVars>(
    FOLLOW_USER,
  );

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
        setToastVisible(true);
        setMenuOpen(false);
      }
    } catch (error: unknown) {
      const apolloError = error as {
        graphQLErrors?: Array<{ message?: string }>;
        message?: string;
      };
      const message =
        apolloError?.graphQLErrors?.[0]?.message ??
        apolloError?.message ??
        "Could not save post";
      setSavedPost(message);
      setToastVisible(true);
      setMenuOpen(false);
    }
  };

  // ✅ update when subscription receives new values; only show "liked" (blue icon) when the toggle was by the current user
  useEffect(() => {
    if (!subscriptionData?.postLikeToggled) return;
    const {
      likeCount,
      liked: subscriptionLiked,
      likedBy,
    } = subscriptionData.postLikeToggled;
    setLikesCount(likeCount);
    if (likedBy === user?.profile?.id) {
      // Don't overwrite with stale "unliked" when we just optimistically liked (first click)
      if (pendingLikeByMeRef.current !== null && !subscriptionLiked) {
        pendingLikeByMeRef.current = null;
        return;
      }
      pendingLikeByMeRef.current = null;
      setLiked(subscriptionLiked);
    }
  }, [subscriptionData, user?.profile?.id]);

  // Text-only posts: no media subscription; show global toast when processed flips.
  useEffect(() => {
    const hadNoMedia = (post?.images?.length ?? 0) === 0;
    if (
      hadNoMedia &&
      prevProcessedRef.current === false &&
      post?.processed === true &&
      post?.slug
    ) {
      dispatch(
        showPostAvailableToast({
          slug: post.slug,
          visibility: post.visibility ?? "PUBLIC",
        }),
      );
    }
    prevProcessedRef.current = post?.processed;
  }, [post?.processed, post?.images?.length, post?.slug, dispatch]);

  // // Get user's timezone dynamically
  // const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // // Convert createdAt (timestamp in string) to relative time in user's timezone
  // const formattedTime = moment
  //   .tz(parseInt(post.createdAt), userTimezone)
  //   .fromNow(); // e.g., "1 hour ago"

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        setIsModalOpen(false);
      }
    }

    if (isModalOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isModalOpen]);

  const handleLikeClick = async (id: string) => {
    if (loading) return;

    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    pendingLikeByMeRef.current = nextLiked;

    try {
      const { data } = await toggleLikePost({ variables: { postId: id } });

      if (data?.toggleLikePost) {
        pendingLikeByMeRef.current = null;
        setLiked(data.toggleLikePost.liked);
        setLikesCount(data.toggleLikePost.likeCount);
      }
    } catch (error) {
      pendingLikeByMeRef.current = null;
      setLiked(!nextLiked);
      setLikesCount((prev) => (!nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    }
  };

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
          setIsDeleted(true);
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

        if (data?.notInterestedPost?.success) {
          setIsDeleted(true); // ✅ instantly remove post from frontend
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

  // Get Report data - always call hook, but skip when modal is closed
  const {
    data: reportData,
    loading: reportLoading,
    error,
  } = useQuery<GetReportData, GetReportDataVars>(GET_REPORT_DATA_QUERY, {
    variables: {
      entityType: ReportEntityType.POST, // ✅ Pass POST as entityType
    },
    skip: !reportModalOpen,
  });

  const getFullShareUrl = (path: string) => {
    // remove leading slash if exists
    const cleanPath = path.startsWith("/") ? path.slice(1) : path;

    // insert /status after username
    // NajibMian/s/...  →  NajibMian/status/s/...
    const finalPath = cleanPath.replace(/^([^/]+)\/s\//, "$1/status/s/");

    return `${window.location.origin}/${finalPath}`;
  };

  const handleShareToWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!shareLinkSaved) return;

    const fullUrl = getFullShareUrl(shareLinkSaved);
    console.log("fullUrl", fullUrl);

    // Production-style share: keep it short (WhatsApp previews the link anyway).
    const authorName = post?.author?.name || "Someone";
    const text = `${authorName} shared a post\n${fullUrl}`;

    const encodedText = encodeURIComponent(text);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;

    window.open(whatsappUrl, "_blank");
    setIsModalOpen(false);
  };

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

  const handleShare = async (id: string) => {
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

  return (
    <div>
      {!isDeleted && ( // ⬅️ Hide post when deleted
        <div key={post?.id} ref={modalRef}>
          <div
            role="button"
            tabIndex={0}
            onClick={(e) => {
              if (readOnly) return;
              const target = e.target as HTMLElement;
              if (target.closest("a")) return;
              if (target.closest("button")) return;
              const scrollEl = document.querySelector(
                "[data-home-feed-scroll]",
              );
              if (scrollEl) {
                sessionStorage.setItem(
                  "homeFeedScrollTop",
                  String((scrollEl as HTMLElement).scrollTop),
                );
              }
              sessionStorage.setItem("skipHomeRefresh", "1");
              router.push(`/status/${post?.slug}`);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              if (readOnly) return;
              const target = e.target as HTMLElement;
              if (target.closest("a")) return;
              if (target.closest("button")) return;
              if (target.closest("textarea")) return;
              if (target.closest("input:not([type='hidden'])")) return;
              if (target.closest('[contenteditable="true"]')) return;
              e.preventDefault();
              const scrollEl = document.querySelector(
                "[data-home-feed-scroll]",
              );
              if (scrollEl) {
                sessionStorage.setItem(
                  "homeFeedScrollTop",
                  String((scrollEl as HTMLElement).scrollTop),
                );
              }
              sessionStorage.setItem("skipHomeRefresh", "1");
              router.push(`/status/${post?.slug}`);
            }}
            className={`flex gap-2  pb-3  ${isNested ? "" : from ? "" : "border-b border-gray-200"
              } cursor-pointer block`}
          >
            {/* Profile Image */}

            {/* Main Content */}
            <div className="flex flex-col w-full min-w-0 relative">
              {/* Header */}
              <div className="flex w-full min-w-0 items-center gap-2">
                <div className="flex-shrink-0 ">
                  <PostCardHeader
                    author={post?.author as Author}
                    isNested={isNested}
                    postedFor={post?.postedFor}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <PostCardHeaderRight
                    author={post?.author as Author}
                    isNested={isNested}
                    postedFor={post?.postedFor}
                    location={post?.location}
                    createdAt={post?.createdAt}
                    setMenuOpen={readOnly ? undefined : () => setMenuOpen(true)}
                    readOnly={readOnly}
                    processingBadge={headerProcessingBadge}
                  />
                </div>
              </div>

              {/* Dropdown Menu - hidden when readOnly (e.g. blocked profile) */}
              {!readOnly && menuOpen && (
                <div
                  ref={menuRef}
                  className="absolute right-0 mt-4 w-72 bg-white shadow-md rounded-lg border border-gray-200 z-50"
                >
                  {user?.profile?.id === post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditPostData(post);
                        setEditModalOpen(true);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 border-b border-b-gray-300 "
                    >
                      <MenuEditIcon />
                      Edit
                    </button>
                  )}
                  {user?.profile?.id === post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMenuClick("turnOffNotifications", post?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuNotificationIcon />
                      Turn off notifications for this post
                    </button>
                  )}
                  {user?.profile?.id !== post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMenuClick("follow", post?.author?.id);
                      }}
                      className={`${post?.canFollow === false ? "hidden" : ""
                        } flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300`}
                    >
                      {/* <MenuFollowUserIcon /> */}
                      <div />
                      <div className={`"flex items-center gap-1`}>
                        {isFollowingAuthor ? "Unfollow" : "Follow"}
                        {
                          <span className=" font-medium cursor-pointer">
                            @{post?.author?.username}
                          </span>
                        }
                      </div>
                    </button>
                  )}
                  {user?.profile?.id !== post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMenuClick("notInterested", post?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuNotInterestedIcon />
                      Not interested
                    </button>
                  )}
                  {user?.profile?.id === post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMenuClick("remove", post?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuDeleteIcon />
                      Move to Bin
                    </button>
                  )}
                  {user?.profile?.id !== post?.author?.id && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMenuClick("report", post?.id);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                    >
                      <MenuReportIcon />
                      Report
                    </button>
                  )}
                  {/* {user?.profile?.id !== post?.author?.id && ( */}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSavePost(post?.id);
                    }}
                    className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-100 text-sm text-gray-700 border-b border-b-gray-300"
                  >
                    <MenuSavedIcon width={18} height={18} color="#6a7282" />
                    Save post
                  </button>
                  {/* )} */}
                </div>
              )}

              {/* Feed: line-clamp + “See more…” only expands; body clicks bubble to card → status page. */}
              {!isNestedCollapsed ? (
                <div className="relative min-w-0">
                  {!feedContentFullyExpanded && (
                    <div
                      ref={feedContentMeasureRef}
                      aria-hidden
                      className="pointer-events-none absolute left-0 top-0 -z-[1] w-full select-none text-sm whitespace-pre-line break-words text-gray-700"
                      style={{
                        visibility: "hidden",
                        height: "auto",
                        overflow: "visible",
                      }}
                    >
                      {renderPostContentFragments()}
                    </div>
                  )}
                  <div
                    ref={feedContentRef}
                    className="text-sm text-gray-700 whitespace-pre-line break-words mt-2"
                    style={
                      !feedContentFullyExpanded
                        ? {
                          display: "-webkit-box",
                          WebkitBoxOrient: "vertical",
                          WebkitLineClamp: feedContentLines,
                          overflow: "hidden",
                        }
                        : undefined
                    }
                  >
                    {renderPostContentFragments()}
                  </div>
                  {showFeedLoadMore && (
                    <button
                      type="button"
                      className="mt-1 text-sm font-medium text-btnColor hover:underline"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setFeedContentLines((n) => n + FEED_BODY_LINES_STEP);
                      }}
                    >
                      See more...
                    </button>
                  )}
                  {feedContentFullyExpanded &&
                    feedContentLines > FEED_BODY_LINES_INITIAL && (
                      <button
                        type="button"
                        className="mt-1 text-sm font-medium text-btnColor hover:underline"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setFeedContentFullyExpanded(false);
                          setFeedContentLines(FEED_BODY_LINES_INITIAL);
                        }}
                      >
                        See less...
                      </button>
                    )}
                </div>
              ) : (
                <div
                  className="min-w-0"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ")
                      e.stopPropagation();
                  }}
                  role="presentation"
                >
                  <p className="text-sm text-gray-700 whitespace-pre-line w-full truncate">
                    {(() => {
                      const safeContent = post?.content || "";
                      const parts = safeContent.split(POST_BODY_SPLIT_RE);

                      const isUrl = (s: string) =>
                        s && (s.startsWith("http") || s.startsWith("www."));
                      const hrefForUrl = (s: string) =>
                        s.startsWith("http") ? s : `https://${s}`;

                      const LIMIT = 60;
                      let used = 0;
                      const out: (string | React.ReactNode)[] = [];

                      for (let i = 0; i < parts.length; i++) {
                        const part = parts[i];
                        if (!part || used >= LIMIT) break;

                        const remaining = LIMIT - used;
                        const slice = part.slice(0, remaining);

                        const isMention = part.startsWith("@");
                        const isHashtag = part.startsWith("#");
                        const isLink = isUrl(part);

                        let rendered: React.ReactNode = slice;

                        if (isMention) {
                          const username = part.slice(1);
                          rendered = (
                            <Link
                              key={i}
                              href={`/profile/${username}`}
                              scroll={false}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              className="text-blue-500 font-medium cursor-pointer hover:underline"
                            >
                              {slice}
                            </Link>
                          );
                        } else if (isHashtag) {
                          rendered = (
                            <span
                              key={i}
                              className="text-blue-500 font-medium cursor-pointer hover:underline"
                            >
                              {slice}
                            </span>
                          );
                        } else if (isLink) {
                          rendered = (
                            <a
                              key={i}
                              href={hrefForUrl(part)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-blue-500 font-medium cursor-pointer hover:underline hover:text-blue-600"
                            >
                              {slice}
                            </a>
                          );
                        }

                        out.push(rendered);
                        used += slice.length;
                      }

                      if ((post?.content ?? "").length > LIMIT) out.push("...");
                      return out;
                    })()}
                  </p>
                </div>
              )}

              {/* If repost exists */}
              {post?.originalPost &&
                post?.images?.length > 0 &&
                post?.images?.length > 0 && (
                  <div className="rounded-xl overflow-hidden">
                    {/* Post Images */}
                    <PostImagesGrid
                      images={post?.images}
                      postUsername={post?.author?.username}
                      slug={post?.slug}
                      readOnly={readOnly}
                      blurPlaceholder
                    />
                  </div>
                )}
              {post?.originalPost && (
                <div
                  className={`relative border border-gray-200 p-2 rounded-md mt-2 overflow-hidden ${openRepostPost
                      ? ""
                      : post?.originalPost?.images?.length > 0
                        ? "h-50"
                        : "h-24"
                    } `}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full min-w-0 block cursor-pointer"
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("a")) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const scrollEl = document.querySelector(
                        "[data-home-feed-scroll]",
                      );
                      if (scrollEl) {
                        sessionStorage.setItem(
                          "homeFeedScrollTop",
                          String((scrollEl as HTMLElement).scrollTop),
                        );
                      }
                      sessionStorage.setItem("skipHomeRefresh", "1");
                      router.push(
                        `/status/${post?.originalPost?.slug}`,
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      const t = e.target as HTMLElement;
                      if (t.closest("a")) return;
                      if (t.closest("textarea")) return;
                      if (t.closest("input:not([type='hidden'])")) return;
                      if (t.closest('[contenteditable="true"]')) return;
                      e.preventDefault();
                      const scrollEl = document.querySelector(
                        "[data-home-feed-scroll]",
                      );
                      if (scrollEl) {
                        sessionStorage.setItem(
                          "homeFeedScrollTop",
                          String((scrollEl as HTMLElement).scrollTop),
                        );
                      }
                      sessionStorage.setItem("skipHomeRefresh", "1");
                      router.push(
                        `/status/${post?.originalPost?.slug}`,
                      );
                    }}
                  >
                    <PostCard
                      showProcessingHeaderBadge={showProcessingHeaderBadge}
                      post={{
                        ...post.originalPost,
                        images: (post.originalPost.images ?? []).map(
                          (img, i) => ({
                            id:
                              "id" in img
                                ? (img as { id: string }).id
                                : `orig-${i}`,
                            order: img.order,
                            largeUrl: img.largeUrl,
                            mediumUrl: img.mediumUrl,
                            smallUrl: img.smallUrl,
                            orientation:
                              "orientation" in img
                                ? (
                                  img as {
                                    orientation?:
                                    | "PORTRAIT"
                                    | "LANDSCAPE"
                                    | "SQUARE";
                                  }
                                ).orientation
                                : undefined,
                            originalUrl:
                              "originalUrl" in img
                                ? img.originalUrl
                                : undefined,
                            thumbnailUrl:
                              "thumbnailUrl" in img
                                ? img.thumbnailUrl
                                : undefined,
                            status:
                              "status" in img
                                ? (img as { status?: string }).status
                                : undefined,
                          }),
                        ),
                        liked: post.originalPost.liked ?? false,
                        likesCount: post.originalPost.likesCount ?? 0,
                        commentsCount: post.originalPost.commentsCount ?? 0,
                        repostsCount: post.originalPost.repostsCount ?? 0,
                        originalPostUnavailable:
                          post.originalPostUnavailable ?? false,
                        originalPostUnavailableMessage:
                          post.originalPostUnavailableMessage ?? null,
                      }}
                      isNested={true}
                      openRepost={openRepostPost}
                    />
                  </div>
                  {post?.originalPost?.images?.length > 0 && (
                    <div
                      className={` ${openRepostPost
                          ? "w-full max-w-full ml-0 mt-2"
                          : "h-[100px] absolute left-12 w-[calc(100%-3rem)] max-w-[calc(100%-3rem)]"
                        } overflow-hidden`}
                    >
                      <PostImagesGrid
                        images={post?.originalPost?.images}
                        postUsername={post?.originalPost?.author?.username}
                        slug={post?.originalPost?.slug}
                        readOnly={readOnly}
                        blurPlaceholder
                      />
                    </div>
                  )}
                  <div
                    className="absolute bottom-0 left-5 text-xl font-bold text-btnColor pl-1 cursor-pointer z-10"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setOpenRepostPost(!openRepostPost);
                    }}
                  >
                    ...
                  </div>
                </div>
              )}
              {post?.originalPostUnavailable &&
                post?.originalPostUnavailableMessage && (
                  <OriginalContentUnavailable
                    title={post?.originalPostUnavailableMessage}
                  />
                )}
              {/* Image */}
              {!isNested && !post?.originalPost && (
                <div className="rounded-xl overflow-hidden mt-2">
                  {/* Post Images */}
                  <PostImagesGrid
                    images={post?.images}
                    postUsername={post?.author?.username}
                    slug={post?.slug}
                    readOnly={readOnly}
                    blurPlaceholder
                  />
                </div>
              )}

              {/* Actions - hidden when readOnly (e.g. viewing a profile you blocked) */}
              {!isNested && (
                <div className="flex items-center justify-between text-gray-500 text-sm mt-4">
                  <div
                    className={`flex items-center gap-2 pt-1 relative group ${"cursor-pointer"
                      }`}
                  >
                    {liked ? (
                      <div
                        className="-mt-1 "
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (readOnly) return;
                          handleLikeClick(post?.id);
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
                        className="-mt-1"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (readOnly) return;
                          if (!user?.profile) {
                            setShowLoginModal(true);
                          } else {
                            handleLikeClick(post?.id);
                          }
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
                      className={`-mt-1 ${user?.profile ? "hover:underline" : ""
                        }`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!user?.profile) {
                          setShowLoginModal(true);
                          setLikesModalOpen(false);
                        } else {

                          setLikesModalOpen(true);
                        }
                        if (readOnly) return;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (!readOnly) setLikesModalOpen(true);
                        }
                      }}
                    >
                      <span className="text-xs md:text-sm leading-none">
                        {formatCount(likesCount)}
                      </span>
                    </span>
                  </div>
                  <div
                    className={`flex items-center gap-2   relative group ${!user?.profile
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
                      e.preventDefault();
                      e.stopPropagation();
                      if (readOnly) return;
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
                      } else if (!user?.profile?.verifiedBadge) {
                        return;
                      } else {
                        setRepostModalOpen(!repostModalOpen);
                      }
                    }}
                  >
                    <span className="md:hidden">
                      <RepostGraySvg2 color={"#8E8E8E"} width={20} height={20} />
                    </span>
                    <span className="hidden md:inline">
                      <RepostGraySvg2 color={"#8E8E8E"} width={22} height={22} />
                    </span>
                    <span className="text-xs md:text-sm leading-none">
                      {formatCount(post?.repostsCount)}
                    </span>

                    {user?.profile && (
                      <div
                        className="absolute top-full mt-2 left-1/2 -translate-x-1/2
                  bg-gray-800 text-white text-xs rounded-md px-2 py-1
                  opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-200
                  whitespace-nowrap z-50"
                      >
                        {user?.profile?.verifiedBadge
                          ? "Repost"
                          : "Verification is required"}
                      </div>
                    )}
                  </div>
                  <div
                    className={`flex items-center gap-2 relative group ${!user?.profile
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
                      e.preventDefault();
                      e.stopPropagation();
                      if (readOnly) return;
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
                      } else if (!user?.profile?.verifiedBadge) {
                        // Disabled when verifiedBadge is false
                        return;
                      } else {
                        setCommentModalOpen(!commentModalOpen);
                      }
                    }}
                  >
                    {/* <TbMessageDots size={24} />
                    <TbMessageDots size={24} /> */}
                    <span className="md:hidden">
                      <MenuMessageIcon2 color="#8E8E8E" width={20} height={20} />
                    </span>
                    <span className="hidden md:inline">
                      <MenuMessageIcon2 color="#8E8E8E" width={22} height={22} />
                    </span>

                    <span className="text-xs md:text-sm leading-none">
                      {formatCount(post?.commentsCount + newCommentCount)}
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
                    // className="relative flex items-center gap-2 cursor-pointer"
                    className={`flex items-center  relative gap-2 ${"cursor-pointer"
                      }`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (readOnly) return;
                      const url = `${window.location.origin}/status/${post?.slug}`;
                      const raw =
                        (post?.content || post?.originalPost?.content || "").trim();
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
                    {/* <ShareNewIcon color="#8E8E8E" /> */}
                    <span className="md:hidden">
                      <ShareUpdatedNewIcon2
                        color="#8E8E8E"
                        width={20}
                        height={20}
                      />
                    </span>
                    <span className="hidden md:inline">
                      <ShareUpdatedNewIcon2
                        color="#8E8E8E"
                        width={22}
                        height={22}
                      />
                    </span>
                    <span className="text-xs md:text-sm leading-none">
                      {formatCount(post?.shareCount ?? 0)}
                    </span>
                    {isModalOpen && (
                      <div className="absolute z-50 right-0 -mt-20 w-40 bg-white shadow-lg rounded-xl border border-gray-200 p-2">
                        <a
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handleShareToWhatsApp(e);
                          }}
                          className="flex items-center gap-2 p-2 rounded-md hover:bg-gray-100 text-[#3F51B5] cursor-pointer"
                        >
                          <WhatsappIcon />
                          <span className="text-btnTextColor">WhatsApp</span>
                        </a>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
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
                  <Modal
                    isOpen={commentModalOpen}
                    onClose={() => {
                      setCommentModalOpen(false);
                    }}
                  >
                    <div>
                      <MediaCardUserInfo
                        name={post?.author?.name}
                        time={post?.createdAt}
                        avatar={post?.author?.profileImage}
                        location={post?.location || "Berlin, GER"}
                        content={post?.content}
                        replyingTo={post?.author?.username}
                        postId={post?.id}
                        verifiedBadge={post?.author?.verifiedBadge}
                        setCommentModalOpen={setCommentModalOpen}
                        setNewComment={() => {
                          // ✅ Increment count when a new comment is added
                          setNewCommentCount((prev) => prev + 1);
                        }}
                      />
                    </div>
                  </Modal>
                  <Modal
                    isOpen={repostModalOpen}
                    onClose={() => setRepostModalOpen(false)}
                    closeOnOverlayClick={false}
                  >
                    <RepostCommentModal
                      isOpen={repostModalOpen}
                      onClose={() => setRepostModalOpen(false)}
                      post={post}
                    // onPostComment={() => console.log("RepostModal")}
                    />
                  </Modal>
                </div>
              )}
            </div>
            <LoginModal
              showLoginModal={showLoginModal}
              setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
            />
          </div>
        </div>
      )}
      {toastVisible && (
        <Toast
          message={savedPost ? "Post Saved" : "Moved to Bin"}
          description={savedPost ? "Post has been successfully saved." : "Post has been moved to Recycle bin."}
          type="success"
          onClose={() => setToastVisible(false)}
          onClick={() =>
            savedPost
              ? router.push("/saved")
              : router.push("/settings/recycle-bin")
          }
          buttonText={savedPost ? "Go to Saved" : "Go to Bin"}
        />
      )}
      {copyToastVisible && (
        <Toast
          message="Link Copied"
          description="Post link copied to clipboard!"
          type="info"
          onClose={() => setCopyToastVisible(false)}
        />
      )}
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
          reportPosterror={reportPosterror?.message ?? reportPosterror?.message}
          entityType={ReportEntityType.POST} // ✅ Pass POST as entityType
        />
      )}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        closeOnOverlayClick={false}
      >
        <CreatePostContent
          onClose={() => setEditModalOpen(false)}
          editPostData={editPostData}
        />
      </Modal>
      {post?.id && (
        <LikesDetailModal
          isOpen={likesModalOpen}
          onClose={() => setLikesModalOpen(false)}
          postId={post.id}
          likesCount={likesCount}
          onLikeClick={() => handleLikeClick(post.id)}
        />
      )}
    </div>
  );
};

export default PostCard;
