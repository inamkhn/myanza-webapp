"use client";
import Image from "next/image";
import { TbMessageDots } from "react-icons/tb";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Comment,
  CommentMedia,
  CommentType,
  Post,
  PostLikedData,
  AddCommentResponse,
  ToggleLikeCommentResponse,
  ToggleLikeCommentVars,
  CommentLikeSubscriptionResponse,
  CommentLikeSubscriptionVars,
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
  CommentDeletedData,
  CommentDeletedVars,
} from "@/utils/types";
import {
  useApolloClient,
  useMutation,
  useQuery,
  useSubscription,
} from "@apollo/client/react";
import {
  GET_COMMENT_REPLIES,
  ADD_COMMENT,
  POST_LIKED_SUBSCRIPTION,
  TOGGLE_LIKE_COMMENT,
  COMMENT_LIKE_SUBSCRIPTION,
  SEARCH_USER_FOR_MENTION,
  COMMENT_DELETE_SUBSCRIPTION,
} from "@/lib/graphql/apis";
import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import { formatCount, getImageUrl } from "@/utils/Helper";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { FaRegSmile } from "react-icons/fa";
import { MdImage } from "react-icons/md";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { useRouter } from "next/navigation";
import { IoCloseCircle } from "react-icons/io5";
import { useCommentRepliesSubscription } from "@/lib/hooks/useCommentRepliesSubscription";
import { LikeGrayIcon, VerifiedBadge, NewMessageIcon } from "@/components/icons";
import { MoreThreeDotIcon } from "@/components/icons";
import { MenuDeleteIcon, MenuReportIcon } from "@/components/MenuIcon";
import { MdPushPin } from "react-icons/md";
import LoginModal from "@/components/common/LoginModal";

export const REMOVED_COMMENT_TEXT = "This comment has been removed.";

interface CommentProps {
  comment: Comment | CommentType;
  postId: string;
  depth?: number; // logical depth (for recursion)
  maxIndentDepth?: number;
  isLast?: boolean;
  child?: string;
  post?: Post | null;
  /** (commentId, parentId?) — pass parentId when deleting a reply so the correct node is updated */
  onDeleteComment?: (commentId: string, parentId?: string | null) => void;
  readOnly?: boolean;
  /** When this card is a reply, pass the parent comment's author id so they can delete replies under their comment */
  parentCommentAuthorId?: string | null;
  /** When replies are loaded/fetched, sync to parent so deleting a reply updates the correct node */
  onRepliesLoaded?: (parentId: string, replies: Comment[]) => void;
  /** When true, "X replies" opens thread in parent instead of expanding inline */
  hideRepliesInline?: boolean;
  /** Called when user opens a thread (e.g. clicks "X replies"); parent shows thread view.
   *  optimisticReply: when a new reply just posted, pass it so the thread can show it instantly. */
  onOpenThread?: (comment: Comment, optimisticReply?: Comment) => void;
  /** When true, after posting a reply only increment count; do not show the new reply in current view */
  replyOnlyIncrementCount?: boolean;
  /** Called whenever this card's inline reply box opens or closes */
  onReplyingChange?: (isReplying: boolean) => void;
  /** Called immediately after a new reply is posted inline (non-hideRepliesInline path) */
  onReplyPosted?: (newReply: Comment) => void;
  /** Optional external reply handler to reuse a shared composer */
  onReplyClick?: (comment: Comment) => void;
  /** Hide the inline "Reply" action for this specific comment card */
  hideReplyAction?: boolean;
  /** Optional override for displayed replies count in special views */
  replyCountOverride?: number;
  /** Temporarily highlight this comment (used by shared composer reply UX) */
  isHighlighted?: boolean;
}

type GetCommentRepliesResult = {
  getCommentReplies: {
    comments: Comment[];
  };
};
type PostMedia = {
  orientation: "PORTRAIT" | "LANDSCAPE" | "SQUARE";
  order: number;
  originalUrl: string;
  largeUrl: string;
  mediumUrl: string;
  smallUrl: string;
  thumbnailUrl: string;
  preview?: string;
};

const CommentCard: React.FC<CommentProps> = ({
  comment,
  postId,
  depth = 0,
  maxIndentDepth = 1,
  isLast = false,
  child,
  post,
  onDeleteComment,
  readOnly = false,
  parentCommentAuthorId = null,
  onRepliesLoaded,
  hideRepliesInline = false,
  onOpenThread,
  replyOnlyIncrementCount = false,
  onReplyingChange,
  onReplyPosted,
  onReplyClick,
  hideReplyAction = false,
  replyCountOverride,
  isHighlighted = false,
}) => {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  // One-level indent only: parent (depth 0) no indent; any reply (depth >= 1) same single indent
  const isReply = depth >= 1;
  const singleIndentPx = 24;
  const [showReplies, setShowReplies] = useState(false);
  const [isReplying, setIsReplying] = useState(false); // toggle reply box

  // ✅ Notify parent when this card's inline reply box opens or closes
  useEffect(() => {
    onReplyingChange?.(isReplying);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReplying]);

  // When parent provides shared-reply handling, never keep inline reply UI open.
  useEffect(() => {
    if ((onReplyClick || hideRepliesInline) && isReplying) {
      setIsReplying(false);
    }
  }, [onReplyClick, hideRepliesInline, isReplying]);
  const [replyText, setReplyText] = useState<string>("");
  const [commentId, setCommentId] = useState<string>("");
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [repliesCount, setRepliesCount] = useState<number>(
    comment.repliesCount,
  );
  useEffect(() => {
    setRepliesCount(replyCountOverride ?? comment.repliesCount);
  }, [comment.id, comment.repliesCount, replyCountOverride]);
  const [replies, setReplies] = useState<Comment[]>(
    "replies" in comment && Array.isArray(comment.replies)
      ? comment.replies
      : [],
  );
  /** Flat list of all descendants (Child 1, Child 2, Child 3...) for depth === 0 */
  // const [flattenedReplies, setFlattenedReplies] = useState<Comment[]>([]);

  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [emojiPickerPosition, setEmojiPickerPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const pickerBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastRangeRef = useRef<Range | null>(null);
  const [commentLiked, setCommentLiked] = useState<boolean>(
    comment?.liked ?? false,
  );
  const [commentLikesCount, setCommentLikesCount] = useState<number>(
    comment?.likesCount ?? 0,
  );
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [debouncedMentionQuery, setDebouncedMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const mentionDropdownRef = useRef<HTMLDivElement | null>(null);
  const [commentImageModalOpen, setCommentImageModalOpen] = useState(false);
  const [commentImageModalUrl, setCommentImageModalUrl] = useState<
    string | null
  >(null);
  const [isDeletedFromSubscription, setIsDeletedFromSubscription] =
    useState(false);
  const maxChars = 1500;

  const updateMenuPosition = useCallback((anchorEl?: HTMLElement | null) => {
    const anchor = anchorEl ?? menuButtonRef.current;
    if (!anchor || typeof window === "undefined") return;

    const rect = anchor.getBoundingClientRect();
    const menuWidth = 208; // matches w-52
    const menuHeight = 200; // approx; used for viewport-aware direction
    const margin = 8;

    const openUp = rect.bottom + margin + menuHeight > window.innerHeight - margin;
    const left = Math.min(
      Math.max(margin, rect.right - menuWidth),
      window.innerWidth - menuWidth - margin,
    );
    const top = openUp ? rect.top - margin : rect.bottom + margin;

    setMenuPosition({ top, left, openUp });
  }, []);

  const isCommentRemoved = isDeletedFromSubscription || comment.isDeleted;

  // Show "Deleted user" when API marks deleted OR when author is null (API often nulls author for deleted comments)
  const hasNoAuthor =
    !comment?.authorUser &&
    !(comment && "authorCompany" in comment && comment?.authorCompany);
  const deletedUser = comment?.isDeleted || hasNoAuthor;

  // Real-time: when this comment/reply is deleted, show removed text (node stays)
  const { data: commentDeletedData } = useSubscription<
    CommentDeletedData,
    CommentDeletedVars
  >(COMMENT_DELETE_SUBSCRIPTION, {
    variables: { commentId: comment.id },
    skip: !comment.id,
  });
  useEffect(() => {
    if (commentDeletedData?.commentDeleted?.commentId === comment.id) {
      setIsDeletedFromSubscription(true);
    }
  }, [commentDeletedData, comment.id]);
  useEffect(() => {
    if (comment.content === REMOVED_COMMENT_TEXT)
      setIsDeletedFromSubscription(true);
  }, [comment.content]);

  // Check if the comment author matches the logged-in user
  const isOwnComment =
    // Check if comment author is the logged-in user
    (comment.authorUser?.id && user?.profile?.id === comment.authorUser.id) ||
    // Check if comment author is one of the logged-in user's companies
    ("authorCompany" in comment &&
      comment.authorCompany?.id &&
      user?.companies?.some((c) => c.id === comment.authorCompany?.id));

  // Role-based delete: post owner, comment owner, or reply owner (or parent comment owner for replies)
  const isPostOwner = post?.author?.id && user?.profile?.id === post.author.id;
  const isParentCommentOwner =
    parentCommentAuthorId != null &&
    (parentCommentAuthorId === user?.profile?.id ||
      user?.companies?.some((c) => c.id === parentCommentAuthorId));
  const canDelete =
    !readOnly && (isPostOwner || isOwnComment || isParentCommentOwner);
  const isCommentByPostAuthor = Boolean(
    post?.author?.id &&
      ((comment?.authorUser?.id && comment.authorUser.id === post.author.id) ||
        ("authorCompany" in comment &&
          comment?.authorCompany?.id &&
          comment.authorCompany.id === post.author.id)),
  );

  // ✅ Toggle Like Comment Mutation
  const [toggleLikeComment, { loading: likeLoading }] = useMutation<
    ToggleLikeCommentResponse,
    ToggleLikeCommentVars
  >(TOGGLE_LIKE_COMMENT);

  // ✅ Comment Like Subscription
  const { data: commentLikeSubData } = useSubscription<
    CommentLikeSubscriptionResponse,
    CommentLikeSubscriptionVars
  >(COMMENT_LIKE_SUBSCRIPTION, {
    variables: { commentId: comment.id },
  });
  // ✅ Update like state when subscription receives new values
  useEffect(() => {
    if (!commentLikeSubData) return;

    // ✅ Update only like count
    setCommentLikesCount(commentLikeSubData.commentLikeToggled.likeCount);

    // ❌ Don't update commentLiked here
  }, [commentLikeSubData]);

  // ✅ subscribe to like updates
  const { data: subscriptionData } = useSubscription<PostLikedData>(
    POST_LIKED_SUBSCRIPTION,
    {
      variables: { postId: postId },
    },
  );

  // ✅ Stable subscription to comment replies
  useCommentRepliesSubscription(
    comment.id,
    useCallback(
      (newReply) => {
        // ✅ Only process replies that are direct children of this comment
        // Check if the reply's parentId matches this comment's id
        if (newReply.parentId !== comment.id) {
          return; // This reply is not for this comment, ignore it
        }

        setReplies((prevReplies: any) => {
          // ✅ Prevent duplicate reply insertion
          if (prevReplies.some((r: any) => r.id === newReply.id))
            return prevReplies;
          return [...prevReplies, newReply];
        });

        // ✅ CHANGED HERE: compute "exists" from prevReplies (never stale)
        setReplies((prevReplies: any) => {
          if (prevReplies.some((r: any) => r.id === newReply.id))
            return prevReplies;

          setRepliesCount((c) => c + 1); // increment only when truly new
          return [...prevReplies, newReply];
        });
      },
      [comment.id, replies], // include replies in deps to check for duplicates
    ),
  );

  // ✅ Debounce mention query - only call API after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMentionQuery(mentionQuery);
    }, 300); // Wait 300ms after user stops typing

    return () => clearTimeout(timer);
  }, [mentionQuery]);

  // ✅ Search user For Mention - uses debounced query
  const { data: mentionData } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: debouncedMentionQuery, limit: 10 },
    skip:
      !debouncedMentionQuery ||
      debouncedMentionQuery.trim().length === 0 ||
      !showMentions,
  });

  const client = useApolloClient();

  // ✅ Fetch comments from GraphQL
  const {
    data: commentsReplyData,
    loading: commentsLoading,
    error: commentsError,
    fetchMore,
    refetch,
  } = useQuery<GetCommentRepliesResult>(GET_COMMENT_REPLIES, {
    variables: { commentId: commentId ?? "", cursor: null, limit: 50 },
    skip:
      !commentId || typeof commentId !== "string" || commentId.trim() === "",
  });

  useEffect(() => {
    if (!showReplies) return;
    const list = commentsReplyData?.getCommentReplies?.comments ?? [];
    setRepliesCount(list.length || comment.repliesCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commentsReplyData, showReplies]);

  // Sync replies to parent list so deleting a reply updates the correct node (not the parent)
  useEffect(() => {
    const list =
      replies.length > 0
        ? replies
        : (commentsReplyData?.getCommentReplies?.comments ?? []);
    if (list.length > 0) onRepliesLoaded?.(comment.id, list);
  }, [
    replies,
    commentsReplyData?.getCommentReplies?.comments,
    comment.id,
    onRepliesLoaded,
  ]);

  // Build flat list (Parent → Child 1, Child 2, Child 3) when depth === 0
  useEffect(() => {
    if (depth !== 0 || !showReplies) {
      // if (depth !== 0) setFlattenedReplies([]);
      return;
    }
    const direct =
      replies.length > 0
        ? replies
        : (commentsReplyData?.getCommentReplies?.comments ?? []);
    if (direct.length === 0) {
      // setFlattenedReplies([]);
      return;
    }
    let cancelled = false;
    const fetchRepliesFor = async (cid: string): Promise<Comment[]> => {
      const res = await client.query<GetCommentRepliesResult>({
        query: GET_COMMENT_REPLIES,
        variables: { commentId: cid, cursor: null, limit: 50 },
      });
      return res.data?.getCommentReplies?.comments ?? [];
    };
    const flatten = async (comments: Comment[]): Promise<Comment[]> => {
      const out: Comment[] = [];
      for (const c of comments) {
        out.push(c);
        if (c.repliesCount > 0) {
          const children = await fetchRepliesFor(c.id);
          out.push(...(await flatten(children)));
        }
      }
      return out;
    };
    (async () => {
      const flat = await flatten(direct);
      // if (!cancelled) setFlattenedReplies(flat);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    depth,
    showReplies,
    commentsReplyData?.getCommentReplies?.comments,
    replies,
    client,
  ]);

  /* ---------- outside click handler to close picker ---------- */
  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!showEmojiPicker) return;
      // if click is inside picker or on the button, don't close
      if (
        pickerRef.current?.contains(target) ||
        pickerBtnRef.current?.contains(target)
      ) {
        return;
      }
      // otherwise close
      setShowEmojiPicker(false);
    };

    // listen on mousedown for best UX (fires before focus/blur)
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showEmojiPicker]);

  /* ---------- outside click handler to close menu ---------- */
  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!showMenu) return;
      // if click is inside menu, don't close
      if (
        menuRef.current?.contains(target) ||
        menuButtonRef.current?.contains(target)
      ) {
        return;
      }
      // otherwise close
      setShowMenu(false);
    };

    // listen on mousedown for best UX (fires before focus/blur)
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showMenu]);

  useEffect(() => {
    if (!showMenu) return;
    const reposition = () => updateMenuPosition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    reposition();
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [showMenu, updateMenuPosition]);

  /* ---------- outside click handler to close mention dropdown ---------- */
  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!showMentions) return;
      // if click is inside dropdown or editable, don't close
      if (
        mentionDropdownRef.current?.contains(target) ||
        editableRef.current?.contains(target)
      ) {
        return;
      }
      // otherwise close
      setShowMentions(false);
    };

    // listen on mousedown for best UX (fires before focus/blur)
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showMentions]);

  // Comment image modal: body scroll lock
  useEffect(() => {
    if (commentImageModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [commentImageModalOpen]);

  // Comment image modal: Escape to close
  useEffect(() => {
    if (!commentImageModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCommentImageModalOpen(false);
        setCommentImageModalUrl(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [commentImageModalOpen]);

  // ✅ Add Comment Mutation
  const [addComment, { loading: addingReply }] =
    useMutation<AddCommentResponse>(ADD_COMMENT);

  // Handle Like Function

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = replyText.trim();
    if (!content && files.length === 0) return;
    if (content.length > maxChars) return;

    try {
      const res = await addComment({
        variables: {
          postId,
          content,
          parentId: comment.id,
          files,
        },
      });

      // ---- GET THE NEW REPLY ----
      const newReply = res.data?.addComment;

      if (!newReply) return;

      if (replyOnlyIncrementCount) {
        setRepliesCount((c) => c + 1);
        setReplyText("");
        setFiles([]);
        setIsReplying(false);
        return;
      }

      // ✅ Thread view: card hides replies inline — pass newReply directly to
      // onOpenThread so the parent can show it optimistically, no cache needed.
      if (hideRepliesInline && onOpenThread) {
        setRepliesCount((c) => c + 1);
        setReplyText("");
        setFiles([]);
        setIsReplying(false);
        onOpenThread(comment as Comment, newReply as Comment);
        return;
      }

      if (!showReplies) setShowReplies(true);
      if (!commentId) setCommentId(comment.id);

      setReplies((prev) => {
        if (prev.some((r) => r.id === newReply.id)) return prev;
        return [newReply, ...prev];
      });

      setRepliesCount((c) => c + 1);

      // ✅ Notify parent so thread view can show the reply instantly
      onReplyPosted?.(newReply as Comment);

      // ---- RESET INPUTS ----
      setReplyText("");
      setFiles([]);
      setIsReplying(false);
    } catch (error) {
      console.error("Reply failed:", error);
      // Check if error is "Identity verification required"
      let errorMessage = "";
      let errorCode: string | undefined = undefined;

      if (error instanceof Error) {
        errorMessage = error.message;
      }
      // GraphQL/Apollo error handling for unknown error object
      const apolloError = error as any;
      if (!errorMessage && apolloError?.graphQLErrors?.[0]?.message) {
        errorMessage = apolloError.graphQLErrors[0].message;
      } else if (!errorMessage && apolloError?.networkError?.message) {
        errorMessage = apolloError.networkError.message;
      }

      if (apolloError?.graphQLErrors?.[0]?.extensions?.code) {
        errorCode = apolloError.graphQLErrors[0].extensions.code;
      } else if (apolloError?.extensions?.code) {
        errorCode = apolloError.extensions.code;
      }

      if (
        errorMessage.includes("Identity verification required") ||
        errorCode === "IDENTITY_VERIFICATION_REQUIRED"
      ) {
        // Redirect to identity verification page
        // Don't close modal - user should come back to continue creating post
        router.push("/identity-verificcation");
      }
    }
  };

  const handleCommentLike = async () => {
    if (likeLoading) return;

    const next = !commentLiked;

    // optimistic UI update
    setCommentLiked(next);
    setCommentLikesCount((prev) => (next ? prev + 1 : Math.max(prev - 1, 0)));

    try {
      await toggleLikeComment({
        variables: { commentId: comment.id },
      });
    } catch (err) {
      // rollback
      setCommentLiked(!next);
      setCommentLikesCount((prev) =>
        !next ? prev + 1 : Math.max(prev - 1, 0),
      );
    }
  };

  // Facebook-style connector: vertical line with L-shaped elbow to avatar
  const renderConnector = () => {
    if (depth === 0) return null;

    return (
      <div className="absolute left-0 top-6 flex items-center">
        <div className="w-4 h-px bg-gray-300" />
      </div>
    );
  };

  const mapCommentMediaToPostMedia = (media: CommentMedia[]): PostMedia[] => {
    return media.map((m) => ({
      orientation: "SQUARE", // fallback (no width/height info in CommentMedia)
      order: m.order,
      originalUrl: m.originalUrl,
      largeUrl: m.originalUrl, // reuse original for now
      mediumUrl: m.originalUrl,
      smallUrl: m.originalUrl,
      thumbnailUrl: m.preview, // use preview as thumbnail
      preview: m.preview,
    }));
  };
  const firstLetter = comment?.authorUser?.name?.charAt(0).toUpperCase();

  /* ---------- helpers (put near top of component) ---------- */
  const editableRef = useRef<HTMLDivElement | null>(null);

  const setCaretToEnd = (el: HTMLElement) => {
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false); // move to end
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  };
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      lastRangeRef.current = sel.getRangeAt(0);
    }
  };

  const insertTextAtCursor = (text: string) => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);

    // Check if trying to delete the locked username
    const usernameSpan = editableRef.current?.querySelector(
      'span[data-username="locked"]',
    );
    if (usernameSpan && range.intersectsNode(usernameSpan)) {
      // Move cursor after username if trying to delete it
      range.setStartAfter(usernameSpan);
      range.setEndAfter(usernameSpan);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    // move caret after inserted node
    range.setStartAfter(node);
    range.setEndAfter(node);
    sel.removeAllRanges();
    sel.addRange(range);
  };

  // Insert mention into contentEditable
  const handleSelectMention = (username: string) => {
    if (!editableRef.current || lastAtPos === null) return;

    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;

    const text = editableRef.current.textContent || "";
    const range = sel.getRangeAt(0);

    // Calculate cursor position in plain text
    let cursorPos = 0;
    const walker = document.createTreeWalker(
      editableRef.current,
      NodeFilter.SHOW_TEXT,
      null,
    );

    let node;
    while ((node = walker.nextNode())) {
      if (node === range.startContainer) {
        cursorPos += range.startOffset;
        break;
      }
      cursorPos += node.textContent?.length || 0;
    }

    // Replace text from @ to cursor
    const before = text.slice(0, lastAtPos);
    const after = text.slice(cursorPos);
    const newText = `${before}@${username} ${after}`;

    // Update the contentEditable with new text
    // Preserve the locked username span if it exists
    const usernameSpan = editableRef.current.querySelector(
      'span[data-username="locked"]',
    );
    const usernameText = usernameSpan?.textContent || "";

    if (usernameSpan && newText.startsWith(usernameText)) {
      // Keep the locked username span
      const afterUsername = newText.slice(usernameText.length);
      editableRef.current.innerHTML = `${usernameSpan.outerHTML}${afterUsername}`;
    } else {
      // Simple text replacement
      editableRef.current.textContent = newText;

      // Re-add locked username if needed
      if (usernameSpan) {
        setTimeout(() => {
          if (editableRef.current) {
            protectUsername(editableRef.current);
          }
        }, 0);
      }
    }

    // Move cursor after the mention
    const newCursorPos = before.length + username.length + 2;
    setCaretToEnd(editableRef.current);

    // Update state
    setReplyText(editableRef.current.textContent || "");
    setShowMentions(false);
    setMentionQuery("");
    setLastAtPos(null);
  };

  // Function to protect the username mention
  const protectUsername = useCallback(
    (element: HTMLDivElement) => {
      const usernameSpan = element.querySelector(
        'span[data-username="locked"]',
      );
      if (!usernameSpan) {
        // If username span doesn't exist, recreate it
        const name = `@${comment.authorCompany
            ? comment.authorCompany.displayName
            : comment?.authorUser?.username
          }`;
        const span = document.createElement("span");
        span.className = "text-transparent";
        span.setAttribute("data-username", "locked");
        span.contentEditable = "false";
        span.textContent = name;

        // Insert at the beginning
        if (element.firstChild) {
          element.insertBefore(span, element.firstChild);
          // Add a space after username if not present
          const nextSibling = span.nextSibling;
          if (
            !nextSibling ||
            (nextSibling.nodeType === Node.TEXT_NODE &&
              nextSibling.textContent?.charAt(0) !== " ")
          ) {
            element.insertBefore(
              document.createTextNode(" "),
              span.nextSibling,
            );
          }
        } else {
          element.appendChild(span);
          element.appendChild(document.createTextNode(" "));
        }

        // Move cursor after username
        setCaretToEnd(element);
      } else {
        // Ensure username is at the beginning
        if (element.firstChild !== usernameSpan) {
          const spaceAfter = usernameSpan.nextSibling;
          element.insertBefore(usernameSpan, element.firstChild);
          if (
            spaceAfter &&
            spaceAfter.nodeType === Node.TEXT_NODE &&
            spaceAfter.textContent?.charAt(0) === " "
          ) {
            element.insertBefore(spaceAfter, usernameSpan.nextSibling);
          } else if (
            !spaceAfter ||
            (spaceAfter.nodeType === Node.TEXT_NODE &&
              spaceAfter.textContent?.charAt(0) !== " ")
          ) {
            element.insertBefore(
              document.createTextNode(" "),
              usernameSpan.nextSibling,
            );
          }
        }
      }
    },
    [comment],
  );

  const closeCommentImageModal = () => {
    setCommentImageModalOpen(false);
    setCommentImageModalUrl(null);
  };
  const handleOpenReplies = () => {
    if (hideRepliesInline && onOpenThread) {
      onOpenThread(comment as Comment);
      return;
    }
    setCommentId(comment.id);
    setShowReplies((prev) => !prev);
  };

  return (
    <>
      <div
        data-comment-id={comment.id}
        className={`relative flex flex-col mb-4 group rounded-lg transition-colors duration-300 ${
          isHighlighted
            ? "bg-[#F0F2F5] px-2 py-2"
            : "bg-transparent pt-1"
        }`}
        style={{ paddingLeft: isReply ? singleIndentPx : 0 }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Profile image */}


        <div className="flex items-center justify-start gap-2 ">
          <div>
          {deletedUser ? (
            <Image
              src="/images/defaultProfile.jpg"
              alt="Profile"
              width={isReply ? 26 : 30}
              height={isReply ? 26 : 30}
              className={`${isReply ? "w-6 h-6 md:w-[26px] md:h-[26px]" : "w-7 h-7 md:w-[30px] md:h-[30px]"
                } rounded-full object-cover z-10 relative cursor-pointer flex-shrink-0`}
              unoptimized
            />
          ) : comment?.authorUser?.profileImage ? (
            <Image
              src={getImageUrl(comment.authorUser.profileImage)}
              alt={comment.authorUser.name}
              width={isReply ? 26 : 30}
              height={isReply ? 26 : 30}
              unoptimized
              className={`${isReply ? "w-6 h-6 md:w-[26px] md:h-[26px]" : "w-7 h-7 md:w-[30px] md:h-[30px]"
                } rounded-full object-cover z-10 relative cursor-pointer flex-shrink-0`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                router.push(`/profile/${comment?.authorUser?.username}`);
              }}
            />
          ) : (
            <div
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                router.push(`/profile/${comment?.authorUser?.username}`);
              }}
              className="cursor-pointer"
            >
              <TextShowOnProfile
                firstLetter={firstLetter ?? "A"}
                className={`rounded-full bg-btnColor flex items-center justify-center text-white flex-shrink-0 ${isReply ? "w-6 h-6 md:w-[26px] md:h-[26px] text-[10px]" : "w-7 h-7 md:w-[30px] md:h-[30px] text-[11px] md:text-xs"
                  }`}
              />
            </div>
          )}
          </div>
          <div>
            {/* Author */}
            <div className="flex flex-col">
              {isCommentByPostAuthor && !deletedUser && (
                <span className="text-[10px] font-medium uppercase tracking-wide text-[#3F51B5] leading-none mb-0.5">
                  Author
                </span>
              )}
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1">
                  {deletedUser ? (
                    "Deleted user"
                  ) : (
                    <>
                      {"authorCompany" in comment && comment?.authorCompany ? (
                        <>
                          {comment?.authorCompany?.name}
                          {comment?.authorCompany?.verifiedBadge && (
                            <VerifiedBadge />
                          )}
                        </>
                      ) : (
                        <>
                          {comment?.authorUser?.name}
                          {comment.authorUser?.verifiedBadge && <VerifiedBadge />}
                        </>
                      )}
                    </>
                  )}
                </span>

                <span className="text-xs text-gray-600">
                  {deletedUser
                    ? "@deleted"
                    : `@${
                        "authorCompany" in comment && comment?.authorCompany
                          ? comment?.authorCompany?.displayName
                          : (comment?.authorUser?.username ?? "")
                      }`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Comment body - min-w-0 so text wraps in flex layout */}
        <div
          className="flex flex-col w-full min-w-0 relative cursor-pointer"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleOpenReplies();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              handleOpenReplies();
            }
          }}
        >
        

          {/* Content — show removed message when deleted (node stays, thread intact); wrap text to multiple lines */}
          <p
            className={`text-sm my-1 break-words ${comment.isDeleted ? "italic text-gray-500" : "text-gray-700"
              }`}
          >
            {isCommentRemoved ? (
              <span className="italic text-gray-500">
                {REMOVED_COMMENT_TEXT}
              </span>
            ) : (
              comment?.content?.split(/(@\w+)/g).map((part, index) => {
                if (part.match(/^@\w+/)) {
                  const username = part.slice(1); // remove '@'
                  return (
                    <span
                      key={index}
                      className="text-blue-600 cursor-pointer hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/profile/${username}`);
                      }}
                    >
                      {part}
                    </span>
                  );
                }
                return part;
              })
            )}
          </p>

          {/* Media — hidden when comment is removed; constrained size and spacing */}
          {!isCommentRemoved && comment?.media && comment.media.length > 0 && (
            <div
              className="w-full max-w-[280px] mt-2 flex gap-2 cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setCommentImageModalUrl(
                  getImageUrl(
                    comment?.media?.[0]?.originalUrl ??
                    comment?.media?.[0]?.preview ??
                    "",
                  ),
                );
                setCommentImageModalOpen(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setCommentImageModalOpen(true);
                }
              }}
              aria-label="Open image"
            >
              <Image
                key={comment?.media[0]?.preview}
                src={getImageUrl(comment?.media[0]?.preview)}
                alt={comment.authorUser.name}
                width={280}
                height={200}
                unoptimized
                className="w-full max-h-[200px] object-contain rounded-lg"
              />
            </div>
          )}

          {/* Actions - hide like/reply when readOnly (e.g. blocked profile) */}
          <div className="flex items-center gap-6 text-gray-500 text-xs mt-2">
            {/* Reply / View Replies Actions */}
            <div className="flex items-center gap-2  text-sm text-gray-500">
              <span
                className="cursor-pointer relative flex items-center gap-1"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleOpenReplies();
                }}
              >
                <span className="md:hidden">
                  <NewMessageIcon width={17} height={17} />
                </span>
                <span className="hidden md:inline">
                  <NewMessageIcon width={18} height={18} />
                </span>{" "}
                <span className="block">
                  {formatCount(replyCountOverride ?? repliesCount)}
                </span>
              </span>
            </div>
            {!readOnly && (
              <>
                <div className="flex items-center gap-1  cursor-pointer">
                  <div
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!user?.profile) {
                        setShowLoginModal(true);
                        return;
                      }
                      handleCommentLike();
                    }}
                  >
                    <LikeGrayIcon
                      color={commentLiked ? "#3F51B5" : "#8E8E8E"}
                      width={20}
                      height={20}
                    />
                  </div>

                  <span>{formatCount(commentLikesCount)}</span>
                </div>
                {user?.profile &&
                  user?.profile?.verifiedBadge &&
                  !hideReplyAction && (
                    <div
                      className="flex items-center gap-1 cursor-pointer"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (onReplyClick) {
                          onReplyClick(comment as Comment);
                          return;
                        }
                        setIsReplying((prev) => {
                          if (!prev) {
                            const name = `@${comment.authorCompany
                                ? comment.authorCompany.displayName
                                : comment?.authorUser?.username
                              }`;
                            // set DOM content (styled) once with locked attribute
                            setTimeout(() => {
                              if (editableRef.current) {
                                // create a styled span for username with locked attribute and a space textnode after it
                                editableRef.current.innerHTML = `<span class="text-transparent" data-username="locked" contenteditable="false">${name}</span>&nbsp;`;
                                setCaretToEnd(editableRef.current);
                                // sync plain text state
                                setReplyText(
                                  editableRef.current.textContent || "",
                                );
                              }
                            }, 0);
                          } else {
                            // if closing, you might want to clear
                            // optional: editableRef.current!.innerHTML = "";
                          }
                          return !prev;
                        });
                      }}
                    >
                      <span>Reply</span>
                    </div>
                  )}
              </>
            )}
            {readOnly && <span>{formatCount(commentLikesCount)}</span>}
          </div>
          {/* Reply Input Form — hidden when readOnly */}
          {isReplying && !readOnly && !onReplyClick && !hideRepliesInline && (
            <div
              className="mt-4 w-full flex items-end gap-2 py-2 px-3 relative z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleReplySubmit(e);
                }}
                className="contents"
              >
                {user?.profile?.profileImage ? (
                  <Image
                    src={getImageUrl(user?.profile?.profileImage)}
                    alt="User"
                    width={32}
                    height={32}
                    unoptimized
                    className="w-8 h-8 rounded-full object-cover flex-shrink-0 cursor-pointer mb-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/profile/${user?.profile?.username}`);
                    }}
                  />
                ) : (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/profile/${user?.profile?.username}`);
                    }}
                    className="cursor-pointer flex-shrink-0 mb-1"
                  >
                    <TextShowOnProfile
                      firstLetter={firstLetter ?? "A"}
                      textSize="text-xs"
                      className="w-8 h-8 rounded-full bg-btnColor flex items-center justify-center text-white"
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0 flex items-end gap-2 rounded-[20px] border border-gray-200/80 px-3 py-1.5 bg-white">
                  <div className="flex-1 min-w-0 relative flex flex-wrap items-end gap-2">
                    <div className="flex-1 min-w-0 relative max-h-[80px] overflow-y-auto scrollbar-hidden">
                      <div className="relative min-h-[28px] w-full">
                        {/* Highlighter Layer */}
                        <div
                          className="absolute top-0 left-0 w-full whitespace-pre-wrap break-words pointer-events-none text-sm py-1 overflow-hidden"
                          style={{
                            lineHeight: "1.5",
                            minHeight: "28px",
                            paddingLeft: 0,
                            paddingRight: 0,
                          }}
                        >
                          {/* Safe Part - Highlight mentions */}
                          {replyText
                            .slice(0, maxChars)
                            .split(/(@\w+)/g)
                            .map((part, i) =>
                              part.startsWith("@") ? (
                                <span key={`safe-${i}`} className="text-blue-500">
                                  {part}
                                </span>
                              ) : (
                                <span key={`safe-${i}`} className="text-black">
                                  {part}
                                </span>
                              ),
                            )}

                          {/* Overflow Part */}
                          {replyText.length > maxChars && (
                            <span className="text-red-500">
                              {replyText.slice(maxChars)}
                            </span>
                          )}
                        </div>

                        <div
                          ref={editableRef}
                          contentEditable
                          suppressContentEditableWarning
                          data-placeholder="Post Your Reply"
                          className={`relative w-full min-h-[28px] border-none outline-none text-sm bg-transparent text-transparent placeholder-gray-500 whitespace-pre-wrap break-words py-1 ${replyText.length > maxChars
                              ? "caret-red-500"
                              : "caret-black"
                            }`}
                          style={{ lineHeight: "1.5" }}
                          onInput={(e) => {
                            const target = e.currentTarget as HTMLDivElement;
                            // Protect the username mention
                            protectUsername(target);
                            // keep plain text in state for submission
                            const text = target.textContent || "";
                            setReplyText(text);

                            // Detect mentions – only show dropdown when there is an @ before cursor
                            const sel = window.getSelection();
                            if (sel && sel.rangeCount > 0) {
                              const range = sel.getRangeAt(0);
                              // Cursor position as character offset in full text (contentEditable can have multiple nodes)
                              let cursorPos = 0;
                              try {
                                const preRange = document.createRange();
                                preRange.setStart(target, 0);
                                preRange.setEnd(
                                  range.startContainer,
                                  range.startOffset,
                                );
                                cursorPos = preRange.toString().length;
                              } catch {
                                cursorPos = 0;
                              }

                              const textBeforeCursor = text.slice(0, cursorPos);
                              const lastAt = textBeforeCursor.lastIndexOf("@");

                              if (lastAt !== -1) {
                                // Check if @ is not part of the locked username
                                const usernameSpan = target.querySelector(
                                  'span[data-username="locked"]',
                                );
                                const usernameStart = usernameSpan
                                  ? (target.textContent?.indexOf(
                                    usernameSpan.textContent || "",
                                  ) ?? -1)
                                  : -1;

                                if (
                                  lastAt < usernameStart ||
                                  lastAt >=
                                  usernameStart +
                                  (usernameSpan?.textContent?.length || 0)
                                ) {
                                  const segmentAfterAt = textBeforeCursor.slice(
                                    lastAt + 1,
                                    cursorPos,
                                  );
                                  // Only show dropdown when there is no space between @ and cursor (user is typing a mention)
                                  const hasSpaceInMention =
                                    segmentAfterAt.indexOf(" ") !== -1;
                                  setLastAtPos(lastAt);
                                  setMentionQuery(segmentAfterAt.trim());
                                  setShowMentions(!hasSpaceInMention);
                                } else {
                                  setShowMentions(false);
                                }
                              } else {
                                setShowMentions(false);
                              }
                            }

                            // Removed auto-resize: wrapped in overflow-y-auto instead
                          }}
                          onKeyDown={(e) => {
                            // Prevent deletion of username when cursor is at the start
                            if (
                              (e.key === "Backspace" || e.key === "Delete") &&
                              editableRef.current
                            ) {
                              const sel = window.getSelection();
                              if (sel && sel.rangeCount > 0) {
                                const range = sel.getRangeAt(0);
                                const usernameSpan =
                                  editableRef.current.querySelector(
                                    'span[data-username="locked"]',
                                  );
                                if (usernameSpan) {
                                  // Check if trying to delete the username
                                  if (
                                    range.startContainer === usernameSpan ||
                                    range.startContainer.parentNode ===
                                    usernameSpan ||
                                    (range.startOffset === 0 &&
                                      range.startContainer ===
                                      editableRef.current.firstChild)
                                  ) {
                                    // Check if cursor is at or before the username
                                    const rangeBefore = document.createRange();
                                    rangeBefore.setStartBefore(usernameSpan);
                                    rangeBefore.setEnd(
                                      range.startContainer,
                                      range.startOffset,
                                    );
                                    if (
                                      rangeBefore.toString().trim() === "" ||
                                      range.startOffset === 0
                                    ) {
                                      e.preventDefault();
                                      return;
                                    }
                                  }
                                }
                              }
                            }
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              // call submit — handleReplySubmit expects React.FormEvent
                              handleReplySubmit(new Event("submit") as any);
                            }
                          }}
                          onPaste={(e) => {
                            // Prevent pasting over the username
                            e.preventDefault();
                            const text = e.clipboardData.getData("text/plain");
                            const sel = window.getSelection();
                            if (sel && sel.rangeCount > 0) {
                              const range = sel.getRangeAt(0);
                              const usernameSpan =
                                editableRef.current?.querySelector(
                                  'span[data-username="locked"]',
                                );
                              if (
                                usernameSpan &&
                                range.intersectsNode(usernameSpan)
                              ) {
                                // If trying to paste over username, move cursor after it
                                range.setStartAfter(usernameSpan);
                                range.setEndAfter(usernameSpan);
                                sel.removeAllRanges();
                                sel.addRange(range);
                              }
                              insertTextAtCursor(text);
                              if (editableRef.current) {
                                setReplyText(editableRef.current.textContent || "");
                              }
                            }
                          }}
                        />
                      </div>
                    </div>
                    {/* Mention dropdown */}
                    {showMentions && mentionData?.searchUsersForMention && (
                      <div
                        ref={mentionDropdownRef}
                        className="absolute left-0 top-full mt-2 w-64 border border-white bg-white rounded-md shadow-lg z-50 max-h-48 overflow-y-auto scrollbar-hidden"
                      >
                        {mentionData.searchUsersForMention
                          .filter((u) =>
                            u.username
                              .toLowerCase()
                              .includes(debouncedMentionQuery.toLowerCase()),
                          )
                          .map((u) => {
                            return (
                              <div
                                key={u.id}
                                tabIndex={-1}
                                className="flex items-center p-2 hover:bg-gray-100 cursor-pointer"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectMention(u.username);
                                }}
                              >
                                {u?.profileImage ? (
                                  <Image
                                    src={
                                      getImageUrl(u?.profileImage) ??
                                      "/default-avatar.png"
                                    }
                                    alt={u.name}
                                    width={32}
                                    height={32}
                                    unoptimized
                                    className="rounded-full"
                                  />
                                ) : (
                                  <TextShowOnProfile
                                    firstLetter={
                                      u?.name?.charAt(0)?.toUpperCase() ?? "A"
                                    }
                                    className="w-8 h-8 rounded-full bg-btnColor flex items-center justify-center text-white"
                                  />
                                )}
                                <div className="ml-2">
                                  <p className="text-sm font-medium text-[#1C1C1C] flex items-center gap-2">
                                    {u.name}
                                    {u.verifiedBadge && <VerifiedBadge />}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    @{u.username}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                    {files.length > 0 && (
                      <div className="flex-shrink-0 flex items-center gap-1">
                        {files.map((file, idx) => (
                          <div
                            key={idx}
                            className="relative w-12 h-12 rounded-lg overflow-hidden border border-gray-200 bg-gray-50"
                          >
                            {file.type.startsWith("image/") ? (
                              <Image
                                src={URL.createObjectURL(file)}
                                alt={file.name}
                                fill
                                className="object-cover"
                                unoptimized
                                sizes="48px"
                              />
                            ) : (
                              <span
                                className="text-[10px] p-1 truncate block w-full h-full"
                                title={file.name}
                              >
                                {file.name}
                              </span>
                            )}
                            <button
                              type="button"
                              className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-black/70 text-white rounded-full flex items-center justify-center hover:bg-red-500 transition cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFiles([]);
                              }}
                            >
                              <IoCloseCircle size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <label className="flex-shrink-0 mb-1 cursor-pointer text-[#3F51B5] hover:opacity-80">
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setFiles([e.target.files[0]]);
                          e.target.value = "";
                        }
                      }}
                    />
                    <MdImage size={22} />
                  </label>
                  <div className="relative flex-shrink-0 ">
                    <button
                      ref={pickerBtnRef}
                      type="button"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        if (pickerBtnRef.current) {
                          const rect = pickerBtnRef.current.getBoundingClientRect();
                          setEmojiPickerPosition({
                            top: rect.top - 420,
                            left: Math.max(0, window.innerWidth / 2 - 200),
                          });
                        }
                        setShowEmojiPicker((prev) => !prev);
                      }}
                      className="text-[#3F51B5] hover:opacity-80"
                    >
                      <FaRegSmile size={22} />
                    </button>
                    {showEmojiPicker &&
                      emojiPickerPosition &&
                      typeof window !== "undefined" &&
                      createPortal(
                        <>
                          <div
                            className="fixed inset-0 z-40 bg-transparent"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowEmojiPicker(false);
                              setEmojiPickerPosition(null);
                            }}
                          />
                          <div
                            className="fixed z-[60] max-w-[90vw] sm:max-w-[400px]"
                            style={{
                              top: emojiPickerPosition.top + "px",
                              left: emojiPickerPosition.left + "px",
                            }}
                          >
                            <div
                              className="bg-white rounded-lg shadow-lg"
                              style={{ maxHeight: "400px", overflow: "auto" }}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <EmojiPickerElement
                                onEmojiClick={(emoji) => {
                                  insertTextAtCursor(emoji);
                                  setReplyText(
                                    editableRef.current?.textContent || "",
                                  );
                                  if (editableRef.current)
                                    setCaretToEnd(editableRef.current);
                                  setShowEmojiPicker(false);
                                  setEmojiPickerPosition(null);
                                }}
                              />
                            </div>
                          </div>
                        </>,
                        document.body,
                      )}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={
                    !replyText.trim() ||
                    addingReply ||
                    replyText.length > maxChars
                  }
                  className="flex-shrink-0 bg-[#3F51B5] text-white px-4 py-2 text-sm font-medium rounded-full mb-[2px] hover:bg-[#334191] disabled:opacity-50 transition"
                >
                  {addingReply ? "..." : "Reply"}
                </button>
              </form>
            </div>
          )}
        </div>
        {/* More Options Button - show when user can delete; hide when comment already removed */}
        {canDelete && !isCommentRemoved && (
          <div className="absolute top-4 right-0 z-50">
            <button
              ref={menuButtonRef}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowMenu((prev) => {
                  const next = !prev;
                  if (next) {
                    updateMenuPosition(e.currentTarget);
                  } else {
                    setMenuPosition(null);
                  }
                  return next;
                });
              }}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              className={`text-sm transition-opacity pointer-events-auto ${isHovered ? "opacity-100" : "opacity-0"
                }`}
            >
              <MoreThreeDotIcon color="#3F51B5" />
            </button>

            {/* Dropdown Menu */}
            {showMenu &&
              menuPosition &&
              createPortal(
                <div
                  ref={menuRef}
                  className="fixed w-52 py-3 bg-white px-2 shadow-md rounded-lg flex flex-col items-start justify-center border border-gray-200 z-[80]"
                  style={{
                    top: menuPosition.top,
                    left: menuPosition.left,
                    transform: menuPosition.openUp ? "translateY(-100%)" : "none",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onDeleteComment?.(
                        comment.id,
                        "parentId" in comment
                          ? (comment.parentId ?? undefined)
                          : undefined,
                      );
                      setShowMenu(false);
                      setMenuPosition(null);
                    }}
                    className="flex items-center gap-3  px-4 py-2 cursor-pointer text-sm text-gray-700 "
                  >
                    <MenuDeleteIcon />
                    Delete
                  </button>
                  <div className="w-full border-b border-b-gray-200" />
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      // TODO: Implement pin to profile functionality
                      setShowMenu(false);
                      setMenuPosition(null);
                    }}
                    className="flex items-center gap-3 px-4 py-2 cursor-pointer text-sm text-gray-700"
                  >
                    <MdPushPin className="w-5 h-5" />
                    pin to your profile
                  </button>
                  <div className="w-full border-b border-b-gray-200" />
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      // TODO: Implement pin to profile functionality
                      setShowMenu(false);
                      setMenuPosition(null);
                    }}
                    className="flex items-center gap-3 px-4 py-2 cursor-pointer text-sm text-gray-700"
                  >
                    <MenuReportIcon />
                    Report
                  </button>
                </div>,
                document.body,
              )}
          </div>
        )}
        {showLoginModal && (
          <LoginModal
            showLoginModal={showLoginModal}
            setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
          />
        )}

        {/* Comment media full-screen modal (like profile media tab) */}
        {commentImageModalOpen && commentImageModalUrl && (
          <div
            className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center"
            onClick={closeCommentImageModal}
          >
            <div className="absolute top-4 right-4 z-50">
              <button
                onClick={closeCommentImageModal}
                className="hover:bg-white/20 p-2 rounded-full transition-colors"
                aria-label="Close image"
              >
                <IoCloseCircle className="text-white" size={28} />
              </button>
            </div>
            <div
              className="relative w-full h-full flex items-center justify-center px-4 py-20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative flex items-center justify-center max-w-4xl max-h-[85vh]">
                <Image
                  src={commentImageModalUrl}
                  alt={comment?.authorUser?.name ?? "Comment image"}
                  width={1200}
                  height={1200}
                  className="object-contain max-h-full max-w-full rounded-lg"
                  unoptimized
                />
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Replies: one level only — same indent for all (sibling of row so no staircase) */}
      {showReplies && !hideRepliesInline && (
        <div
          className="mt-2 w-full"
          style={{ marginLeft: 0, paddingLeft: 0 }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {commentsLoading && replies.length === 0 && (
            <p className="text-xs text-gray-500">Loading replies...</p>
          )}
          {commentsError && (
            <p className="text-xs text-red-500">Failed to load replies.</p>
          )}
          {(() => {
            const commentReplies = (
              comment as Comment & { replies?: Comment[] }
            ).replies;
            const fromList =
              commentReplies &&
                Array.isArray(commentReplies) &&
                commentReplies.length > 0
                ? commentReplies
                : null;
            const directReplies =
              fromList ??
              (replies.length > 0
                ? replies
                : (commentsReplyData?.getCommentReplies?.comments ?? []));

            if (directReplies.length === 0 && !commentsLoading) return null;

            return (
              <div
                className="space-y-1 w-full"
                style={{ marginLeft: 0, paddingLeft: 0 }}
              >
                {directReplies.map((reply: Comment) => (
                  <CommentCard
                    key={reply.id}
                    comment={reply}
                    postId={postId}
                    depth={depth + 1}
                    maxIndentDepth={1}
                    child="Child"
                    readOnly={readOnly}
                    post={post}
                    onDeleteComment={onDeleteComment}
                    onRepliesLoaded={onRepliesLoaded}
                    onReplyClick={onReplyClick}
                    parentCommentAuthorId={
                      comment.authorUser?.id ??
                      ("authorCompany" in comment && comment.authorCompany?.id
                        ? comment.authorCompany.id
                        : null)
                    }
                  />
                ))}
              </div>
            );
          })()}
        </div>
      )}
    </>
  );
};

export default CommentCard;
