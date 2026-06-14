"use client";
import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  RepostInput,
  RepostResponse,
  Post,
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { formatPostTime, getImageUrl, highlightText } from "@/utils/Helper";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import PostImagesGrid from "./PostImages";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import {
  openRepostProcessingModal,
  watchPostUntilProcessed,
} from "@/redux/store/slices/uiToastSlice";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { useMutation, useQuery } from "@apollo/client/react";
import {
  REPOST_SINGLE_POST,
  SEARCH_USER_FOR_MENTION,
} from "@/lib/graphql/apis";
import { identityVerification } from "@/utils/enum";
import { CameraIcon, CloseButtonWithoutBorderIcon, EmojiIcon, VerifiedBadge } from "@/components/icons";
import ImageUploader from "../ImageUploader";
import { useRouter } from "next/navigation";
import { IoIosArrowDown } from "react-icons/io";

const VISIBILITY_OPTIONS = ["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"] as const;

interface CommentModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post;
}

interface RepostMediaSlot {
  id: string;
  file: File;
  url: string;
}

const RepostCommentModal: React.FC<CommentModalProps> = ({
  isOpen,
  onClose,
  post,
}) => {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const repostDraftKey =
    user?.profile?.id && post?.id
      ? `repost_draft_${user.profile.id}_${post.id}`
      : null;
  const [comment, setComment] = useState<string>("");
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [repostMedia, setRepostMedia] = useState<RepostMediaSlot[]>([]);
  const [imageLimitError, setImageLimitError] = useState<string | null>(null);
  const [repostError, setRepostError] = useState<string | null>(null);
  const [showDiscardSheet, setShowDiscardSheet] = useState(false);
  const [postVisibility, setPostVisibility] = useState<string>("PUBLIC");
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [visibilityMenuRect, setVisibilityMenuRect] = useState<DOMRect | null>(
    null,
  );
  const visibilityAnchorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (!showVisibilityModal) {
      setVisibilityMenuRect(null);
      return;
    }
    const update = () => {
      const el = visibilityAnchorRef.current;
      setVisibilityMenuRect(el ? el.getBoundingClientRect() : null);
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [showVisibilityModal]);

  useEffect(() => {
    if (!isOpen) {
      setRepostMedia((prev) => {
        for (const m of prev) {
          try {
            URL.revokeObjectURL(m.url);
          } catch {
            /* ignore */
          }
        }
        return [];
      });
      setPostVisibility("PUBLIC");
      setShowVisibilityModal(false);
      setShowDiscardSheet(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !repostDraftKey) return;
    try {
      const raw = localStorage.getItem(repostDraftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        postId?: string;
        comment?: string;
        visibility?: string;
      };
      if (parsed?.postId !== post.id) return;
      if (typeof parsed.comment === "string") setComment(parsed.comment);
      if (typeof parsed.visibility === "string")
        setPostVisibility(parsed.visibility);
    } catch {
      /* ignore */
    }
  }, [isOpen, repostDraftKey, post.id]);

  const imageUploaderImages = repostMedia.map((m) => ({
    url: m.url,
    file: m.file,
  }));
  const [mentionQuery, setMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const maxChars = 2500;
  const maxImages = 5; // ✅ Maximum number of images allowed
  // ✅ Apollo mutation hook
  const [repostMutation, { loading }] = useMutation<
    RepostResponse,
    RepostInput
  >(REPOST_SINGLE_POST);

  // Search user For Mention
  const { data, error } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: mentionQuery, limit: 10 },
    skip: !mentionQuery || mentionQuery.trim().length === 0 || !showMentions, // Only run when user has typed "@" and is searching
  });

  const isIdentityVerificationPending =
    !!user?.profile &&
    "identityVerificationStatus" in user.profile &&
    (user.profile as { identityVerificationStatus?: string })
      ?.identityVerificationStatus ===
      identityVerification.PENDING_IDENTITY_VERIFICATION;

  const handleRequestClose = useCallback(() => {
    if (comment.trim() || repostMedia.length > 0) {
      setShowDiscardSheet(true);
    } else {
      onClose();
    }
  }, [comment, repostMedia, onClose]);

  const handleSaveRepostDraft = useCallback(() => {
    if (repostDraftKey) {
      try {
        localStorage.setItem(
          repostDraftKey,
          JSON.stringify({
            comment,
            visibility: postVisibility,
            postId: post.id,
            savedAt: Date.now(),
          }),
        );
      } catch {
        /* ignore */
      }
    }
    setShowDiscardSheet(false);
    onClose();
  }, [repostDraftKey, comment, postVisibility, post.id, onClose]);

  const handleDiscardRepost = useCallback(() => {
    setRepostMedia((prev) => {
      for (const m of prev) {
        try {
          if (m.url?.startsWith("blob:")) URL.revokeObjectURL(m.url);
        } catch {
          /* ignore */
        }
      }
      return [];
    });
    setComment("");
    setImageLimitError(null);
    setRepostError(null);
    setShowDiscardSheet(false);
    if (repostDraftKey) {
      try {
        localStorage.removeItem(repostDraftKey);
      } catch {
        /* ignore */
      }
    }
    onClose();
  }, [onClose, repostDraftKey]);

  if (!isOpen) return null;

  const handlePost = async () => {
    if (
      user?.profile &&
      "identityVerificationStatus" in user.profile &&
      (user.profile as { identityVerificationStatus?: string })
        ?.identityVerificationStatus ===
        identityVerification.PENDING_IDENTITY_VERIFICATION
    ) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }

    try {
      const { data } = await repostMutation({
        variables: {
          postId: post.id,
          content: comment,
          visibility: postVisibility,
          files: repostMedia.map((m) => m.file),
        },
      });

      const created = data?.repost;
      const apiImages = created?.images ?? [];
      const hasProcessing =
        created &&
        ((created as { processed?: boolean }).processed === false ||
          apiImages.some(
            (img) =>
              img.status === "PROCESSING" ||
              img.status === "PENDING" ||
              !(
                img.mediumUrl ||
                img.largeUrl ||
                img.smallUrl
              ),
          ));

      if (created?.id && created.slug && hasProcessing) {
        dispatch(
          watchPostUntilProcessed({
            postId: created.id,
            slug: created.slug,
            visibility: postVisibility,
          }),
        );
        dispatch(openRepostProcessingModal(created.slug));
      }

      setComment("");
      setRepostMedia((prev) => {
        for (const m of prev) {
          try {
            URL.revokeObjectURL(m.url);
          } catch {
            /* ignore */
          }
        }
        return [];
      });
      setImageLimitError(null); // ✅ Clear error on successful post
      setRepostError(null); // ✅ Clear repost error on success
      if (repostDraftKey) {
        try {
          localStorage.removeItem(repostDraftKey);
        } catch {
          /* ignore */
        }
      }
      onClose();
    } catch (err) {
      console.error("Error reposting:", err);
      // Extract error message from GraphQL error
      let errorMessage = "An error occurred while reposting. Please try again.";

      if (err instanceof Error) {
        errorMessage = err.message;
      } else {
        const apolloError = err as any;
        if (apolloError?.graphQLErrors?.[0]?.message) {
          errorMessage = apolloError.graphQLErrors[0].message;
        } else if (apolloError?.networkError?.message) {
          errorMessage = apolloError.networkError.message;
        } else if (apolloError?.message) {
          errorMessage = apolloError.message;
        }
      }
      if (errorMessage.includes("Identity verification required")) {
        // Redirect to identity verification page
        // Don't close modal - user should come back to continue creating post
        router.push("/identity-verificcation");
      }

      setRepostError(errorMessage);
      // Auto-hide error after 5 seconds
      setTimeout(() => setRepostError(null), 5000);
    }
  };

  const handleEmojiClick = (emoji: string) => {
    setComment((prev) => prev + emoji);
  };

  // Handle upload from ImageUploader component
  const handleUploadFromImageUploader = (file: File) => {
    if (repostMedia.length >= maxImages) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }

    setImageLimitError(null);
    setRepostMedia((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2, 11),
        file,
        url: URL.createObjectURL(file),
      },
    ]);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);

    // ✅ Only process files up to the limit
    const remainingSlots = maxImages - repostMedia.length;
    if (remainingSlots <= 0) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      e.target.value = "";
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    setRepostMedia((prev) => {
      const next = [...prev];
      for (const file of filesToProcess) {
        next.push({
          id: Math.random().toString(36).slice(2, 11),
          file,
          url: URL.createObjectURL(file),
        });
      }
      return next;
    });

    // Show error if user tried to upload more than allowed
    if (files.length > remainingSlots) {
      setImageLimitError(
        `You can only upload up to ${maxImages} images. Only ${remainingSlots} image(s) were added.`,
      );
      setTimeout(() => setImageLimitError(null), 5000);
    } else {
      // Clear any previous errors if all files fit
      setImageLimitError(null);
    }

    e.target.value = "";
  };

  const handleRemoveImage = (index: number) => {
    setRepostMedia((prev) => {
      const m = prev[index];
      if (m?.url?.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(m.url);
        } catch {
          /* ignore */
        }
      }
      return prev.filter((_, i) => i !== index);
    });
    // ✅ Clear error when image is removed (user can now upload again)
    setImageLimitError(null);
  };

  const handleEditImage = (index: number, file: File, previewUrl: string) => {
    setRepostMedia((prev) =>
      prev.map((slot, i) => {
        if (i !== index) return slot;
        if (slot.url.startsWith("blob:")) {
          try {
            URL.revokeObjectURL(slot.url);
          } catch {
            /* ignore */
          }
        }
        return {
          ...slot,
          file,
          url: previewUrl,
        };
      }),
    );
  };

  // Detect mentions
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setComment(value);

    const cursorPos = e.target.selectionStart;

    // 🔹 Detect last @ and #
    const lastAt = value.lastIndexOf("@", cursorPos - 1);

    // 🧠 Detect mention
    if (lastAt !== -1) {
      setLastAtPos(lastAt);
      const query = value.slice(lastAt + 1, cursorPos).trim();
      setMentionQuery(query);
      setShowMentions(query.length >= 1);
    }

    // ❌ None active
    else {
      setShowMentions(false);
    }
  };

  //  Insert mention into textarea
  const handleSelectMention = (username: string) => {
    setTimeout(() => {
      if (!textareaRef.current || lastAtPos === null) return;

      const value = comment;
      const cursorPos = textareaRef?.current.selectionStart;

      const before = value.slice(0, lastAtPos);
      const after = value.slice(cursorPos); // ✅ take from cursor, not from lastAtPos+query.length+1

      const newValue = `${before}@${username} ${after}`;
      textareaRef.current.value = newValue;
      setComment(newValue);
      setShowMentions(false);
      setMentionQuery("");
      setLastAtPos(null);
      // move cursor to right after the inserted username
      const newCursorPos = before.length + username.length + 2;
      textareaRef.current.focus();
      textareaRef.current.selectionStart = newCursorPos;
      textareaRef.current.selectionEnd = newCursorPos;
    }, 0);
  };
  const charCount = comment.length;
  const firstLetter = post?.author?.name?.charAt(0).toUpperCase();
  const loginUserFirstLetter = user?.profile?.name?.charAt(0).toUpperCase();

  return (
    <div
      className="flex w-full max-w-xl max-h-[500px] flex-col overflow-hidden mx-auto bg-white relative rounded-3xl"
      onClick={(e) => {
        e.stopPropagation();
        setShowEmojiPicker(false);
        setShowVisibilityModal(false);
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {showEmojiPicker && (
        <div
          className="absolute inset-0 z-10 bg-transparent"
          aria-hidden
          onClick={() => setShowEmojiPicker(false)}
        />
      )}
      {/* Header */}
      <button
        type="button"
        onClick={handleRequestClose}
        aria-label="Close repost"
        className="absolute top-3 right-3 z-20 text-gray-500 hover:text-gray-800 text-lg"
      >
        <div className="block md:hidden">
        <CloseButtonWithoutBorderIcon className="opacity-80" width={13} height={13} />
        </div>
        <div className="hidden md:block">
        <CloseButtonWithoutBorderIcon className="opacity-80" width={15} height={15} />
        </div>
      </button>

      {/* Avatar + visibility — stays at top; does not scroll with body */}
      <div className="z-10 grid shrink-0 grid-cols-[2.5rem_1fr] items-center gap-3 bg-white px-4 pt-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center">
          {user?.profile?.profileImage ? (
            <Image
              src={getImageUrl(user?.profile?.profileImage)}
              alt="Your avatar"
              width={40}
              height={40}
              unoptimized
              className="rounded-full"
            />
          ) : (
            <TextShowOnProfile firstLetter={loginUserFirstLetter ?? "A"} />
          )}
        </div>
        <div className="min-w-0">
          <div
            className="flex flex-wrap items-center gap-1 text-xs sm:text-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              ref={visibilityAnchorRef}
              className="relative z-10 flex cursor-pointer items-center gap-1 sm:gap-2 bg-[#F2F2F2] px-2 sm:px-3 rounded-2xl py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                setShowVisibilityModal((v) => !v);
              }}
            >
              <span className="text-gray-600 text-xs sm:text-sm whitespace-nowrap">
                {postVisibility
                  .toLowerCase()
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (char) => char.toUpperCase())}
              </span>
              {showVisibilityModal ? (
                <IoIosArrowDown
                  size={14}
                  className="rotate-180 text-black sm:w-5 sm:h-5"
                />
              ) : (
                <IoIosArrowDown className="text-black sm:w-5 sm:h-5" size={14} />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-2 scrollbar-hidden">
        <div className=" items-start">
          <div className="w-10 shrink-0" aria-hidden />
          <div className="relative min-w-0 overflow-visible py-2">
            <div className={`relative w-full`}>
            <div className="absolute top-0 left-0 w-full whitespace-pre-wrap break-words pointer-events-none">
              {/* Safe Part */}
              {comment
                .slice(0, maxChars)
                .split(/([@#][A-Za-z0-9_]+)/g) // 👈 better hashtag + mention matching
                .map((part, i) => {
                  if (part.startsWith("@")) {
                    return (
                      <span key={`mention-${i}`} className="text-blue-500">
                        {part}
                      </span>
                    );
                  } else if (part.startsWith("#")) {
                    return (
                      <span key={`hashtag-${i}`} className="text-blue-500">
                        {part}
                      </span>
                    );
                  } else {
                    return (
                      <span key={`text-${i}`} className="text-black">
                        {part}
                      </span>
                    );
                  }
                })}

              {/* Overflow Part */}
              {comment.length > maxChars && (
                <span className="text-red-500">{comment.slice(maxChars)}</span>
              )}
            </div>
            {user?.profile &&
              (user?.profile?.verifiedBadge ||
                isIdentityVerificationPending) && (
                <textarea
                  ref={textareaRef}
                  value={comment}
                  onChange={handleTextChange}
                  placeholder="Share your thoughts..."
                  readOnly={isIdentityVerificationPending}
                  className={`relative w-full border-none  focus:ring-0 outline-0 resize-none bg-transparent text-transparent placeholder-gray-400 ${
                    charCount > maxChars ? "caret-red-500" : "caret-black"
                  } ${
                    isIdentityVerificationPending ? "cursor-not-allowed" : ""
                  }`}
                  onFocus={() => {
                    if (isIdentityVerificationPending) {
                      window.dispatchEvent(
                        new CustomEvent("showIdentityVerificationPopup"),
                      );
                      textareaRef.current?.blur();
                    }
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  onInput={(e) => {
                    if (isIdentityVerificationPending) return;
                    const target = e.currentTarget;
                    target.style.height = "auto";
                    target.style.height = `${target.scrollHeight}px`;
                  }}
                  rows={1}
                />
              )}
          </div>
          {/* Mention dropdown */}
          {showMentions && (
            <div className="absolute left-0  mt-2 w-64  border border-white bg-white rounded-md shadow-lg z-50 max-h-48 overflow-y-auto">
              {data?.searchUsersForMention
                .filter((u) =>
                  u.username.toLowerCase().includes(mentionQuery.toLowerCase()),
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
                          firstLetter={u?.name?.charAt(0)?.toUpperCase() ?? "A"}
                          width={8}
                          height={8}
                        />
                      )}
                      <div className="ml-2">
                        <p className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1">
                          {u?.name}{" "}
                          <span>{u?.verifiedBadge && <VerifiedBadge />}</span>
                        </p>
                        <p
                          // onMouseDown={() => handleSelectMention(u.username)}
                          className="text-xs text-gray-500"
                        >
                          @{u.username}
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Image Previews - Horizontal Scroll */}
          {repostMedia.length > 0 && (
            <div
              className="max-w-3xl mx-auto mt-2 "
              onClick={(e) => e.stopPropagation()}
            >
              <ImageUploader
                images={imageUploaderImages}
                onUpload={handleUploadFromImageUploader}
                onRemove={handleRemoveImage}
                onEdit={handleEditImage}
                from="RepostModal"
                maxImages={maxImages}
              />
            </div>
          )}

          {/* ✅ Error message for image limit - matches CreatePostContent style */}
          {imageLimitError && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
              <svg
                className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <div className="flex-1">
                <p className="text-sm text-red-700 font-medium">
                  {imageLimitError}
                </p>
              </div>
              <button
                onClick={() => setImageLimitError(null)}
                className="text-red-500 hover:text-red-700 flex-shrink-0"
                aria-label="Dismiss error"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          )}

          {/* Embedded Post */}
          <div className="mt-2 border rounded-xl border-gray-300 overflow-hidden w-full max-w-full">
            <div className="p-3 flex items-start gap-3">
              {post?.author?.profileImage ? (
                <Image
                  src={getImageUrl(post.author.profileImage)}
                  alt={post.author.name ?? "User Avatar"}
                  width={36}
                  height={36}
                  unoptimized
                  className="rounded-full w-10 h-10 flex-shrink-0"
                />
              ) : (
                <TextShowOnProfile firstLetter={firstLetter ?? "A"} />
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-sm text-gray-600 flex-wrap">
                  <p className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1">
                    {post?.author?.name}{" "}
                    <span>
                      {post?.author?.verifiedBadge && <VerifiedBadge />}
                    </span>
                  </p>
                  <span className="whitespace-nowrap">
                    @{post.author.username}
                  </span>
                  <span className="whitespace-nowrap">
                    · {formatPostTime(post?.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-gray-700  break-words overflow-wrap-anywhere">
                  {highlightText(post?.content)}
                </p>

                {post?.images.length > 0 && (
                  <PostImagesGrid images={post?.images} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Footer — pinned below scroll area */}
      <div className="flex-shrink-0 border-t border-gray-100 bg-white px-4 pt-3 pb-4">
        {/* ✅ Error message above action button */}
        {repostError && (
          <div className="mb-2 rounded-lg p-3 flex items-start gap-2">
            <div className="flex-1">
              <p className="text-sm text-red-700 font-medium">{repostError}</p>
            </div>
            <button
              onClick={() => setRepostError(null)}
              className="text-red-500 hover:text-red-700 flex-shrink-0"
              aria-label="Dismiss error"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-3 text-xl text-gray-500 flex-1 min-w-0">
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              className="hidden"
              onChange={handleImageUpload}
              multiple
            />

            <button
              onClick={() => {
                if (isIdentityVerificationPending) {
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                  return;
                }
                // ✅ Don't allow clicking if limit is reached
                if (repostMedia.length >= maxImages) {
                  setImageLimitError(
                    `You can only upload up to ${maxImages} images`,
                  );
                  setTimeout(() => setImageLimitError(null), 5000);
                  return;
                }
                fileInputRef.current?.click();
              }}
              disabled={
                repostMedia.length >= maxImages ||
                !user?.profile ||
                (!user?.profile?.verifiedBadge &&
                  !isIdentityVerificationPending)
              }
              className={`${
                user?.profile &&
                user?.profile?.verifiedBadge &&
                !isIdentityVerificationPending
                  ? "text-[#3F51B5]"
                  : "text-gray-500"
              } ${
                repostMedia.length >= maxImages
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:text-blue-700"
              }`}
              title={
                repostMedia.length >= maxImages
                  ? `Maximum ${maxImages} images allowed`
                  : "Add image"
              }
            >
              <CameraIcon width={20} height={20} />
            </button>

            <div className="relative w-full min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (isIdentityVerificationPending) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  }
                  setShowEmojiPicker((prev) => !prev);
                }}
                disabled={
                  !user?.profile ||
                  (!user?.profile?.verifiedBadge &&
                    !isIdentityVerificationPending)
                }
                className={`${
                  user?.profile &&
                  user?.profile?.verifiedBadge &&
                  !isIdentityVerificationPending
                    ? "text-[#3F51B5]"
                    : "text-gray-500"
                }`}
              >
                <div className="block md:hidden">
                <EmojiIcon width={20} height={20} />
                </div>
                <div className="hidden md:block">
                <EmojiIcon width={22} height={22} />
                </div>
              </button>
              {showEmojiPicker && (
                <div
                  className="absolute bottom-full left-0 right-0 mb-1 z-20 w-full rounded-lg shadow-lg overflow-hidden bg-white"
                  style={{ maxHeight: "400px" }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className="overflow-auto bg-white w-full"
                    style={{ maxHeight: "400px" }}
                  >
                    <EmojiPickerElement
                      onEmojiClick={(emoji) => {
                        handleEmojiClick(emoji);
                        setShowEmojiPicker(false);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handlePost}
            disabled={loading}
            aria-busy={loading}
            aria-label={loading ? "Posting" : undefined}
            className="relative inline-flex items-center justify-center bg-[#3F51B5] text-white px-3 py-1 rounded-full disabled:cursor-wait"
          >
            <span className={loading ? "invisible" : undefined}>Submit</span>
            {loading ? (
              <span
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                aria-hidden
              >
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {showDiscardSheet && (
        <div
          className="absolute inset-0 z-[200] flex items-center justify-center bg-black/60 px-5 rounded-3xl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDiscardSheet(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white px-6 pb-8 pt-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-5 flex h-[68px] w-full items-center justify-center rounded-full">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden
              >
                <path
                  d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"
                  stroke="#3F51B5"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M10 11v6M14 11v6"
                  stroke="#3F51B5"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <circle cx="19" cy="5" r="4" fill="#3F51B5" />
                <path
                  d="M19 3.5v2M19 6.5v.5"
                  stroke="white"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <h2 className="mb-2 text-center text-[20px] font-bold text-gray-900">
              Discard Post?
            </h2>
            <p className="mb-7 text-center text-[14px] leading-snug text-gray-500 px-6">
              You haven&apos;t finished your post yet. What would you like to
              do with it?
            </p>

            <button
              type="button"
              onClick={() => setShowDiscardSheet(false)}
              className="mb-3 w-full cursor-pointer rounded-full bg-[#3F51B5] py-3.5 text-[15px] font-semibold text-white transition active:opacity-80"
            >
              Continue Editing
            </button>

            <button
              type="button"
              onClick={handleSaveRepostDraft}
              className="mb-3 w-full cursor-pointer rounded-full border border-[#3F51B5] py-3.5 text-[15px] font-semibold text-[#3F51B5] transition active:opacity-80"
            >
              Save as Draft
            </button>

            <button
              type="button"
              onClick={handleDiscardRepost}
              className="w-full cursor-pointer py-2 text-[15px] font-semibold text-red-500 transition active:opacity-70"
            >
              Discard Post
            </button>
          </div>
        </div>
      )}

      {showVisibilityModal &&
        visibilityMenuRect &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[10050]"
              aria-hidden
              onClick={() => setShowVisibilityModal(false)}
            />
            <div
              role="listbox"
              aria-label="Post visibility"
              className="fixed z-[10060] min-w-[7.5rem] rounded-lg border border-gray-300 bg-[#F2F2F2] py-2 px-2 shadow-lg"
              style={{
                top: visibilityMenuRect.bottom + 4,
                left: visibilityMenuRect.left,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {VISIBILITY_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="block w-full cursor-pointer rounded px-2 py-1.5 text-left text-xs text-gray-700 hover:bg-gray-200/80 hover:text-[#3F51B5]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPostVisibility(item);
                    setShowVisibilityModal(false);
                  }}
                >
                  {item
                    .toLowerCase()
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}
    </div>
  );
};

export default RepostCommentModal;
