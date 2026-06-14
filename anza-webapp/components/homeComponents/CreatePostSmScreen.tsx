"use client";
import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useSelector, useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "@/redux/store";
import { useMutation, useQuery } from "@apollo/client/react";
import { IoClose } from "react-icons/io5";
import { IoIosArrowDown } from "react-icons/io";
import { IoMdImage } from "react-icons/io";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";

import { CREATE_POST, SEARCH_USER_FOR_MENTION } from "@/lib/graphql/apis";
import { addPost } from "@/redux/store/slices/postsSlice";
import { watchPostUntilProcessed } from "@/redux/store/slices/uiToastSlice";
import {
  Post,
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { getImageUrl } from "@/utils/Helper";
import { identityVerification } from "@/utils/enum";

import { CameraIcon, CloseButtonWithoutBorderIcon, HappyEmojiIcon, VerifiedBadge } from "../icons";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import CreatePostTextArea, {
  type CreatePostTextAreaHandle,
} from "./CreatePostTextArea";
import ProcessingModal from "./Model/ProcessingModal";
import ImageUploader from "./ImageUploader";
import {
  type DraftStoredImage,
  deserializeDraftImagesToLocals,
  serializeImagesForDraft,
} from "@/lib/postDraftStorage";

interface LocalImage {
  id: string;
  url: string; // preview (object URL) or server URL
  uploading: boolean;
  file?: File;
}

interface CreatePostResponse {
  createPost: Post;
}

const visibilityOptions = ["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"];

function isValidPostImageFile(file: File): boolean {
  const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif"];
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif"];
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  return (
    allowedMimeTypes.includes(file.type) && allowedExtensions.includes(ext)
  );
}

export default function CreatePostSmScreen({
  onClose,
  initialImageFiles,
}: {
  onClose: () => void;
  initialImageFiles?: File[];
}) {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);

  const [images, setImages] = useState<LocalImage[]>([]);
  const [text, setText] = useState("");
  const textareaRef = useRef<CreatePostTextAreaHandle | null>(null);
  const pendingImagesCountRef = useRef<number>(0);

  const [mentionQuery, setMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [lastSavedCursorPos, setLastSavedCursorPos] = useState<number | null>(
    null,
  );
  const [postVisibility, setPostVisibility] = useState<string>("PUBLIC");
  const [showVisibilityModal, setShowVisibilityModal] =
    useState<boolean>(false);

  const maxChars = 2500;
  const maxImages = 5;
  const [imageLimitError, setImageLimitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showDiscardSheet, setShowDiscardSheet] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [processingPostSlug, setProcessingPostSlug] = useState<string | null>(null);
  const [draftData, setDraftData] = useState<{
    text: string;
    visibility: string;
    rawImages?: DraftStoredImage[];
  } | null>(null);

  const draftKey = user?.profile?.id ? `post_draft_${user.profile.id}` : null;

  // Read saved draft on mount
  useEffect(() => {
    if (!draftKey) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        text?: string;
        visibility?: string;
        savedAt: number;
        images?: DraftStoredImage[];
      };
      const hasText = Boolean(parsed.text?.trim());
      const hasImages =
        Array.isArray(parsed.images) && parsed.images.length > 0;
      if (hasText || hasImages) {
        setDraftData({
          text: parsed.text ?? "",
          visibility: parsed.visibility ?? "PUBLIC",
          rawImages: parsed.images,
        });
        setHasDraft(true);
      }
    } catch {
      // ignore corrupt data
    }
  }, [draftKey]);

  useEffect(() => {
    if (!initialImageFiles?.length) return;
    const valid = initialImageFiles
      .filter(isValidPostImageFile)
      .slice(0, maxImages);
    if (!valid.length) {
      setImageLimitError(
        "Invalid file format. Please upload JPEG, PNG, or GIF images. JFIF is not supported.",
      );
      const t = window.setTimeout(() => setImageLimitError(null), 5000);
      return () => window.clearTimeout(t);
    }
    const locals: LocalImage[] = valid.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      url: URL.createObjectURL(file),
      uploading: false,
      file,
    }));
    setImages(locals);
  }, [initialImageFiles]);

  const { data: mentionsData } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: mentionQuery, limit: 10 },
    skip: !mentionQuery || mentionQuery.trim().length === 0 || !showMentions,
  });

  const [createPost, { loading: creating }] = useMutation<CreatePostResponse>(
    CREATE_POST,
    {
      onCompleted: (data) => {
        let isProcessing = false;
        const created = data?.createPost;
        if (created) {
          const apiImages = created.images ?? [];
          const pendingCount = pendingImagesCountRef.current;
          const slotCount =
            pendingCount > 0
              ? Math.max(apiImages.length, pendingCount, 1)
              : apiImages.length;
          const imagesForPost = Array.from({ length: slotCount }, (_, i) => {
            const img = apiImages[i];
            const hasValidUrls =
              img && (img.mediumUrl || img.largeUrl || img.smallUrl);
            const isStillProcessing =
              img?.status === "PROCESSING" ||
              img?.status === "PENDING" ||
              !hasValidUrls;
            if (img && !isStillProcessing && hasValidUrls) {
              return {
                id: img.id,
                order: img.order,
                largeUrl: img.largeUrl ?? "",
                mediumUrl: img.mediumUrl ?? "",
                smallUrl: img.smallUrl ?? "",
                orientation: img.orientation as
                  | "PORTRAIT"
                  | "LANDSCAPE"
                  | "SQUARE",
                originalUrl: img.originalUrl,
                thumbnailUrl: img.thumbnailUrl,
                status: img.status,
              };
            }
            return {
              id: img?.id ?? `pending-${created.id}-${i}`,
              order: img?.order ?? i,
              status: "PROCESSING",
              largeUrl: "",
              mediumUrl: "",
              smallUrl: "",
              originalUrl: "",
              thumbnailUrl: "",
              orientation: "PORTRAIT" as const,
            };
          });
          const hasProcessing =
            (created as { processed?: boolean }).processed === false ||
            imagesForPost.some(
              (img) => img.status === "PROCESSING" || !img.mediumUrl,
            );
          const isProcessedTrue =
            (created as { processed?: boolean }).processed === true;
          
          isProcessing = hasProcessing;

          const newPost: Post = {
            id: created.id,
            content: created.content,
            createdAt: created.createdAt,
            liked: created.liked,
            slug: created.slug || "",
            author: {
              id: created.author.id,
              name: created.author.name,
              username: created.author.username,
              verifiedBadge: created.author.verifiedBadge,
              profileImage: created.author.profileImage,
              location: created.location,
            },
            likesCount: created.likesCount,
            commentsCount: created.commentsCount,
            repostsCount: created.repostsCount,
            images: imagesForPost,
            originalPostUnavailable: false,
            originalPostUnavailableMessage: "",
            processed:
              (created as { processed?: boolean }).processed ?? !hasProcessing,
          };

          if (isProcessedTrue) {
            dispatch(addPost(newPost));
          }
        }
        setText("");
        setImages([]);
        setImageLimitError(null);
        // Clear any saved draft on successful publish
        if (draftKey) {
          try {
            localStorage.removeItem(draftKey);
          } catch {}
        }
        if (isProcessing) {
          setProcessingPostSlug(created.slug);
          if (created.id && created.slug) {
            const vis =
              (created as { visibility?: string }).visibility ?? postVisibility;
            dispatch(
              watchPostUntilProcessed({
                postId: created.id,
                slug: created.slug,
                visibility: vis,
              }),
            );
          }
        } else {
          onClose(); // Auto close on successful post
        }
      },
      onError: (err) => {
        console.error("Create post error:", err);
        const errorMessage =
          err.message || (err as any)?.graphQLErrors?.[0]?.message || "";
        const errorCode = (err as any)?.graphQLErrors?.[0]?.extensions?.code;
        if (
          errorMessage.includes("Identity verification required") ||
          errorCode === "IDENTITY_VERIFICATION_REQUIRED"
        ) {
          router.push("/identity-verificcation");
        }
      },
    },
  );

  const handleRequestClose = () => {
    if (text.trim() || images.length > 0) {
      setShowDiscardSheet(true);
    } else {
      onClose();
    }
  };

  const handleSaveDraft = async () => {
    if (draftKey) {
      try {
        const draftImages = await serializeImagesForDraft(images, maxImages);
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            text,
            visibility: postVisibility,
            savedAt: Date.now(),
            images: draftImages,
          }),
        );
      } catch (err) {
        console.error(err);
        setImageLimitError(
          err instanceof DOMException && err.name === "QuotaExceededError"
            ? "Draft is too large to save. Try fewer or smaller images."
            : "Could not save draft. Please try again.",
        );
        window.setTimeout(() => setImageLimitError(null), 6000);
        return;
      }
    }
    setShowDiscardSheet(false);
    onClose();
  };

  const handleDiscardPost = () => {
    images.forEach((img) => {
      if (img.file && img.url.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(img.url);
        } catch {}
      }
    });
    setImages([]);
    setText("");
    setImageLimitError(null);
    setShowDiscardSheet(false);
    onClose();
  };

  const handleRestoreDraft = async () => {
    if (!draftData) return;
    images.forEach((img) => {
      if (img.file && img.url.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(img.url);
        } catch {}
      }
    });
    if (draftData.rawImages?.length) {
      const restored = await deserializeDraftImagesToLocals(
        draftData.rawImages,
        maxImages,
      );
      setImages(restored);
    } else {
      setImages([]);
    }
    setText(draftData.text);
    setPostVisibility(draftData.visibility);
    setHasDraft(false);
    setDraftData(null);
    if (draftKey) {
      try {
        localStorage.removeItem(draftKey);
      } catch {}
    }
  };

  const handleDismissDraft = () => {
    setHasDraft(false);
    setDraftData(null);
    if (draftKey) {
      try {
        localStorage.removeItem(draftKey);
      } catch {}
    }
  };

  const handleCreatePost = async () => {
    if (!text.trim() && images.length === 0) return;

    const filesToUpload: File[] = images
      .map((i) => i.file)
      .filter(Boolean) as File[];
    pendingImagesCountRef.current = filesToUpload.length;

    try {
      await createPost({
        variables: {
          content: text.slice(0, maxChars),
          files: filesToUpload,
          visibility: postVisibility,
        },
      });
    } catch (err) {
      console.error("Create post failed:", err);
    }
  };

  const handleUpload = (file: File) => {
    if (isIdentityVerificationPending) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }
    if (!isValidPostImageFile(file)) {
      setImageLimitError(
        "Invalid file format. Please upload JPEG, PNG, or GIF images. JFIF is not supported.",
      );
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }

    if (images.length >= maxImages) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }
    setImageLimitError(null);
    const tempId = Math.random().toString(36).substring(2, 9);
    const previewUrl = URL.createObjectURL(file);
    const local: LocalImage = {
      id: tempId,
      url: previewUrl,
      uploading: false,
      file,
    };
    setImages((prev) => [...prev, local]);
  };

  const handleRemoveImage = (index: number) => {
    const img = images[index];
    if (img && img.file && img.url.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(img.url);
      } catch {}
    }
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImageLimitError(null);
  };

  const handleEditImage = (index: number, file: File, previewUrl: string) => {
    setImages((prev) =>
      prev.map((img, i) => {
        if (i !== index) return img;
        if (img.url.startsWith("blob:")) {
          try {
            URL.revokeObjectURL(img.url);
          } catch {}
        }
        return {
          ...img,
          file,
          url: previewUrl,
          uploading: false,
        };
      }),
    );
    setImageLimitError(null);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    const files = Array.from(event.target.files);
    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      event.target.value = "";
      return;
    }
    files.slice(0, remainingSlots).forEach(handleUpload);
    if (files.length > remainingSlots) {
      setImageLimitError(
        `You can only upload up to ${maxImages} images. Only ${remainingSlots} image(s) were added.`,
      );
      setTimeout(() => setImageLimitError(null), 5000);
    }
    event.target.value = "";
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setText(value);
    const cursorPos = textareaRef.current?.selectionStart ?? value.length;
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

  const handleSelectMention = (username: string) => {
    if (!textareaRef.current || lastAtPos === null) return;
    const value = text;
    const cursorPos = textareaRef.current.selectionStart;
    const before = value.slice(0, lastAtPos);
    const after = value.slice(cursorPos);
    const newValue = `${before}@${username} ${after}`;

    setText(newValue);
    setShowMentions(false);
    setMentionQuery("");
    setLastAtPos(null);

    const newCursorPos = before.length + username.length + 2;
    setTimeout(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.selectionStart = newCursorPos;
      textareaRef.current.selectionEnd = newCursorPos;
    }, 0);
  };

  const isIdentityVerificationPending =
    user?.profile &&
    "identityVerificationStatus" in user.profile &&
    (user.profile as { identityVerificationStatus?: string })
      ?.identityVerificationStatus ===
      identityVerification.PENDING_IDENTITY_VERIFICATION;

  const charCount = text.length;
  const progress = Math.min((charCount / maxChars) * 100, 100);

  const postDisabled =
    creating ||
    (!text.trim() && images.length === 0) ||
    !user ||
    text.length > maxChars ||
    isIdentityVerificationPending;

  const mentionSuggestions =
    showMentions && mentionsData?.searchUsersForMention
      ? mentionsData.searchUsersForMention.filter((u) =>
          u.username.toLowerCase().includes(mentionQuery.toLowerCase()),
        )
      : [];

  const openPhotoPicker = () => {
    if (isIdentityVerificationPending) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }
    if (images.length >= maxImages) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-white flex flex-col w-full h-[100dvh] pb-4 px-4 overflow-hidden"
      onClick={() => {
        setShowEmojiPicker(false);
        setShowVisibilityModal(false);
      }}
    >
      {processingPostSlug && (
        <ProcessingModal
          postSlug={processingPostSlug}
          onClose={() => {
            setProcessingPostSlug(null);
            onClose();
          }}
        />
      )}

      {/* 1. Header Area */}
      <div className="flex items-center justify-between py-3 border-b border-white z-10 bg-white">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleRequestClose();
          }}
          className="text-gray-400 flex items-start justify-center hover:bg-gray-100"
        >
          <CloseButtonWithoutBorderIcon width={15} height={15} className="stroke-2" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!postDisabled) void handleCreatePost();
          }}
          disabled={postDisabled}
          className={`text-white bg-[#3F51B5] px-3 py-1 rounded-full text-sm font-medium transition-colors ${
            postDisabled
              ? "opacity-50 cursor-not-allowed"
              : "hover:bg-blue-100 active:bg-blue-100"
          }`}
        >
          {creating ? (
            <span
              className=" items-center justify-center"
              role="status"
              aria-label="Submitting"
            >
              <span className="h-5 w-5 animate-spin flex items-center justify-center rounded-full border-2 border-white border-t-transparent" />
            </span>
          ) : (
            "Submit"
          )}
        </button>
      </div>

      {/* Scrollable Main Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col relative w-full min-h-0 mb-4">
        {/* 2. User Info Line */}
        <div className="flex items-center justify-between w-full mb-4 shrink-0">
          <div className="flex items-center gap-2">
            {user?.profile?.profileImage ? (
              <Image
                src={
                  getImageUrl(user.profile.profileImage) ??
                  "/default-avatar.png"
                }
                className="w-10 h-10 rounded-full object-cover"
                alt="Profile"
                width={40}
                height={40}
                unoptimized
              />
            ) : (
              <TextShowOnProfile
                firstLetter={
                  user?.profile?.name?.charAt(0).toUpperCase() ?? "A"
                }
                className="w-10 h-10 rounded-full bg-[#3F51B5] flex items-center justify-center text-white"
              />
            )}

            <div className="bg-[#F2F2F2] px-3 py-1 rounded-full text-[13px] text-gray-700 font-medium">
              Feed
            </div>

            <div
              className="relative flex items-center gap-1 bg-[#F2F2F2] px-3 py-1 rounded-full cursor-pointer text-[13px] text-gray-700 font-medium"
              onClick={(e) => {
                e.stopPropagation();
                setShowVisibilityModal(!showVisibilityModal);
              }}
            >
              <span>
                {postVisibility
                  .toLowerCase()
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </span>
              <IoIosArrowDown size={14} />
              {showVisibilityModal && (
                <div className="absolute left-0 top-8 bg-white z-[120] border border-gray-200 shadow-xl w-36 rounded-lg py-2">
                  {visibilityOptions.map((item, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm text-gray-700"
                      onClick={() => setPostVisibility(item)}
                    >
                      {item
                        .toLowerCase()
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (c) => c.toUpperCase())}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              className="text-[#3F51B5] p-1"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                openPhotoPicker();
              }}
              aria-label="Add image"
            >
              <CameraIcon width={22} height={22} />
            </button>
            <button
              className="text-[#3F51B5] p-1"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                if (!showEmojiPicker && textareaRef.current) {
                  setLastSavedCursorPos(textareaRef.current.selectionStart);
                }
                setShowEmojiPicker((prev) => !prev);
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <HappyEmojiIcon />
            </button>
            {showEmojiPicker && typeof window !== "undefined" && (
              <div
                className="absolute right-0 top-full mt-2 z-[150] bg-white rounded-lg shadow-xl"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.preventDefault()}
              >
                <EmojiPickerElement
                  onEmojiClick={(emoji) => {
                    if (textareaRef.current) {
                      const cursorPos =
                        lastSavedCursorPos !== null
                          ? lastSavedCursorPos
                          : textareaRef.current.selectionStart;
                      const newValue =
                        text.slice(0, cursorPos) +
                        emoji +
                        text.slice(cursorPos);
                      setText(newValue);

                      const newCursorPos = cursorPos + emoji.length;
                      setLastSavedCursorPos(newCursorPos);

                      setTimeout(() => {
                        textareaRef.current!.focus();
                        textareaRef.current!.selectionStart =
                          textareaRef.current!.selectionEnd = newCursorPos;
                      }, 0);
                    }
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Draft restore banner */}
        {hasDraft && draftData && (
          <div
            className="mb-3 flex items-center gap-2 rounded-xl border border-[#3F51B5]/25 bg-[#3F51B5]/[0.06] px-3 py-2.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="flex-1 text-[13px] text-gray-700 leading-snug">
              You have a saved draft.
            </p>
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="shrink-0 rounded-full bg-[#3F51B5] px-3 py-1 text-[12px] font-semibold text-white"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={handleDismissDraft}
              className="shrink-0 text-gray-400 hover:text-gray-600"
              aria-label="Dismiss draft"
            >
              <IoClose size={16} />
            </button>
          </div>
        )}

        {/* 3. Text Area Box */}
        <div className="w-full relative min-h-[100px] shrink-0 outline-none border-none resize-none">
          <CreatePostTextArea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            placeholder="Share your thoughts... "
            maxChars={maxChars}
            charCount={charCount}
            readOnly={!!isIdentityVerificationPending}
            className="text-[#1C1C1C] text-[16px] font-normal"
            onFocus={
              isIdentityVerificationPending
                ? () => {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    textareaRef.current?.blur();
                  }
                : undefined
            }
          />
          {/* Mentions Dropdown */}
          {mentionSuggestions.length > 0 && (
            <div
              className="absolute left-0 top-5 z-[60] mt-1.5 w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_4px_24px_rgba(0,0,0,0.08)]"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ul
                className="max-h-[min(280px,45vh)] overflow-y-auto overscroll-contain py-1"
                role="listbox"
                aria-label="Mention suggestions"
              >
                {mentionSuggestions.map((u) => (
                  <li key={u.id} role="option">
                    <button
                      type="button"
                      tabIndex={-1}
                      className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-gray-50 active:bg-gray-100"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectMention(u.username);
                      }}
                    >
                      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-gray-100 ring-1 ring-black/[0.06]">
                        {u.profileImage ? (
                          <Image
                            src={getImageUrl(u.profileImage)}
                            alt=""
                            width={44}
                            height={44}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <TextShowOnProfile
                            firstLetter={u.name?.charAt(0).toUpperCase() ?? "A"}
                            className="flex h-full w-full items-center justify-center rounded-full bg-[#3F51B5] text-white"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-[15px] font-bold leading-tight text-[#1C1C1C]">
                            {u.name}
                          </span>
                          {u.verifiedBadge ? (
                            <span className="inline-flex shrink-0 translate-y-px [&_svg]:h-[15px] [&_svg]:w-[15px]">
                              <VerifiedBadge />
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[13px] font-normal leading-tight text-gray-500">
                          @{u.username}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {text.replace(/[\n\r]+$/, "").length > 0 && (
          <div className="flex justify-end w-full border-t border-gray-100 shrink-0">
            <div className="relative flex items-center justify-center">
              <svg className="w-[30px] h-[30px]">
                <circle
                  className="text-gray-200"
                  strokeWidth="1.5"
                  stroke="currentColor"
                  fill="transparent"
                  r="13"
                  cx="15"
                  cy="15"
                />
                <circle
                  className={
                    text.length > maxChars ? "text-red-500" : "text-[#3F51B5]"
                  }
                  strokeWidth="2"
                  strokeDasharray={`${2 * Math.PI * 13}`}
                  strokeDashoffset={`${
                    2 * Math.PI * 13 - (progress / 100) * (2 * Math.PI * 13)
                  }`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="13"
                  cx="15"
                  cy="15"
                  style={{ transition: "stroke-dashoffset 0.3s ease" }}
                />
              </svg>
              <span className="absolute text-[8px] font-medium text-gray-500 pl-[1px]">
                {maxChars - charCount}
              </span>
            </div>
          </div>
        )}

        {/* 4. Error Message */}
        {imageLimitError && (
          <div className="mt-2 text-red-600 text-sm p-3 rounded-lg flex items-center gap-2">
            <span>{imageLimitError}</span>
            <button
              onClick={() => setImageLimitError(null)}
              className="ml-auto flex items-center"
            >
              <IoClose size={18} />
            </button>
          </div>
        )}

        {/* 5. Photos Box */}
        <div className="mt-auto flex flex-col justify-end">
          {images.length > 0 && (
            <div className="mb-4" onClick={(e) => e.stopPropagation()}>
              <ImageUploader
                images={images}
                onUpload={handleUpload}
                onRemove={handleRemoveImage}
                onEdit={handleEditImage}
                from="MobilePost"
              />
            </div>
          )}
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.gif"
            multiple
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileChange}
            disabled={!user || isIdentityVerificationPending}
          />
        </div>
      </div>

      {/* Discard Post modal */}
      {showDiscardSheet && (
        <div
          className="absolute inset-0 z-[200] flex items-center justify-center bg-black/40 px-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDiscardSheet(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white px-6 pb-8 pt-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <div className="mx-auto mb-5 flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#EEF0FB]">
              <svg
                width="24"
                height="25"
                viewBox="0 0 24 25"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3.37495 3.21917V8.72302C3.37495 8.72302 3.37495 9.63124 3.37495 11.4477C3.37495 13.2641 3.37495 15.4713 3.37495 18.0692C3.37495 18.5417 3.37495 19.0029 3.37495 19.4529C3.37495 19.9029 3.37495 20.3417 3.37495 20.7692C3.37495 20.7692 3.37495 20.7259 3.37495 20.6394C3.37495 20.5528 3.37495 20.4576 3.37495 20.3538V3.21917ZM8.85282 22.7941H3.79037C3.10845 22.7941 2.53124 22.5579 2.05874 22.0854C1.58625 21.6129 1.35 21.0357 1.35 20.3538V3.21917H0V1.19422H6.07495V0H14.175V1.19422H20.2499V3.21917H18.8999V8.98523C18.6126 8.90734 18.2786 8.84417 17.8978 8.79571C17.517 8.74725 17.1761 8.72302 16.875 8.72302V3.21917H3.37495V20.3538C3.37495 20.4576 3.41822 20.5528 3.50477 20.6394C3.59131 20.7259 3.68651 20.7692 3.79037 20.7692H7.9338C8.03419 21.1292 8.16659 21.4835 8.33101 21.8323C8.49542 22.181 8.66936 22.5016 8.85282 22.7941ZM6.51633 18.0692H7.5288C7.5288 16.8853 7.69755 15.9027 8.03504 15.1213C8.37253 14.3398 8.54128 13.9491 8.54128 13.9491V5.91917H6.51633V18.0692ZM11.7086 10.2807C11.9959 10.0938 12.3209 9.90687 12.6835 9.71995C13.046 9.53303 13.3961 9.39198 13.7336 9.29679V5.91917H11.7086V10.2807ZM16.875 24.7153C15.0334 24.7153 13.4653 24.068 12.1707 22.7734C10.8761 21.4788 10.2288 19.9107 10.2288 18.0692C10.2288 16.2276 10.8761 14.6596 12.1707 13.3649C13.4653 12.0703 15.0334 11.423 16.875 11.423C18.7165 11.423 20.2846 12.0703 21.5792 13.3649C22.8738 14.6596 23.5211 16.2276 23.5211 18.0692C23.5211 19.9107 22.8738 21.4788 21.5792 22.7734C20.2846 24.068 18.7165 24.7153 16.875 24.7153ZM19.1025 21.1378L19.9436 20.2967L17.4721 17.8251V14.0971H16.2778V18.3132L19.1025 21.1378Z"
                  fill="#3525CD"
                />
              </svg>
            </div>

            {/* Title */}
            <h2 className="mb-2 text-center text-[20px] font-bold text-gray-900">
              Discard Post?
            </h2>
            <p className="mb-7 text-center text-[14px] leading-snug text-gray-500">
              You haven&apos;t finished your post yet.
              <br />
              What would you like to do with it?
            </p>

            {/* Continue Editing */}
            <button
              type="button"
              onClick={() => setShowDiscardSheet(false)}
              className="mb-3 w-full rounded-full bg-[#3F51B5] py-3.5 text-[15px] font-semibold text-white transition active:opacity-80"
            >
              Continue Editing
            </button>

            {/* Save as Draft */}
            <button
              type="button"
              onClick={handleSaveDraft}
              className="mb-3 w-full rounded-full border border-[#3F51B5] py-3.5 text-[15px] font-semibold text-[#3F51B5] transition active:opacity-80"
            >
              Save as Draft
            </button>

            {/* Discard Post */}
            <button
              type="button"
              onClick={handleDiscardPost}
              className="w-full py-2 text-[15px] font-semibold text-red-500 transition active:opacity-70"
            >
              Discard Post
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
