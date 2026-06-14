"use client";
import { ADD_COMMENT, SEARCH_USER_FOR_MENTION } from "@/lib/graphql/apis";
import { useMutation, useQuery } from "@apollo/client/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Comment } from "@/utils/types";
import { FaRegSmile } from "react-icons/fa";
import { MdImage } from "react-icons/md";
import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import { getImageUrl } from "@/utils/Helper";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { useRouter } from "next/navigation";
import { IoCloseCircle } from "react-icons/io5";
import {
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { CameraIcon, CloseButtonWithoutBorderIcon, CloseIcon, EmojiIcon, SendIcon, VerifiedBadge } from "@/components/icons";
import { identityVerification } from "@/utils/enum";
import useIsIOS from "@/lib/hooks/useIsIOS";

interface ReplyBoxTypes {
  postId: string | undefined;
  onPosted?: (newComment: Comment) => Promise<any> | void;
  authorName?: string;
  authorUsername?: string;
  parentId?: string | null;
  variant?: "default" | "compact" | "facebook";
}

const ReplyBox: React.FC<ReplyBoxTypes> = ({
  postId,
  onPosted,
  authorName,
  authorUsername,
  parentId,
  variant = "default",
}) => {
  const router = useRouter();
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const user = useSelector((state: RootState) => state.auth.user);
  // ✅ reply state holds only the text typed AFTER the @username prefix
  // (compact variant shows @username as a static blue span outside the textarea)
  const [reply, setReply] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [alert, setAlert] = useState<string>("");
  const [mentionQuery, setMentionQuery] = useState("");
  const [debouncedMentionQuery, setDebouncedMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const maxChars = 2500;
  const charCount = reply.length;
  const hasContent = reply.trim().length > 0;
  const hasFiles = files.length > 0;
  const canSubmit = hasContent || hasFiles;
  const progress = Math.min((charCount / maxChars) * 100, 100);
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null);
  const [emojiPickerPosition, setEmojiPickerPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const isIdentityVerificationPending =
    user?.profile &&
    "identityVerificationStatus" in user.profile &&
    (user.profile as { identityVerificationStatus?: string })
      ?.identityVerificationStatus ===
      identityVerification.PENDING_IDENTITY_VERIFICATION;

  // Auto-remove alert Text after 3 seconds
  useEffect(() => {
    if (files.length === 0) return;

    // create a timer for the latest file
    const timer = setTimeout(() => {
      setAlert(""); // remove the oldest file
    }, 3000); // 5s → change as needed

    return () => clearTimeout(timer);
  }, [files]);

  // ✅ Debounce mention query - only call API after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMentionQuery(mentionQuery);
    }, 300); // Wait 300ms after user stops typing

    return () => clearTimeout(timer);
  }, [mentionQuery]);

  // ✅ Search user For Mention - uses debounced query
  const { data } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: debouncedMentionQuery, limit: 10 },
    skip:
      !debouncedMentionQuery ||
      debouncedMentionQuery.trim().length === 0 ||
      !showMentions,
  });

  // ✅ Add Comment Mutation
  const [addComment, { loading: addingReply }] = useMutation<{
    addComment: Comment;
  }>(ADD_COMMENT);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlighterRef = useRef<HTMLDivElement | null>(null);
  const composerRootRef = useRef<HTMLDivElement | null>(null);
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const isIOS = useIsIOS();
  const [isFacebookMultiline, setIsFacebookMultiline] = useState(false);
  const [textareaViewportHeight, setTextareaViewportHeight] = useState<
    string | undefined
  >(undefined);
  const facebookFontSize =
    variant === "facebook" && isIOS
      ? "16px"
      : variant === "facebook"
        ? "13px"
        : "14px";

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = "auto";

    if (variant === "facebook" && typeof window !== "undefined") {
      const isMobile = window.innerWidth < 768;
      const maxLines = isMobile ? 4 : 7;
      const computed = window.getComputedStyle(el);
      const fontSize = parseFloat(computed.fontSize) || 14;
      const lineHeight = parseFloat(computed.lineHeight) || fontSize * 1.3;
      const paddingTop = parseFloat(computed.paddingTop) || 0;
      const paddingBottom = parseFloat(computed.paddingBottom) || 0;
      const minHeight = parseFloat(computed.minHeight) || 32;
      const maxHeight = lineHeight * maxLines + paddingTop + paddingBottom;
      const nextHeight = Math.min(el.scrollHeight, maxHeight);

      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
      setTextareaViewportHeight(`${nextHeight}px`);
      setIsFacebookMultiline(
        el.value.includes("\n") || el.scrollHeight > minHeight + 2,
      );
      if (highlighterRef.current) {
        highlighterRef.current.scrollTop = el.scrollTop;
      }
      return;
    }

    el.style.height = `${el.scrollHeight}px`;
    el.style.overflowY = "hidden";
    setTextareaViewportHeight(undefined);
    setIsFacebookMultiline(false);
  };

  useEffect(() => {
    setReply("");
    if (textareaRef.current) {
      textareaRef.current.value = "";
      // move caret to start
      textareaRef.current.selectionStart = 0;
      textareaRef.current.selectionEnd = 0;
    }
  }, [authorUsername]);

  const handleSubmit = async () => {
    const typedText = reply.trim();
    const hasAttachment = files.length > 0;
    if ((!typedText && !hasAttachment) || !postId || typedText.length > maxChars) return;
    // Prepend @username when replying in compact/thread mode.
    const content = authorUsername
      ? typedText
        ? `@${authorUsername} ${typedText}`
        : `@${authorUsername}`
      : typedText;
    try {
      const { data } = await addComment({
        variables: { postId, content, parentId: parentId ?? undefined, files },
      });
      // ✅ Reset to empty — @username prefix is shown as a static span, not in state
      setReply("");
      if (textareaRef.current) {
        textareaRef.current.value = "";
        resizeTextarea();
      }
      setFiles([]);
      if (data?.addComment) {
        await onPosted?.(data.addComment as Comment);
      }
    } catch (err: any) {
      // Optionally show a toast
      const errorMessage =
        err?.message ||
        err?.graphQLErrors?.[0]?.message ||
        err?.networkError?.message ||
        "";
      const errorCode =
        err?.graphQLErrors?.[0]?.extensions?.code || err?.extensions?.code;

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
  
  // Reset textarea height when reply is cleared (e.g. after posting) so it shrinks back
  useEffect(() => {
    if (reply === "" && textareaRef.current) {
      resizeTextarea();
    }
  }, [reply]);

  useEffect(() => {
    if (variant !== "facebook") return;
    const onResize = () => resizeTextarea();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [variant]);

  // Insert mention into textarea
  const handleSelectMention = (username: string) => {
    setTimeout(() => {
      if (!textareaRef.current || lastAtPos === null) return;

      const value = reply;
      const cursorPos = textareaRef?.current.selectionStart;

      const before = value.slice(0, lastAtPos);
      const after = value.slice(cursorPos);

      const newValue = `${before}@${username} ${after}`;
      textareaRef.current.value = newValue;
      setReply(newValue);
      setShowMentions(false);
      setMentionQuery("");
      setLastAtPos(null);
      // move cursor to right after the inserted username
      const newCursorPos = before.length + username.length + 2;
      textareaRef.current.focus();
      textareaRef.current.selectionStart = newCursorPos;
      textareaRef.current.selectionEnd = newCursorPos;

      // auto resize after mention insertion — only for the default variant
      if (variant !== "compact" && textareaRef.current) {
        resizeTextarea();
      }
    }, 0);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setReply(value);

    // auto resize
    if (textareaRef.current) resizeTextarea();

    // Detect mentions
    const cursorPos = e.target.selectionStart;
    const lastAt = value.lastIndexOf("@", cursorPos - 1);

    if (lastAt !== -1) {
      setLastAtPos(lastAt);
      const query = value.slice(lastAt + 1, cursorPos).trim();
      setMentionQuery(query);
      setShowMentions(query.length >= 1);
    } else {
      setShowMentions(false);
    }
  };
  // Compact variant: single row (avatar, rounded grey input, icons) like screenshot
  if (variant === "compact") {
    return (
      <div
        className="flex-1 w-full flex items-end gap-1 md:gap-2 px-3 md:px-4 sticky rounded-2xl"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {user?.profile?.profileImage ? (
          <Image
            src={getImageUrl(user?.profile?.profileImage)}
            alt="User Avatar"
            className="w-8 h-8 md:w-9 md:h-9 rounded-full object-cover cursor-pointer flex-shrink-0 mb-1"
            width={32}
            height={32}
            unoptimized
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/profile/${user?.profile?.username}`);
            }}
          />
        ) : (
          <div
            className="cursor-pointer flex-shrink-0 mb-1"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/profile/${user?.profile?.username}`);
            }}
          >
            <TextShowOnProfile
              firstLetter={user?.profile?.name?.charAt(0).toUpperCase() ?? "A"}
              className="!w-8 !h-8 md:!w-9 md:!h-9 text-xs rounded-full bg-btnColor flex items-center justify-center text-white"
            />
          </div>
        )}
        <div className="min-w-0 flex items-end gap-2 rounded-[20px] border border-gray-200/80 px-2 md:px-3 min-h-[34px] md:min-h-[36px] bg-white">
          {/* ✅ Compact: blue @username prefix span + plain visible textarea */}
          <div className="flex-1 min-w-0 flex items-start max-h-[80px] overflow-y-auto scrollbar-hidden pt-[3px] pb-[3px] md:pt-1 md:pb-1">
            {/* Static blue @username — real DOM element so it can actually be blue */}
            {authorUsername && (
              <span
                className="text-blue-500 text-sm font-medium flex-shrink-0 select-none pb-0.5"
                style={{ lineHeight: "1.5", fontSize: "14px" }}
              >
                @{authorUsername}&nbsp;
              </span>
            )}
            <textarea
              ref={textareaRef}
              value={reply}
              onChange={handleChange}
              readOnly={isIdentityVerificationPending}
              placeholder={authorUsername ? "" : (authorName ? `Reply to ${authorName}` : "Post your reply")}
              className={`flex-1 min-w-0 resize-none border-none focus:ring-0 outline-none bg-transparent placeholder-gray-400 text-sm ${
                charCount > maxChars ? "text-red-500 caret-red-500" : "text-[#1C1C1C] caret-black"
              }`}
              style={{
                lineHeight: "1.5",
                fontSize: "14px",
                fontFamily: "inherit",
                overflow: "hidden",
                minHeight: "22px"
              }}
              rows={1}
              onFocus={() => {
                if (isIdentityVerificationPending) {
                  textareaRef.current?.blur();
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                }
              }}
            />
          </div>
          <label
            className={`flex-shrink-0 mb-1 ${isIdentityVerificationPending ? "cursor-not-allowed opacity-60" : "cursor-pointer text-[#3F51B5] hover:opacity-80"}`}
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
              type="file"
              accept="image/*"
              hidden
              disabled={isIdentityVerificationPending}
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setFiles([e.target.files[0]]);
                  e.target.value = "";
                }
              }}
            />
            <MdImage size={22} />
          </label>
          <button
            type="button"
            className="flex-shrink-0 text-[#3F51B5] hover:opacity-80 mb-1"
            ref={emojiButtonRef}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isIdentityVerificationPending) {
                window.dispatchEvent(
                  new CustomEvent("showIdentityVerificationPopup"),
                );
                return;
              }
              if (emojiButtonRef.current) {
                const rect = emojiButtonRef.current.getBoundingClientRect();
                setEmojiPickerPosition({
                  top: rect.top - 420,
                  left: Math.max(0, window.innerWidth / 2 - 200),
                });
              }
              setShowEmojiPicker((p) => !p);
            }}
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
                  onClick={() => {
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
                  >
                    <EmojiPickerElement
                      onEmojiClick={(emoji) => {
                        if (textareaRef.current) {
                          const cursorPos = textareaRef.current.selectionStart;
                          const value = reply;
                          const newValue =
                            value.slice(0, cursorPos) +
                            emoji +
                            value.slice(cursorPos);
                          setReply(newValue);
                          setTimeout(() => {
                            textareaRef.current!.focus();
                            textareaRef.current!.selectionStart =
                              textareaRef.current!.selectionEnd =
                                cursorPos + emoji.length;
                          }, 0);
                        }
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
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isIdentityVerificationPending) {
              window.dispatchEvent(
                new CustomEvent("showIdentityVerificationPopup"),
              );
              return;
            }
            handleSubmit();
          }}
          disabled={
            !canSubmit ||
            addingReply ||
            charCount > maxChars ||
            isIdentityVerificationPending
          }
          className="flex-shrink-0 bg-[#3F51B5] text-white px-4 py-1.5 text-sm font-medium rounded-full hover:bg-opacity-90 disabled:opacity-50 transition mb-[2px]"
        >
          {addingReply ? "..." : "Reply"}
        </button>
      </div>
    );
  }

  const showComposerActions =
    variant !== "facebook"
      ? true
      : isComposerFocused ||
        reply.trim().length > 0 ||
        files.length > 0 ||
        showEmojiPicker ||
        showMentions;
  const isFacebook = variant === "facebook";
  const shouldDetachFacebookAvatar = isFacebook && isFacebookMultiline;

  return (
    <div
      ref={composerRootRef}
      className="w-full"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        className={`w-full ${
          isFacebook
            ? "border border-transparent bg-[#F0F2F5]"
            : "border border-gray-300 bg-white"
        } ${
          isFacebook
            ? shouldDetachFacebookAvatar
              ? "rounded-2xl"
              : "rounded-full"
            : "rounded-2xl"
        } ${
          isFacebook
            ? shouldDetachFacebookAvatar
              ? "relative p-[2px] pl-[32px] md:pl-[40px] items-start min-h-[32px] md:min-h-[36px]"
              : "p-[2px] items-center min-h-[32px] md:min-h-[36px]"
            : "p-1 md:p-1.5 items-start"
        } flex ${shouldDetachFacebookAvatar ? "gap-0" : "gap-1"}`}
      >
        {shouldDetachFacebookAvatar && (
          <div className="absolute left-1 z-20">
            {user?.profile?.profileImage ? (
              <Image
                src={getImageUrl(user?.profile?.profileImage)}
                alt="User Avatar"
                className={`${
                  isFacebook ? "w-7 h-7 md:w-9 md:h-9" : "w-10 h-10"
                } rounded-full object-cover cursor-pointer`}
                width={32}
                height={32}
                unoptimized
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/profile/${user?.profile?.username}`);
                }}
              />
            ) : (
              <div
                className="cursor-pointer"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/profile/${user?.profile?.username}`);
                }}
              >
                <TextShowOnProfile
                  firstLetter={
                    user?.profile?.name?.charAt(0).toUpperCase() ?? "A"
                  }
                  className={
                    isFacebook
                      ? "!w-7 !h-7 md:!w-9 md:!h-9 rounded-full bg-btnColor text-white flex items-center justify-center"
                      : "rounded-full bg-btnColor text-white flex items-center justify-center"
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* Avatar */}
        {!shouldDetachFacebookAvatar && user?.profile?.profileImage ? (
          <Image
            src={getImageUrl(user?.profile?.profileImage)}
            alt="User Avatar"
            className={`${
              isFacebook ? "w-7 h-7 md:w-9 md:h-9" : "w-10 h-10"
            } rounded-full object-cover cursor-pointer`}
            width={32}
            height={32}
            unoptimized
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              router.push(`/profile/${user?.profile?.username}`);
            }}
          />
        ) : !shouldDetachFacebookAvatar ? (
          <div
            className="cursor-pointer"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              router.push(`/profile/${user?.profile?.username}`);
            }}
          >
            <TextShowOnProfile
              firstLetter={user?.profile?.name?.charAt(0).toUpperCase() ?? "A"}
              className={
                isFacebook
                  ? "!w-7 !h-7 md:!w-9 md:!h-9 rounded-full bg-btnColor text-white flex items-center justify-center"
                  : "rounded-full bg-btnColor text-white flex items-center justify-center"
              }
            />
          </div>
        ) : null}

        {/* Input Area */}
        <div
          className={`flex-1 relative flex ${
            shouldDetachFacebookAvatar ? "items-start" : "items-center"
          }`}
        >
          {/* Highlighter Layer */}
          <div
            ref={highlighterRef}
            className="absolute top-0 left-0 w-full whitespace-pre-wrap break-words pointer-events-none text-sm p-2 z-0"
            style={{
              lineHeight: isFacebook ? "1.3" : "1.5",
              minHeight: isFacebook ? "26px" : "24px",
              fontSize: facebookFontSize,
              fontFamily: "inherit",
              padding: isFacebook ? "3px 8px" : "8px",
              height: isFacebook ? textareaViewportHeight : undefined,
              overflowY: "hidden",
            }}
            >

          {/* Safe Part */}
          {reply
            .slice(0, maxChars)
            .split(/(@\w+)/g)
            .map((part, i) =>
              part.startsWith("@") ? (
                <span key={`safe-${i}`} className="text-blue-500">
                  {part}
                </span>
              ) : (
                <span key={`safe-${i}`} className="text-gray-700">
                  {part}
                </span>
              ),
            )}

          {/* Overflow Part */}
          {charCount > maxChars && (
            <span className="text-red-500">{reply.slice(maxChars)}</span>
          )}
        </div>

        {/* Mention dropdown */}
        {showMentions && (
          <div className="absolute left-0 top-full mt-2 w-64 border border-white bg-white rounded-md shadow-lg z-50 max-h-48 overflow-y-auto scrollbar-hidden">
            {data?.searchUsersForMention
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
                          getImageUrl(u?.profileImage) ?? "/default-avatar.png"
                        }
                        alt={u?.name ?? "User Avatar"}
                        width={32}
                        height={32}
                        unoptimized
                        className="rounded-full "
                      />
                    ) : (
                      <TextShowOnProfile
                        firstLetter={u?.name?.charAt(0)?.toUpperCase() ?? "A"}
                        className="w-8 h-8 rounded-full bg-btnColor text-white flex items-center justify-center"
                      />
                    )}
                    <div className="ml-2">
                      <p className="text-sm font-medium text-[#1C1C1C] flex items-center gap-2">
                        {u.name}
                        {u.verifiedBadge && <VerifiedBadge />}
                      </p>
                      <p className="text-xs text-gray-500">@{u.username}</p>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={reply}
          onChange={handleChange}
          onScroll={() => {
            if (textareaRef.current && highlighterRef.current) {
              highlighterRef.current.scrollTop = textareaRef.current.scrollTop;
            }
          }}
          readOnly={isIdentityVerificationPending}
          placeholder={
            authorName ? `Reply to ${authorName}` : `Comment as ${user?.profile?.username}`
          }
          className={`relative w-full resize-none border-none focus:ring-0 outline-none bg-transparent text-transparent placeholder-gray-400 z-10 ${
            charCount > maxChars ? "caret-red-500" : "caret-black"
          } ${isIdentityVerificationPending ? "cursor-not-allowed" : ""}`}
          style={{
            lineHeight: isFacebook ? "1.3" : "1.5",
            fontSize: facebookFontSize,
            fontFamily: "inherit",
            padding: isFacebook ? "3px 8px" : "8px",
            minHeight: isFacebook ? "26px" : "24px",
          }}
          rows={1}
          onFocus={() => {
            setIsComposerFocused(true);
            if (isIdentityVerificationPending) {
              window.dispatchEvent(
                new CustomEvent("showIdentityVerificationPopup"),
              );
              textareaRef.current?.blur();
            }
          }}
          onBlur={() => {
            // Keep actions visible when focus moves to inner controls (emoji/upload/reply).
            setTimeout(() => {
              const active = document.activeElement as Node | null;
              if (active && composerRootRef.current?.contains(active)) return;
              setIsComposerFocused(false);
            }, 0);
          }}
        />

        {/* Footer with icons + button */}
        {!isFacebook && showComposerActions && (
        <div className="flex justify-between items-center">
          <div className="flex gap-3 text-blue-600 text-xl cursor-pointer">
            <button
              type="button"
              className="text-gray-500 hover:text-gray-700"
              onClick={(e) => {
                // e.preventDefault();
                e.stopPropagation();
              }}
            >
              {/* Upload button */}
              <label
                className={`${
                  isIdentityVerificationPending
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
                  type="file"
                  accept="image/*"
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
                <MdImage className="text-blue-700 transition" size={22} />
              </label>
            </button>
            {/* You can upload up to 4 images only */}
            <div className="relative mt-2">
              <button
                type="button"
                ref={emojiButtonRef}
                // disabled={isIdentityVerificationPending}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isIdentityVerificationPending) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  }
                  if (emojiButtonRef.current) {
                    const rect = emojiButtonRef.current.getBoundingClientRect();
                    const pickerWidth = Math.min(400, window.innerWidth * 0.9);
                    setEmojiPickerPosition({
                      top: rect.top - 420, // Position above the button
                      left: window.innerWidth / 2 - pickerWidth / 2, // Center horizontally
                    });
                  }
                  setShowEmojiPicker((prev) => !prev);
                }}
                className={`flex-shrink-0 ${
                  isIdentityVerificationPending
                    ? "cursor-not-allowed opacity-60"
                    : "text-[#3F51B5] hover:opacity-80"
                }`}
              >
                <FaRegSmile className="text-blue-700 transition" size={22} />
              </button>

              {showEmojiPicker &&
                emojiPickerPosition &&
                typeof window !== "undefined" &&
                createPortal(
                  <>
                    {/* Backdrop to close on outside click */}
                    <div
                      className="fixed inset-0 z-40 bg-transparent"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowEmojiPicker(false);
                        setEmojiPickerPosition(null);
                      }}
                    />
                    {/* Emoji Picker positioned above button */}
                    <div
                      className="fixed z-[60] max-w-[90vw] sm:max-w-[400px]"
                      style={{
                        top: `${emojiPickerPosition.top}px`,
                        left: `${emojiPickerPosition.left}px`,
                        transform: "translateX(0)",
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        // prevent closing when clicking inside
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        // prevent closing when clicking inside
                        e.stopPropagation();
                      }}
                    >
                      <div
                        className="bg-white rounded-lg shadow-lg"
                        style={{ maxHeight: "400px", overflow: "auto" }}
                      >
                        <EmojiPickerElement
                          onEmojiClick={(emoji) => {
                            if (textareaRef.current) {
                              const cursorPos =
                                textareaRef.current.selectionStart;
                              const value = reply;
                              const newValue =
                                value.slice(0, cursorPos) +
                                emoji +
                                value.slice(cursorPos);

                              setReply(newValue);

                              setTimeout(() => {
                                textareaRef.current!.focus();
                                textareaRef.current!.selectionStart =
                                  textareaRef.current!.selectionEnd =
                                    cursorPos + emoji.length;
                              }, 0);
                            }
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
          <div className="flex items-center gap-2">
            {/* Progress Circle */}
            <div className="flex items-center justify-center relative">
              <svg className="w-8 h-8">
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
                  className={
                    charCount > maxChars ? "text-red-500" : "text-blue-600"
                  }
                  strokeWidth="3"
                  strokeDasharray={`${2 * Math.PI * 12}`}
                  strokeDashoffset={`${
                    2 * Math.PI * 12 - (progress / 100) * (2 * Math.PI * 12)
                  }`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="12"
                  cx="16"
                  cy="16"
                />
              </svg>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (isIdentityVerificationPending) {
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                  return;
                }
                handleSubmit();
              }}
              disabled={
                !canSubmit ||
                addingReply ||
                charCount > maxChars ||
                isIdentityVerificationPending
              }
              className="bg-[#3F51B5] text-white px-4 py-1 rounded-full hover:bg-[#3F51B5] transition disabled:opacity-50"
            >
              {addingReply ? <span className="flex items-center justify-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                </span> : "Reply"}
            </button>
          </div>
        </div>
        )}
      </div>
      </div>
      {files.length > 0 && (
        <div className="mt-2 flex w-full flex-wrap justify-start gap-2">
          <div className="relative max-w-full overflow-hidden rounded border bg-white w-20 md:w-22 h-20 md:h-22">
            {files[0].type.startsWith("image/") ? (
              <Image
                src={URL.createObjectURL(files[0])}
                alt={files[0].name}
                width={1000}
                height={1000}
                unoptimized
                className="h-full w-full max-h-96 rounded-lg object-cover"
              />
            ) : (
              <span className="text-xs">{files[0].name}</span>
            )}
            <button
              type="button"
              className="absolute top-0.5 right-0.5 cursor-pointer rounded-full p-1 bg-black/55"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setFiles([]);
              }}
            >
              <CloseButtonWithoutBorderIcon width={12} height={12} className=" hidden md:block" />
              <CloseButtonWithoutBorderIcon width={10} height={10} className=" block md:hidden" />
            </button>
          </div>
          {alert && <span className="text-red-400">{alert}</span>}
        </div>
      )}
      {isFacebook && showComposerActions && (
        <div className=" flex items-center justify-between mt-1 md:mt-2">
          <div className="flex gap-3 text-blue-600 text-xl cursor-pointer">
            <button
              type="button"
              className="flex items-center text-gray-500 hover:text-gray-700"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              <label
                className={`${
                  isIdentityVerificationPending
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
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={isIdentityVerificationPending}
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const file = e.target.files[0];
                      setFiles(() => [file]);
                      if (e.target.files.length > 1) {
                        setAlert("You can upload only one image");
                      }
                      e.target.value = "";
                    }
                  }}
                />
                <span className="inline-flex items-center justify-center md:hidden">
                  <CameraIcon width={21} height={21} />
                </span>
                <span className="hidden items-center justify-center md:inline-flex">
                  <CameraIcon width={22} height={22} />
                </span>
              </label>
            </button>
            <div className="relative">
              <button
                type="button"
                ref={emojiButtonRef}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isIdentityVerificationPending) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  }
                  if (emojiButtonRef.current) {
                    const rect = emojiButtonRef.current.getBoundingClientRect();
                    const pickerWidth = Math.min(400, window.innerWidth * 0.9);
                    setEmojiPickerPosition({
                      top: rect.top - 420,
                      left: window.innerWidth / 2 - pickerWidth / 2,
                    });
                  }
                  setShowEmojiPicker((prev) => !prev);
                }}
                className={`flex-shrink-0 ${
                  isIdentityVerificationPending
                    ? "cursor-not-allowed opacity-60"
                    : "text-[#3F51B5] hover:opacity-80"
                }`}
              >
                <span className="md:hidden">
                  <EmojiIcon width={21} height={21} />
                </span>
                <span className="hidden md:inline">
                  <EmojiIcon width={22} height={22} />
                </span>
              </button>
              {showEmojiPicker &&
                emojiPickerPosition &&
                typeof window !== "undefined" &&
                createPortal(
                  <>
                    <div
                      className="fixed inset-0 z-40 bg-transparent"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowEmojiPicker(false);
                        setEmojiPickerPosition(null);
                      }}
                    />
                    <div
                      className="fixed z-[60] max-w-[90vw] sm:max-w-[400px]"
                      style={{
                        top: `${emojiPickerPosition.top}px`,
                        left: `${emojiPickerPosition.left}px`,
                        transform: "translateX(0)",
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
                      <div
                        className="bg-white rounded-lg shadow-lg"
                        style={{ maxHeight: "400px", overflow: "auto" }}
                      >
                        <EmojiPickerElement
                          onEmojiClick={(emoji) => {
                            if (textareaRef.current) {
                              const cursorPos =
                                textareaRef.current.selectionStart;
                              const value = reply;
                              const newValue =
                                value.slice(0, cursorPos) +
                                emoji +
                                value.slice(cursorPos);

                              setReply(newValue);

                              setTimeout(() => {
                                textareaRef.current!.focus();
                                textareaRef.current!.selectionStart =
                                  textareaRef.current!.selectionEnd =
                                    cursorPos + emoji.length;
                              }, 0);
                            }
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
          <div className="flex items-center gap-2">
            {/* <div className="flex items-center justify-center relative">
              <svg className="w-8 h-8">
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
                  className={
                    charCount > maxChars ? "text-red-500" : "text-blue-600"
                  }
                  strokeWidth="3"
                  strokeDasharray={`${2 * Math.PI * 12}`}
                  strokeDashoffset={`${
                    2 * Math.PI * 12 - (progress / 100) * (2 * Math.PI * 12)
                  }`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="12"
                  cx="16"
                  cy="16"
                />
              </svg>
            </div> */}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (isIdentityVerificationPending) {
                  window.dispatchEvent(
                    new CustomEvent("showIdentityVerificationPopup"),
                  );
                  return;
                }
                handleSubmit();
              }}
              disabled={
                !canSubmit ||
                addingReply ||
                charCount > maxChars ||
                isIdentityVerificationPending
              }
              className=""
            >
              {addingReply ? (
                <span className="flex items-center justify-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                </span>
              ) : (
                <span className="inline-flex items-center justify-center cursor-pointer">
                  <span className="md:hidden">
                    <SendIcon width={25} height={25} />
                  </span>
                  <span className="hidden md:inline">
                    <SendIcon width={30} height={30} />
                  </span>
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
export default ReplyBox;
