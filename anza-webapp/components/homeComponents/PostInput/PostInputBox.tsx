import {
  CameraIcon,
  ClearHandBrushIcon,
  EmojiIcon,
  LocateIcon,
  VerifiedBadge,
} from "@/components/icons";
import { CREATE_POST, SEARCH_USER_FOR_MENTION } from "@/lib/graphql/apis";
import { RootState } from "@/redux/store";
import { addPost } from "@/redux/store/slices/postsSlice";
import { watchPostUntilProcessed } from "@/redux/store/slices/uiToastSlice";
import {
  Post,
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { useMutation, useQuery } from "@apollo/client/react";
import Image from "next/image";
import { useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { getImageUrl } from "@/utils/Helper";
import ImageUploader from "../ImageUploader";
import { IoIosArrowDown } from "react-icons/io";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import CreatePostUserProfile from "../CreatePostUserProfile";
import { useRouter } from "next/navigation";
import { identityVerification } from "@/utils/enum";
import CreatePostTextArea, {
  type CreatePostTextAreaHandle,
} from "../CreatePostTextArea";
import CreatePostSmScreen from "../CreatePostSmScreen";
import ProcessingModal from "../Model/ProcessingModal";
import {
  deserializeDraftImagesToLocals,
  loadPostDraftFromStorage,
  serializeImagesForDraft,
  type LoadedPostDraft,
} from "@/lib/postDraftStorage";

interface LocalImage {
  id: string;
  url: string; // preview (object URL) or server URL
  uploading: boolean;
  file?: File; // optional: present for newly selected local files
}
interface CreatePostResponse {
  createPost: Post; // ✅ because your mutation returns a full Post
}

const visibility = ["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"];
const PostInputBox = () => {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const composeDraftKey = user?.profile?.id
    ? `post_draft_${user.profile.id}`
    : null;
  const dispatch = useDispatch();
  const [images, setImages] = useState<LocalImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState("");
  const textareaRef = useRef<CreatePostTextAreaHandle | null>(null);
  const pendingImagesCountRef = useRef<number>(0);
  const [mentionQuery, setMentionQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [postVisibility, setPostVisibility] = useState<string>("PUBLIC");
  const [showVisisbilityModal, setShowVisibilityModal] =
    useState<boolean>(false);
  const [showMobileModal, setShowMobileModal] = useState<boolean>(false);
  const [processingPostSlug, setProcessingPostSlug] = useState<string | null>(null);
  const [mobileInitialFiles, setMobileInitialFiles] = useState<
    File[] | undefined
  >(undefined);
  const mobileTriggerFileInputRef = useRef<HTMLInputElement | null>(null);

  const maxChars = 2500;
  const maxImages = 5; // ✅ Maximum number of images allowed
  const [imageLimitError, setImageLimitError] = useState<string | null>(null);
  const [showDiscardSheet, setShowDiscardSheet] = useState(false);
  const [showDraftInvite, setShowDraftInvite] = useState(false);
  const [draftForRestore, setDraftForRestore] = useState<LoadedPostDraft | null>(
    null,
  );
  const draftInviteBarRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null);
  const [emojiPickerPosition, setEmojiPickerPosition] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);
  const [lastSavedCursorPos, setLastSavedCursorPos] = useState<number | null>(
    null,
  );

  const { data, error } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: mentionQuery, limit: 10 },
    skip: !mentionQuery || mentionQuery.trim().length === 0 || !showMentions, // Only run when user has typed "@" and is searching
  });

  const handleUpload = (file: File) => {
    // ✅ Check if image limit is reached
    if (images.length >= maxImages) {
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
        setShowDiscardSheet(false);
        if (composeDraftKey) {
          try {
            localStorage.removeItem(composeDraftKey);
          } catch {
            /* ignore */
          }
        }
        setShowDraftInvite(false);
        setDraftForRestore(null);
        if (isProcessing && created?.slug) {
          setProcessingPostSlug(created.slug);
          if (created.id) {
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
        }
      },
      onError: (err) => {
        console.error("Create post error:", err);
        const apolloError = err as any;
        const errorMessage =
          err.message ||
          apolloError?.graphQLErrors?.[0]?.message ||
          apolloError?.networkError?.message ||
          "";
        const errorCode =
          apolloError?.graphQLErrors?.[0]?.extensions?.code ||
          apolloError?.extensions?.code;

        if (
          errorMessage.includes("Identity verification required") ||
          errorCode === "IDENTITY_VERIFICATION_REQUIRED"
        ) {
          router.push("/identity-verificcation");
        }
      },
    },
  );

  const handleCreatePost = async () => {
    if (!text.trim() && images.length === 0) return;

    const filesToUpload: File[] = images
      .map((i) => i.file)
      .filter(Boolean) as File[];

    pendingImagesCountRef.current = filesToUpload.length;

    try {
      await createPost({
        variables: {
          content: text,
          files: filesToUpload,
          visibility: postVisibility,
        },
      });
    } catch (err) {
      console.error("Create post failed:", err);
    }
  };

  const clearComposerState = () => {
    setImages((prev) => {
      for (const img of prev) {
        if (img.file && img.url.startsWith("blob:")) {
          try {
            URL.revokeObjectURL(img.url);
          } catch {
            /* ignore */
          }
        }
      }
      return [];
    });
    setText("");
    setImageLimitError(null);
    setShowMentions(false);
    setMentionQuery("");
    setLastAtPos(null);
  };

  const hasComposerContent =
    images.length > 0 || text.length > 0;

  const handleBrushClearClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (!hasComposerContent) return;
    setShowDiscardSheet(true);
  };

  const handleSaveDraftFromInput = async () => {
    if (!composeDraftKey) {
      setShowDiscardSheet(false);
      clearComposerState();
      return;
    }
    try {
      const draftImages = await serializeImagesForDraft(images, maxImages);
      localStorage.setItem(
        composeDraftKey,
        JSON.stringify({
          text,
          visibility: postVisibility,
          savedAt: Date.now(),
          images: draftImages,
        }),
      );
      setShowDiscardSheet(false);
      setShowDraftInvite(false);
      setDraftForRestore(null);
      clearComposerState();
    } catch (err) {
      console.error(err);
      const quota =
        err instanceof DOMException && err.name === "QuotaExceededError";
      setImageLimitError(
        quota
          ? "Draft is too large to save. Try fewer or smaller images."
          : "Could not save draft. Please try again.",
      );
      window.setTimeout(() => setImageLimitError(null), 6000);
    }
  };

  const handleDiscardFromSheet = () => {
    if (composeDraftKey) {
      try {
        localStorage.removeItem(composeDraftKey);
      } catch {
        /* ignore */
      }
    }
    setShowDiscardSheet(false);
    setShowDraftInvite(false);
    setDraftForRestore(null);
    clearComposerState();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    const files = Array.from(event.target.files);

    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      event.target.value = "";
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    filesToProcess.forEach(handleUpload);


    event.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/"),
    );

    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    filesToProcess.forEach(handleUpload);

  };

  const handleRemoveImage = (index: number) => {
    const img = images[index];
    if (img && img.file && img.url.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(img.url);
      } catch { }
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
          } catch {
            // ignore
          }
        }
        return {
          ...img,
          file,
          url: previewUrl,
          uploading: false,
        };
      }),
    );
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

  const charCount = text.length;
  const progress = Math.min((charCount / maxChars) * 100, 100);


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

  const openMobileComposer = () => {
    if (isIdentityVerificationPending) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }
    setMobileInitialFiles(undefined);
    setShowMobileModal(true);
  };

  const handleMobileTriggerFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const raw = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (!raw.length) return;

    const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif"];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif"];
    const valid = raw
      .filter((file) => {
        const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
        return (
          allowedMimeTypes.includes(file.type) &&
          allowedExtensions.includes(ext)
        );
      })
      .slice(0, maxImages);

    if (isIdentityVerificationPending) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }

    if (!valid.length) return;

    setMobileInitialFiles(valid);
    setShowMobileModal(true);
  };

  const onMobileCameraClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isIdentityVerificationPending) {
      window.dispatchEvent(new CustomEvent("showIdentityVerificationPopup"));
      return;
    }
    if (!user) return;
    mobileTriggerFileInputRef.current?.click();
  };

  const handleComposerFocusIn = () => {
    if (isIdentityVerificationPending) return;
    const loaded = loadPostDraftFromStorage(composeDraftKey);
    setDraftForRestore(loaded);
    setShowDraftInvite(Boolean(loaded));
  };

  const handleComposerFocusOut = (e: React.FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (
      draftInviteBarRef.current &&
      next &&
      draftInviteBarRef.current.contains(next)
    ) {
      return;
    }
    setShowDraftInvite(false);
  };

  const handleRestoreFeedDraft = async () => {
    const loaded =
      draftForRestore ?? loadPostDraftFromStorage(composeDraftKey);
    if (!loaded) return;
    images.forEach((img) => {
      if (img.file && img.url.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(img.url);
        } catch {
          /* ignore */
        }
      }
    });
    if (loaded.rawImages?.length) {
      const restored = await deserializeDraftImagesToLocals(
        loaded.rawImages,
        maxImages,
      );
      setImages(restored);
    } else {
      setImages([]);
    }
    setText(loaded.text);
    setPostVisibility(loaded.visibility);
    if (composeDraftKey) {
      try {
        localStorage.removeItem(composeDraftKey);
      } catch {
        /* ignore */
      }
    }
    setDraftForRestore(null);
    setShowDraftInvite(false);
    setShowMentions(false);
    setMentionQuery("");
    setLastAtPos(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleDismissFeedDraft = () => {
    if (composeDraftKey) {
      try {
        localStorage.removeItem(composeDraftKey);
      } catch {
        /* ignore */
      }
    }
    setDraftForRestore(null);
    setShowDraftInvite(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return (
    <>
      {processingPostSlug && (
        <ProcessingModal
          postSlug={processingPostSlug}
          onClose={() => setProcessingPostSlug(null)}
        />
      )}
      {/* --- Mobile View (Trigger Box) --- */}
      <div className="block md:hidden">
        <input
          ref={mobileTriggerFileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
          multiple
          className="hidden"
          onChange={handleMobileTriggerFileChange}
          aria-hidden
        />
        <div
          className={`mb-2 flex cursor-pointer items-center justify-between border-y border-gray-200 bg-white py-3 ${isIdentityVerificationPending ? "opacity-75" : ""
            }`}
          onClick={openMobileComposer}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {user?.profile?.profileImage ? (
              <Image
                src={
                  getImageUrl(user.profile.profileImage) ??
                  "/default-avatar.png"
                }
                className="h-10 w-10 rounded-full object-cover"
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
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3F51B5] text-white"
              />
            )}
            <span className="truncate text-[16px] text-[#8E8E8E]">
              Share your thoughts
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1 pl-2 text-[#3F51B5]">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-lg focus:outline-none"
              onClick={onMobileCameraClick}
              aria-label="Add photos"
            >
              <CameraIcon />
            </button>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-lg focus:outline-none"
              aria-label="Open composer"
            >
              <EmojiIcon />
            </button>
          </div>
        </div>

        {showMobileModal && (
          <CreatePostSmScreen
            initialImageFiles={mobileInitialFiles}
            onClose={() => {
              setShowMobileModal(false);
              setMobileInitialFiles(undefined);
            }}
          />
        )}
      </div>

      {/* --- Desktop View (Existing Input Box) --- */}


      <div
        className={`relative hidden md:block border border-[#C6C6C6] rounded-xl px-2 sm:px-4 py-2 mb-6  ${showMentions || showDiscardSheet ? "" : "overflow-hidden"} scrollbar-hidden ${isIdentityVerificationPending ? "opacity-75 pointer-events-auto" : ""
          }`}
        onClick={(e) => {
          e.stopPropagation();
          if (isIdentityVerificationPending) {
            window.dispatchEvent(
              new CustomEvent("showIdentityVerificationPopup"),
            );
            return;
          }
          setShowEmojiPicker(false);
          setShowVisibilityModal(false);
        }}
      >

        <div className="flex justify-between items-center gap-2">
          <div className="flex gap-2 justify-start items-center">
            <div>
              <CreatePostUserProfile height={9} />
            </div>
            <div className=" text-xs sm:text-sm space-x-1 flex items-center flex-wrap gap-1">
              <div className="bg-[#F2F2F2] px-2 sm:px-3 rounded-2xl py-0.5 whitespace-nowrap">
                <span className="text-gray-600">Feed</span>
              </div>
              <span className="text-gray-600 hidden sm:inline">•</span>
              <div
                className="relative flex items-center gap-1 sm:gap-2 bg-[#F2F2F2] px-2 sm:px-3 rounded-2xl py-0.5"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVisibilityModal(!showVisisbilityModal);
                }}
              >
                <span className="text-gray-600 text-xs sm:text-sm whitespace-nowrap">
                  {postVisibility
                    .toLowerCase()
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (char) => char.toUpperCase())}
                </span>
                {/* <IoIosArrowDown
                  size={16}
                  className="text-black sm:w-5 sm:h-5"
                /> */}
                {showVisisbilityModal ? (
                  <IoIosArrowDown
                    size={14}
                    className="rotate-180 text-black sm:w-5 sm:h-5"
                  />
                ) : (
                  <IoIosArrowDown
                    className=" text-black sm:w-5 sm:h-5"
                    size={14}
                  />
                )}

                {showVisisbilityModal && (
                  <div className="absolute right-0 sm:right-2 top-7 bg-[#F2F2F2] z-50 border space-y-1 border-gray-300 w-24 sm:w-28 rounded-lg py-2 sm:py-3 px-2 sm:px-3">
                    {visibility.map((item: string, index: number) => (
                      <div
                        key={index}
                        className="flex flex-col items-start z-999 cursor-pointer"
                        onClick={() => {
                          setPostVisibility(item);
                          setShowVisibilityModal(false);
                        }}
                      >
                        <span className="text-gray-700 text-xs">
                          {item
                            .toLowerCase()
                            .replace(/_/g, " ")
                            .replace(/\b\w/g, (char) => char.toUpperCase())}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-3  text-lg sm:text-xl text-gray-500 flex-shrink-0">
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (isIdentityVerificationPending) {
                    window.dispatchEvent(
                      new CustomEvent("showIdentityVerificationPopup"),
                    );
                    return;
                  }
                  // ✅ Don't allow clicking if limit is reached (silently disabled)
                  if (images.length >= maxImages) return;
                  fileInputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (images.length < maxImages) {
                    setIsDragging(true);
                  }
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-lg relative transition-colors ${!user ? "cursor-not-allowed opacity-50" : ""
                  } ${images.length >= maxImages
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer"
                  } ${isDragging && images.length < maxImages
                    ? "bg-blue-50 border-2 border-blue-400"
                    : ""
                  }`}
                title={
                  images.length >= maxImages
                    ? `Maximum ${maxImages} images allowed`
                    : "Upload images"
                }
              >
                <CameraIcon />
                {images.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#3F51B5] text-white text-[10px] leading-[18px] text-center">
                    {images.length}
                  </span>
                )}
              </div>
              {/* Hidden File Input */}
              <input
                type="file"
                accept="image/*"
                multiple
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
                disabled={!user || isIdentityVerificationPending}
              />
              <div className="relative h-6">
                <button
                  ref={emojiButtonRef}
                  className="hover:text-gray-700 "
                  disabled={!user || isIdentityVerificationPending}
                  onClick={(e) => {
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
                      const gap = 8;
                      const viewportPadding = 12;
                      // Prefer above the button; fallback below if not enough space
                      const spaceAbove = rect.top - viewportPadding;
                      const spaceBelow =
                        window.innerHeight - rect.bottom - viewportPadding;
                      const maxPickerHeight = Math.min(
                        400,
                        Math.max(spaceAbove, spaceBelow) - gap,
                      );
                      const fitsAbove = spaceAbove >= maxPickerHeight + gap;
                      const top = fitsAbove
                        ? rect.top - maxPickerHeight - gap
                        : rect.bottom + gap;
                      // Align picker with trigger: right edge of picker near right edge of button, clamped to viewport
                      let left = rect.right - pickerWidth;
                      left = Math.max(
                        viewportPadding,
                        Math.min(
                          left,
                          window.innerWidth - pickerWidth - viewportPadding,
                        ),
                      );
                      setEmojiPickerPosition({
                        top,
                        left,
                        maxHeight: Math.max(280, maxPickerHeight),
                      });
                    }

                    if (!showEmojiPicker && textareaRef.current) {
                      setLastSavedCursorPos(textareaRef.current.selectionStart);
                    }
                    setShowEmojiPicker((prev) => !prev);
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <EmojiIcon />
                </button>
                {showEmojiPicker &&
                  emojiPickerPosition &&
                  typeof window !== "undefined" &&
                  createPortal(
                    <>
                      {/* Backdrop to close on outside click */}
                      <div
                        className="fixed inset-0 z-40 bg-transparent"
                        onClick={() => {
                          setShowEmojiPicker(false);
                          setEmojiPickerPosition(null);
                        }}
                      />
                      {/* Emoji Picker: viewport-aware position, anchored to trigger button */}
                      <div
                        className="fixed z-[60] w-full max-w-[90vw] sm:max-w-[400px]"
                        style={{
                          top: `${emojiPickerPosition.top}px`,
                          left: `${emojiPickerPosition.left}px`,
                          width: `${Math.min(400, window.innerWidth * 0.9)}px`,
                        }}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        <div className="bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
                          <EmojiPickerElement
                            className="w-full"
                            style={{ width: "100%" }}
                            onEmojiClick={(emoji: string) => {
                              if (textareaRef.current) {
                                const cursorPos =
                                  lastSavedCursorPos !== null
                                    ? lastSavedCursorPos
                                    : textareaRef.current.selectionStart;
                                const value = text;
                                const newValue =
                                  value.slice(0, cursorPos) +
                                  emoji +
                                  value.slice(cursorPos);

                                setText(newValue);

                                const newCursorPos =
                                  cursorPos + emoji.length;
                                setLastSavedCursorPos(newCursorPos);

                                setTimeout(() => {
                                  textareaRef.current!.focus();
                                  textareaRef.current!.selectionStart =
                                    textareaRef.current!.selectionEnd =
                                    newCursorPos;
                                }, 0);
                              }
                            }}
                          />
                        </div>
                      </div>
                    </>,
                    document.body,
                  )}
              </div>

              {/* <LocateIcon /> */}
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2 sm:gap-3 w-full min-w-0">
          {/* Profile */}


          {/* Content */}
          <div className="flex flex-col w-full min-w-0 flex-1">

            {/* Text Area - use CreatePostTextArea so cursor and text stay aligned (no overlay highlighter) */}
            <div
              className={`relative w-full min-w-0 mt-2 ${!user ? "pointer-events-none opacity-60" : ""
                }`}
              onFocusCapture={handleComposerFocusIn}
              onBlurCapture={handleComposerFocusOut}
            >
              {showDraftInvite && draftForRestore && (
                <div
                  ref={draftInviteBarRef}
                  className="mb-2 flex items-center gap-2 rounded-xl border border-[#3F51B5]/25 bg-[#3F51B5]/[0.06] px-3 py-2.5"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <p className="flex-1 text-[13px] leading-snug text-gray-700">
                    You have a saved draft.
                  </p>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      void handleRestoreFeedDraft();
                    }}
                    className="shrink-0 rounded-full bg-[#3F51B5] px-3 py-1 text-[12px] font-semibold text-white"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleDismissFeedDraft}
                    className="shrink-0 text-gray-400 hover:text-gray-600"
                    aria-label="Dismiss draft"
                  >
                    <IoClose size={16} />
                  </button>
                </div>
              )}
              <CreatePostTextArea
                ref={textareaRef}
                value={text}
                onChange={handleTextChange}
                placeholder="Share your thoughts... "
                maxChars={maxChars}
                charCount={charCount}
                readOnly={!!isIdentityVerificationPending}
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
              {/* Mention dropdown */}
              {showMentions && (
                <div className="absolute left-0 top-full w-full sm:w-64 max-w-[280px] border border-white bg-white rounded-md shadow-lg z-100 max-h-48 overflow-y-auto scrollbar-hidden">
                  {data?.searchUsersForMention
                    .filter((u) =>
                      u.username
                        .toLowerCase()
                        .includes(mentionQuery.toLowerCase()),
                    )
                    .map((u) => (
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
                            src={getImageUrl(u?.profileImage)}
                            className="w-9 h-9 rounded-full"
                            alt="Profile"
                            width={40}
                            height={40}
                            unoptimized
                          />
                        ) : (
                          <TextShowOnProfile
                            firstLetter={
                              u?.name?.charAt(0).toUpperCase() ?? "A"
                            }
                            className="w-9 h-9 rounded-full bg-[#3F51B5] flex items-center justify-center"
                          />
                        )}
                        <div className="ml-2">
                          <p className="text-sm font-medium text-[#1C1C1C] flex items-center gap-1">
                            <span className="truncate">{u.name}</span>
                            {u.verifiedBadge ? (
                              <span className="inline-flex shrink-0 translate-y-px [&_svg]:h-[15px] [&_svg]:w-[15px]">
                                <VerifiedBadge />
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-gray-500">@{u.username}</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* ✅ Error message for image limit */}
            {imageLimitError && (
              <div className="mt-2 mr-0 sm:mr-12 bg-red-50 border border-red-200 rounded-lg p-2 sm:p-3 flex items-start gap-2">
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

            {/* Images block BELOW textarea */}
            {images?.length > 0 && (
              <div
                className=""
                onClick={(e) => e.stopPropagation()}
              >
                {/* ✅ Image count indicator */}

                <ImageUploader
                  images={images}
                  onUpload={handleUpload}
                  onRemove={handleRemoveImage}
                  onEdit={handleEditImage}
                  from={"DirectPost"}
                />
              </div>
            )}
          </div>
        </div>
        <div className="flex mt-2 pl-0 items-center justify-end gap-2 flex-wrap">

          {/* Progress Circle and Post button aligned right */}
          <div
            className={`flex items-center justify-end gap-1 sm:gap-2 flex-shrink-0 ${images?.length >= 3 ? "mr-0" : ""
              }`}
          >

            {hasComposerContent && (
              <button
                type="button"
                aria-label="Clear composer"
                className="text-btnColor disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                onClick={handleBrushClearClick}
                disabled={creating}
              >
                <span className="text-sm">Clear</span>
              </button>
            )}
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
                    text.length > maxChars ? "text-red-500" : "text-blue-600"
                  }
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
              </svg>
            </div>
            {/* <button
              className="px-3 sm:px-4 py-1 border rounded-full text-blue-600 cursor-pointer font-medium disabled:opacity-50 text-sm sm:text-base whitespace-nowrap"
              onClick={handleCreatePost}
              disabled={
                creating ||
                (!text.trim() && images.length === 0) ||
                !user ||
                text.length > maxChars ||
                isIdentityVerificationPending
              }
    
            >
              
              
              {creating ? (
                <span className="flex items-center justify-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                </span>
              ) : (
                "Clear"
              )}
            </button> */}



            <button
              className="px-4 py-1.5 bg-btnColor border rounded-full text-white cursor-pointer font-medium disabled:opacity-50 text-sm sm:text-base whitespace-nowrap inline-flex items-center justify-center min-w-[92px]"
              onClick={handleCreatePost}
              disabled={
                creating ||
                (!text.trim() && images.length === 0) ||
                !user ||
                text.length > maxChars ||
                isIdentityVerificationPending
              }

            >


              {creating ? (
                <span className="inline-flex items-center justify-center">
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
                </span>
              ) : (
                "Submit"
              )}
            </button>
          </div>
        </div>
      </div>

      {showDiscardSheet &&
        typeof window !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-input-discard-title"
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 px-4"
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

              <h2
                id="post-input-discard-title"
                className="mb-2 text-center text-[20px] font-bold text-gray-900"
              >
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
                onClick={handleSaveDraftFromInput}
                className="mb-3 w-full cursor-pointer rounded-full border border-[#3F51B5] py-3.5 text-[15px] font-semibold text-[#3F51B5] transition active:opacity-80"
              >
                Save as Draft
              </button>

              <button
                type="button"
                onClick={handleDiscardFromSheet}
                className="w-full cursor-pointer py-2 text-[15px] font-semibold text-red-500 transition active:opacity-70"
              >
                Discard Post
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export default PostInputBox;
