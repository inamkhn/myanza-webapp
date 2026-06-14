import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { ADD_COMMENT, SEARCH_USER_FOR_MENTION } from "@/lib/graphql/apis";
import { formatPostTime, getImageUrl } from "@/utils/Helper";
import {
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { useMutation, useQuery } from "@apollo/client/react";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "@/redux/store";
import { identityVerification } from "@/utils/enum";
import { CameraIcon, CloseButtonWithoutBorderIcon, EmojiIcon, SendIcon, VerifiedBadge } from "@/components/icons";

interface UserInfoProps {
  name: string;
  location?: string;
  time: string;
  avatar: string | null;
  content: string;
  replyingTo?: string;
  postId: string;
  verifiedBadge: Boolean,
  setCommentModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setNewComment: () => void; // ✅ Callback to increment comment count
}

/** Below md: 5 lines per step; md+: 7 lines per step (matches previous line-clamp-5 / md:line-clamp-7). */
const MODAL_POST_BODY_MD_MIN = "(min-width: 768px)";


const MediaCardUserInfo: React.FC<UserInfoProps> = ({
  name,
  location,
  time,
  avatar,
  content,
  replyingTo,
  postId,
  verifiedBadge,
  setCommentModalOpen,
  setNewComment,
}) => {
  const router = useRouter();
  const firstLetter = name.charAt(0).toUpperCase();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [text, setText] = useState<string>("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const replyHighlightRef = useRef<HTMLDivElement | null>(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);
  const postBlockRef = useRef<HTMLDivElement>(null);
  /** Full-height sibling for overflow checks (same pattern as PostCard; line-clamp breaks scrollHeight). */
  const postBodyMeasureRef = useRef<HTMLDivElement | null>(null);
  const postBodyClampRef = useRef<HTMLDivElement | null>(null);
  const [postBodyLinesChunk, setPostBodyLinesChunk] = useState(5);
  const [postBodyClampLines, setPostBodyClampLines] = useState(5);
  const [postBodyHasOverflow, setPostBodyHasOverflow] = useState(false);
  const [threadConnectorPx, setThreadConnectorPx] = useState(32);
  const [emojiPickerPos, setEmojiPickerPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [alert, setAlert] = useState<string>("");

  const attachmentPreviewUrl = useMemo(() => {
    const f = files[0];
    if (!f || !f.type.startsWith("image/")) return null;
    return URL.createObjectURL(f);
  }, [files]);

  useEffect(() => {
    return () => {
      if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl);
    };
  }, [attachmentPreviewUrl]);

  const maxChars = 2500;

  const isIdentityVerificationPending =
    currentUser?.profile &&
    "identityVerificationStatus" in currentUser.profile &&
    (currentUser.profile as { identityVerificationStatus?: string })
      ?.identityVerificationStatus ===
    identityVerification.PENDING_IDENTITY_VERIFICATION;

  const charCount = text.length;
  const progress = Math.min((charCount / maxChars) * 100, 100);

  /** ~12 lines visible; beyond that the field scrolls with the caret pinned to the bottom. */
  const REPLY_VISIBLE_LINES = 12;

  const syncReplyHighlightScroll = (scrollTop: number) => {
    const hl = replyHighlightRef.current;
    if (hl) hl.scrollTop = scrollTop;
  };

  const sizeReplyTextareaAndScrollToCaret = (
    el: HTMLTextAreaElement,
    scrollToEnd = true,
  ) => {
    el.style.height = "auto";
    const cs = window.getComputedStyle(el);
    let lh = parseFloat(cs.lineHeight);
    if (Number.isNaN(lh)) {
      lh = parseFloat(cs.fontSize || "14") * 1.5;
    }
    const maxH = lh * REPLY_VISIBLE_LINES;
    el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
    if (scrollToEnd) {
      el.scrollTop = el.scrollHeight;
      syncReplyHighlightScroll(el.scrollTop);
    }
  };

  const { data } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: mentionQuery, limit: 10 },
    skip: !mentionQuery || mentionQuery.trim().length === 0 || !showMentions, // Only run when user has typed "@" and is searching
  });

  // ✅ Add Comment Mutation
  const [addComment, { loading: addingReply }] = useMutation(ADD_COMMENT);

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    const hasFiles = files.length > 0;
    if ((!content && !hasFiles) || content.length > maxChars) return;
    try {
      await addComment({
        variables: {
          postId,
          content,
          files,
          // parentId: comment.id,
        },
      });
      setCommentModalOpen(false);
      setText("");
      setFiles([]);
      setNewComment(); // ✅ Increment comment count
    } catch (error) {
      // Silently fail for now; consider surfacing a toast
      console.error("Create post error:", error);
      // Check if error is "Identity verification required"
      let errorMessage = "";
      let errorCode: string | undefined = undefined;

      if (error instanceof Error) {
        errorMessage = error.message;
      }
      // GraphQL/Apollo error handling for unknown error object
      const apolloError = error as {
        graphQLErrors?: Array<{
          message?: string;
          extensions?: { code?: string };
        }>;
        networkError?: { message?: string };
        extensions?: { code?: string };
      };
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

  const trimmedReply = text.trim();
  const hasReplyPayload = trimmedReply.length > 0 || files.length > 0;
  const replyTextOverLimit = trimmedReply.length > maxChars;
  const replyButtonDisabled =
    !hasReplyPayload ||
    replyTextOverLimit ||
    addingReply ||
    isIdentityVerificationPending;

  // Insert mention into textarea
  const handleSelectMention = (username: string) => {
    setTimeout(() => {
      if (!textareaRef.current || lastAtPos === null) return;

      const value = text;
      const cursorPos = textareaRef?.current.selectionStart;

      const before = value.slice(0, lastAtPos);
      const after = value.slice(cursorPos); // ✅ take from cursor, not from lastAtPos+query.length+1

      const newValue = `${before}@${username} ${after}`;
      textareaRef.current.value = newValue;
      setText(newValue);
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

  // Auto-remove alert Text after 3 seconds
  useEffect(() => {
    if (files.length === 0) return;

    // create a timer for the latest file
    const timer = setTimeout(() => {
      setAlert(""); // remove the oldest file
    }, 3000); // 5s → change as needed

    return () => clearTimeout(timer);
  }, [files]);

  // Detect mentions
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    const value = e.target.value;

    // if (value.length <= maxChars) {
    setText(value);

    const cursorPos = e.target.selectionStart;
    const lastAt = value.lastIndexOf("@", cursorPos - 1);

    if (lastAt !== -1) {
      setLastAtPos(lastAt); // ✅ must always update
      const query = value.slice(lastAt + 1, cursorPos).trim();
      setMentionQuery(query);
      setShowMentions(query.length >= 1);
    } else {
      setShowMentions(false);
    }
    // }
  };

  useLayoutEffect(() => {
    if (!showEmojiPicker) {
      setEmojiPickerPos(null);
      return;
    }

    const update = () => {
      const btn = emojiButtonRef.current;
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const pickerWidth = Math.min(400, window.innerWidth * 0.9);
      const pad = 8;

      // Reply modal only: open below the emoji icon and to its right (not above / left-aligned).
      const top = rect.bottom + pad;
      let left = rect.right + pad;
      if (left + pickerWidth > window.innerWidth - pad) {
        left = Math.max(pad, window.innerWidth - pickerWidth - pad);
      }

      const spaceBelow = window.innerHeight - rect.bottom - pad * 2;
      const estHeight = 420;
      const maxHeight = Math.min(estHeight, Math.max(160, spaceBelow));

      setEmojiPickerPos({ top, left, width: pickerWidth, maxHeight });
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [showEmojiPicker]);

  useLayoutEffect(() => {
    const el = postBlockRef.current;
    if (!el) return;
    const gapPx = 12;
    const topAvatarPx = 40;
    const update = () => {
      const postH = el.getBoundingClientRect().height;
      setThreadConnectorPx(Math.max(8, postH + gapPx - topAvatarPx));
    };
    update();
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [content, replyingTo, name, location, time]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia(MODAL_POST_BODY_MD_MIN);
    const sync = () => setPostBodyLinesChunk(mq.matches ? 7 : 5);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setPostBodyClampLines(postBodyLinesChunk);
  }, [postId, content, postBodyLinesChunk]);

  useLayoutEffect(() => {
    const clamped = postBodyClampRef.current;
    const natural = postBodyMeasureRef.current;
    if (!clamped || !content?.trim()) {
      setPostBodyHasOverflow(false);
      return;
    }

    const measure = () => {
      const c = postBodyClampRef.current;
      const n = postBodyMeasureRef.current;
      if (!c || !content?.trim()) {
        setPostBodyHasOverflow(false);
        return;
      }
      const hasOverflow =
        n != null
          ? n.scrollHeight > c.clientHeight + 2
          : c.scrollHeight > c.clientHeight + 2;
      setPostBodyHasOverflow(hasOverflow);
    };

    measure();
    let nestedRafId = 0;
    const outerRafId = requestAnimationFrame(() => {
      nestedRafId = requestAnimationFrame(measure);
    });
    const ro = new ResizeObserver(measure);
    ro.observe(clamped);
    if (natural) ro.observe(natural);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(outerRafId);
      cancelAnimationFrame(nestedRafId);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [content, postBodyClampLines, postId]);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    sizeReplyTextareaAndScrollToCaret(el, true);
  }, [text]);

  return (
    <div className="relative p-4">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setCommentModalOpen(false);
        }}
        className="absolute top-1 right-1 z-20 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none cursor-pointer"
        aria-label="Close"
      >
        <svg width="20" height="20" viewBox="0 0 26 26" fill="none">
          <path
            d="M18 6L6 18M6 6l12 12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div
        className="w-full max-h-[300px] md:max-h-[350px] lg:max-h-[400px] overflow-y-auto scrollbar-hidden bg-white rounded-lg"
        onClick={(e) => {
          setShowEmojiPicker(false);
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.stopPropagation();
          }
        }}
      >
        {/* Thread: line only between the two avatars (does not extend into reply textarea/images) */}
        <div className="flex min-h-0 gap-3 items-start">
          <div className="flex w-10 shrink-0 flex-col items-center">
            <div className="relative z-10 shrink-0 rounded-full bg-white">
              {avatar ? (
                <Image
                  src={getImageUrl(avatar)}
                  alt={name}
                  className="h-10 w-10 rounded-full object-cover"
                  width={40}
                  height={40}
                  unoptimized
                />
              ) : (
                <TextShowOnProfile firstLetter={firstLetter} />
              )}
            </div>
            <div
              className="flex w-full flex-col items-center px-[19px] py-2" 
              style={{
                height: threadConnectorPx,
                minHeight: 8,
              }}
              aria-hidden
            >
              <div className="h-full w-px bg-gray-300" />
            </div>
            <div className="relative z-10 shrink-0 rounded-full bg-white">
              {currentUser?.profile?.profileImage ? (
                <Image
                  src={getImageUrl(currentUser?.profile?.profileImage)}
                  alt={currentUser.profile.name || "User"}
                  className="h-10 w-10 rounded-full object-cover"
                  width={40}
                  height={40}
                  unoptimized
                />
              ) : (
                <TextShowOnProfile
                  firstLetter={
                    currentUser?.profile?.name?.charAt(0).toUpperCase() || "U"
                  }
                  width={10}
                  height={10}
                />
              )}
            </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            <div ref={postBlockRef} className="relative pr-2 md:pr-4">
              <div className="flex flex-col text-sm text-[#1C1C1C]">
                <div className="flex items-center justify-start">
                <h2 className="mr-2 font-semibold">{name}</h2>
                 {verifiedBadge ? <VerifiedBadge/> : ""}
                </div>
                <div className="flex">
                {location && (
                  <span className="mr-2 text-gray-500">{location}</span>
                )}
                <span className="text-gray-400">• {formatPostTime(time)}</span>
                </div>
              </div>

              {/* overflow-hidden: full-height measure layer must not extend the modal’s scroll height */}
              <div className="relative mt-1 min-w-0 overflow-hidden">
                <div
                  ref={postBodyMeasureRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 -z-[1] w-full select-none text-sm text-black break-words whitespace-pre-wrap"
                  style={{
                    visibility: "hidden",
                    height: "auto",
                    overflow: "visible",
                  }}
                >
                  {content}
                </div>
                <div
                  ref={postBodyClampRef}
                  className="text-sm text-black break-words whitespace-pre-wrap"
                  style={{
                    display: "-webkit-box",
                    WebkitBoxOrient: "vertical",
                    WebkitLineClamp: postBodyClampLines,
                    overflow: "hidden",
                  }}
                >
                  {content}
                </div>
                {(postBodyHasOverflow ||
                  postBodyClampLines > postBodyLinesChunk) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (postBodyHasOverflow) {
                        setPostBodyClampLines((n) => n + postBodyLinesChunk);
                      } else {
                        setPostBodyClampLines(postBodyLinesChunk);
                      }
                    }}
                    className="mt-1 text-sm font-medium text-[#3F51B5] hover:underline"
                    aria-expanded={postBodyClampLines > postBodyLinesChunk}
                  >
                    {postBodyHasOverflow ? "See more" : "See less"}
                  </button>
                )}
              </div>
              {replyingTo && (
                <p className="mt-1 text-sm text-gray-600">
                  Replying to{" "}
                  <span className="font-medium text-[#3F51B5]">@{replyingTo}</span>
                </p>
              )}
            </div>

            <div className="relative w-full">
              {/* Highlight Layer */}
              <div
                ref={replyHighlightRef}
                className="pointer-events-none absolute left-0 top-0 max-h-[8lh] w-full overflow-y-auto overflow-x-hidden scrollbar-hidden whitespace-pre-wrap break-words p-2 text-sm"
                style={{ lineHeight: "1.5" }}
              >
                {/* ✅ Safe part */}
                {text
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

                {/* 🔴 Overflow part */}
                {charCount > maxChars && (
                  <span className="text-red-500">{text.slice(maxChars)}</span>
                )}
              </div>

              {/* Transparent textarea */}
              <textarea
                ref={textareaRef}
                placeholder="Post your reply"
                readOnly={isIdentityVerificationPending}
                className={`max-h-[8lh] min-h-[1lh] w-full resize-none overflow-y-auto overflow-x-hidden bg-transparent p-2 text-sm text-transparent outline-none placeholder-gray-400 scrollbar-hidden ${charCount > maxChars ? "caret-red-500 scrollbar-hidden" : "caret-black scrollbar-hidden"
                  } ${isIdentityVerificationPending ? "cursor-not-allowed scrollbar-hidden" : " scrollbar-hidden"}`}
                style={{ lineHeight: "1.5" }}
                rows={1}
                onScroll={(e) => {
                  syncReplyHighlightScroll(e.currentTarget.scrollTop);
                }}
                onFocus={() => {
                  if (isIdentityVerificationPending) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    textareaRef.current?.blur();
                  }
                }}
                value={text}
                onChange={handleTextChange}
              />

              {files.length > 0 && (
                <div className="mt-2 w-full max-w-full">
                  {files[0].type.startsWith("image/") && attachmentPreviewUrl ? (
                    <div className="relative inline-block h-20 w-[100px] overflow-hidden rounded-lg border border-gray-200 bg-neutral-100 shadow-sm sm:h-24 sm:w-[120px]">
                      {/* eslint-disable-next-line @next/next/no-img-element -- blob preview */}
                      <img
                        src={attachmentPreviewUrl}
                        alt={files[0].name || "Attachment preview"}
                        className="h-full w-full object-cover"
                      />
                      <button
              type="button"
              className="absolute top-0.5 right-0.5 cursor-pointer rounded-full p-1 bg-black/55"
              onClick={(e) => {
                e.stopPropagation();
                setFiles([]);
              }}
            >
              <CloseButtonWithoutBorderIcon width={12} height={12} className=" hidden md:block" />
              <CloseButtonWithoutBorderIcon width={10} height={10} className=" block md:hidden" />
            </button>
            
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-neutral-50 px-3 py-2 text-xs text-gray-700">
                      <span className="truncate">{files[0].name}</span>
                      <button
                        type="button"
                        className="shrink-0 text-[#3F51B5] hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFiles([]);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {alert && <span className="mt-1 block text-red-400">{alert}</span>}
                </div>
              )}

              {/* Mention dropdown */}
              {showMentions && (
                <div className="absolute left-0 top-full z-50 mt-1 max-h-48 w-64 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
                  {data?.searchUsersForMention
                    .filter((u) =>
                      u.username.toLowerCase().includes(mentionQuery.toLowerCase()),
                    )
                    .map((u) => {
                      return (
                        <div
                          key={u.id}
                          tabIndex={-1}
                          className="flex cursor-pointer items-center p-2 hover:bg-gray-100"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectMention(u.username);
                          }}
                        >
                          <Image
                            src={
                              getImageUrl(u?.profileImage) ?? "/default-avatar.png"
                            }
                            alt={u.name}
                            width={32}
                            height={32}
                            className="rounded-full"
                            unoptimized
                          />
                          <div className="ml-2">
                            <p className="text-sm font-medium text-[#1C1C1C]">
                              {u.name}
                            </p>
                            <p className="text-xs text-gray-500">@{u.username}</p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Icons + Reply button */}


        {showEmojiPicker &&
          emojiPickerPos &&
          typeof document !== "undefined" &&
          createPortal(
            <>
              <div
                className="fixed inset-0 z-[10040] bg-transparent"
                aria-hidden
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowEmojiPicker(false);
                }}
              />
              <div
                className="fixed z-[10050] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl"
                style={{
                  top: emojiPickerPos.top,
                  left: emojiPickerPos.left,
                  width: emojiPickerPos.width,
                  maxHeight: emojiPickerPos.maxHeight,
                }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <EmojiPickerElement
                  className="w-full"
                  style={{
                    width: "100%",
                    maxHeight: emojiPickerPos.maxHeight,
                  }}
                  onEmojiClick={(emoji: string) => {
                    if (textareaRef.current) {
                      const cursorPos = textareaRef.current.selectionStart;
                      const value = text;
                      const newValue =
                        value.slice(0, cursorPos) + emoji + value.slice(cursorPos);
                      setText(newValue);
                      setTimeout(() => {
                        textareaRef.current!.focus();
                        textareaRef.current!.selectionStart =
                          textareaRef.current!.selectionEnd =
                          cursorPos + emoji.length;
                      }, 0);
                    }
                    setShowEmojiPicker(false);
                  }}
                />
              </div>
            </>,
            document.body,
          )}
      </div>

      <div className="flex items-center justify-between mt-2">
        <div className="flex gap-3 items-center">
          <button type="button" className="text-gray-500 hover:text-gray-700">
            {/* Upload button */}
            <label
              className={`${isIdentityVerificationPending
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer text-gray-500 hover:text-gray-700"
                }`}
              onClick={(e) => {
                if (isIdentityVerificationPending) {
                  e.preventDefault();
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                }
              }}
            >
              <input
                className="cursor-pointer"
                type="file"
                accept="image/*"
                multiple={false}
                hidden
                disabled={isIdentityVerificationPending}
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    const file = e.target.files[0];

                    setFiles(() => [file]); // replace with only this file
                    if (e.target.files.length > 1) {
                      setAlert("You can upload only one image");
                    }

                    e.target.value = ""; // allow reselecting same file
                  }
                }}
              />
              <div className="block md:hidden">
                <CameraIcon width={20} height={20} />
              </div>
              <div className="hidden md:block">
                <CameraIcon width={22} height={22} />
              </div>
              
            </label>
          </button>

          <div className="relative h-5">
            <button
              ref={emojiButtonRef}
              className="cursor-pointer"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isIdentityVerificationPending) {
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                  return;
                }
                setShowEmojiPicker((prev) => !prev);
              }}
            >
              <div className="block md:hidden">
                <EmojiIcon width={20} height={20} />
              </div>
              <div className="hidden md:block">
                <EmojiIcon width={22} height={22} />
              </div>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* Progress Circle */}
          <div className="flex items-center justify-end">
            {/* <div className="flex items-center justify-center relative"> */}
              {/* <svg className="w-8 h-8">
                <circle
                  className="text-gray-200"
                  strokeWidth="3"
                  stroke="currentColor"
                  fill="transparent"
                  r="12"
                  cx="16"
                  cy="16"
                />
                <circle
                  className="text-blue-600"
                  strokeWidth="3"
                  strokeDasharray={`${2 * Math.PI * 12}`}
                  strokeDashoffset={`${2 * Math.PI * 12 - (progress / 100) * (2 * Math.PI * 12)
                    }`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="12"
                  cx="16"
                  cy="16"
                />
              </svg> */}
              {/* <span className="absolute text-xs font-medium text-[#8E8E8E]">
                {maxChars - charCount}
              </span> */}
            {/* </div> */}
          </div>
          <button
            type="button"
            onClick={(e) => {
              if (isIdentityVerificationPending) {
                e.preventDefault();
                window.dispatchEvent(
                  new CustomEvent("showIdentityVerificationPopup"),
                );
                return;
              }
              handleReplySubmit(e as unknown as React.FormEvent);
            }}
            disabled={replyButtonDisabled}
            className={`inline-flex items-center justify-center rounded-full p-1 text-sm transition-colors ${
              replyButtonDisabled
                ? "cursor-not-allowed"
                : "cursor-pointer text-[#3F51B5] hover:opacity-90"
            }`}
          >
            {addingReply ? (
              <span className="flex h-[25px] w-[25px] items-center justify-center">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#3F51B5] border-t-transparent" />
              </span>
            ) : (
              <>
              <div className="block md:hidden">
                <SendIcon width={25} height={25} stroke={replyButtonDisabled ? "#9CA3AF" : "#3F51B5"} />
              </div>
              <div className="hidden md:block">
                <SendIcon width={27} height={27} stroke={replyButtonDisabled ? "#9CA3AF" : "#3F51B5"} />
              </div>
              </>
            )}
          </button>
        </div>
      </div>
    </div>

  );
};

export default MediaCardUserInfo;
