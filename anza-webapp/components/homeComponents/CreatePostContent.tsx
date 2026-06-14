"use client";
import { RootState } from "@/redux/store";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { SlLocationPin } from "react-icons/sl";
import { useSelector, useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import {
  CameraIcon,
  CloseButtonWithoutBorderIcon,
  HappyEmojiIcon,
  VerifiedBadge,
} from "../icons";
import {
  UPDATE_POST_MUTATION,
  CREATE_POST,
  SEARCH_USER_FOR_MENTION,
  SEARCH_HASH_TAGS_QUERY,
} from "@/lib/graphql/apis"; // ✅ adjust import
import { useMutation, useQuery } from "@apollo/client/react";
import {
  Post,
  PostImage,
  SearchUsersForMentionResponse,
  SearchUsersForMentionVars,
} from "@/utils/types";
import { getImageUrl } from "@/utils/Helper";
import ImageUploader from "./ImageUploader";
import { addPost, mergePostUpdate } from "@/redux/store/slices/postsSlice";
import { mergePostUpdate as mergePostUpdateInDetail } from "@/redux/store/slices/singlePostSlice";
import { watchPostUntilProcessed } from "@/redux/store/slices/uiToastSlice";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import {
  HashTag,
  HashTagResponse,
  HashTagVars,
} from "@/utils/searchSuggestionTypes";
import CreatePostUserProfile from "./CreatePostUserProfile";
import CreatePostTextArea, {
  type CreatePostTextAreaHandle,
} from "./CreatePostTextArea";
import { IoClose } from "react-icons/io5";
import ProcessingModal from "./Model/ProcessingModal";
import {
  type DraftStoredImage,
  deserializeDraftImagesToLocals,
  serializeImagesForDraft,
} from "@/lib/postDraftStorage";

interface UploadMediaResponse {
  uploadMedia: {
    id: string;
    mediaGroupId: string;
    order: number;
    url: string;
  };
}
interface LocalImage {
  id: string;
  url: string; // preview (object URL) or server URL
  uploading: boolean;
  file?: File; // optional: present for newly selected local files
}
interface CreatePostResponse {
  createPost: Post; // ✅ because your mutation returns a full Post
}

/** Merge `updatePost` GraphQL payload into an existing feed `Post` (keeps fields the mutation omits). */
function buildMergedPostFromUpdate(
  u: {
    id: string;
    content: string;
    createdAt: string;
    liked: boolean;
    slug: string;
    likesCount: number;
    commentsCount: number;
    repostsCount: number;
    processed?: boolean | null;
    images?: Array<{
      id?: string;
      order?: number;
      mediumUrl?: string | null;
      largeUrl?: string | null;
      smallUrl?: string | null;
      orientation?: string | null;
      originalUrl?: string | null;
      thumbnailUrl?: string | null;
      preview?: string | null;
      status?: string | null;
    }> | null;
    author: {
      id: string;
      name: string;
      username: string;
      profileImage: string | null;
      verifiedBadge: boolean;
    };
  },
  prev: Post,
  visibility: string,
): Post {
  const apiImages = u.images ?? [];
  const imagesForPost: PostImage[] = apiImages.map((img, i) => {
    const hasValidUrls = !!(
      img &&
      (img.mediumUrl || img.largeUrl || img.smallUrl)
    );
    const isStillProcessing =
      img?.status === "PROCESSING" ||
      img?.status === "PENDING" ||
      !hasValidUrls;
    if (img && !isStillProcessing && hasValidUrls) {
      return {
        id: img.id!,
        order: img.order ?? i,
        largeUrl: img.largeUrl ?? "",
        mediumUrl: img.mediumUrl ?? "",
        smallUrl: img.smallUrl ?? "",
        orientation: (img.orientation as
          | "PORTRAIT"
          | "LANDSCAPE"
          | "SQUARE") ?? "PORTRAIT",
        originalUrl: img.originalUrl,
        thumbnailUrl: img.thumbnailUrl,
        status: img.status,
        preview: img.preview ?? null,
      };
    }
    return {
      id: img?.id ?? `pending-${u.id}-${i}`,
      order: img?.order ?? i,
      status: img?.status ?? "PROCESSING",
      largeUrl: "",
      mediumUrl: "",
      smallUrl: "",
      originalUrl: img?.originalUrl ?? "",
      thumbnailUrl: img?.thumbnailUrl,
      preview: img?.preview ?? null,
      orientation:
        (img?.orientation as "PORTRAIT" | "LANDSCAPE" | "SQUARE") ??
        "PORTRAIT",
    };
  });

  const hasProcessing =
    u.processed === false ||
    imagesForPost.some(
      (img) =>
        img.status === "PROCESSING" ||
        img.status === "PENDING" ||
        !(img.mediumUrl || img.largeUrl || img.smallUrl),
    );

  return {
    ...prev,
    id: u.id,
    content: u.content,
    createdAt: u.createdAt,
    liked: u.liked,
    slug: u.slug ?? prev.slug,
    author: {
      ...prev.author,
      id: u.author.id,
      name: u.author.name,
      username: u.author.username,
      verifiedBadge: u.author.verifiedBadge,
      profileImage: u.author.profileImage,
    },
    likesCount: u.likesCount,
    commentsCount: u.commentsCount,
    repostsCount: u.repostsCount,
    images: imagesForPost,
    processed: u.processed ?? !hasProcessing,
    visibility,
  };
}

const visibility = ["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"];

export default function CreatePostContent({
  onClose,
  editPostData,
}: {
  onClose: () => void;
  editPostData?: Post | null;
}) {
  const dispatch = useDispatch();
  const router = useRouter();
  const [images, setImages] = useState<LocalImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState<boolean>(false);
  const textareaRef = useRef<CreatePostTextAreaHandle | null>(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [hashTagQuery, setHashTagQuery] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [showHashTags, setShowHashTags] = useState(false);
  const [lastAtPos, setLastAtPos] = useState<number | null>(null);
  const [lastHashPos, setLastHashPos] = useState<number | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [lastSavedCursorPos, setLastSavedCursorPos] = useState<number | null>(null);
  const emojiPickerBtnRef = useRef<HTMLButtonElement | null>(null);
  const [postVisibility, setPostVisibility] = useState<string>("PUBLIC");
  const [showVisisbilityModal, setShowVisibilityModal] =
    useState<boolean>(false);
  const [showDiscardSheet, setShowDiscardSheet] = useState<boolean>(false);
  const [hasDraft, setHasDraft] = useState<boolean>(false);
  const [processingPostSlug, setProcessingPostSlug] = useState<string | null>(null);
  const [draftData, setDraftData] = useState<{
    text: string;
    visibility: string;
    rawImages?: DraftStoredImage[];
  } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const maxChars = 2500;
  const maxImages = 5;
  const [imageLimitError, setImageLimitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImagesCountRef = useRef<number>(0);
  const user = useSelector((state: RootState) => state.auth.user);
  const draftKey = user?.profile?.id ? `post_draft_${user.profile.id}` : null;

  // On mount: read saved draft from localStorage (same key as mobile composer)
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

  // On mount : If EditData Exist place that data in the field
  useEffect(() => {
    if (editPostData) {
      setText(editPostData.content || "");
      setPostVisibility("PUBLIC"); // or editPostData.visibility if you have that field
      if (editPostData.images && editPostData.images.length > 0) {
        setImages(
          editPostData.images.map((img) => ({
            id: img.id || Math.random().toString(36).substring(2, 9),
            url: getImageUrl(img.largeUrl || img.mediumUrl || img.smallUrl),
            uploading: false,
          })),
        );
      }
    }
  }, [editPostData]);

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
      try { localStorage.removeItem(draftKey); } catch {}
    }
  };

  // Search user For Mention
  const { data, error } = useQuery<
    SearchUsersForMentionResponse,
    SearchUsersForMentionVars
  >(SEARCH_USER_FOR_MENTION, {
    variables: { query: mentionQuery || "", limit: 10 },
    skip:
      !mentionQuery ||
      typeof mentionQuery !== "string" ||
      mentionQuery.trim().length === 0 ||
      !showMentions, // Only run when user has typed "@" and is searching
  });

  // Search Hash Tags
  const { data: hashTagsData, error: hashTagsError } = useQuery<
    HashTagResponse,
    HashTagVars
  >(SEARCH_HASH_TAGS_QUERY, {
    variables: { prefix: hashTagQuery, limit: 10 },
  });

  // --- KEEP ImageUploader-compatible API: parent provides `handleUpload(file)` so child can call it ---
  const handleUpload = (file: File) => {
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif"];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif"];

    const fileExtension = file.name
      .slice(file.name.lastIndexOf("."))
      .toLowerCase();

    const isValidMime = allowedMimeTypes.includes(file.type);
    const isValidExtension = allowedExtensions.includes(fileExtension);

    if (!isValidMime || !isValidExtension) {
      setImageLimitError(
        "Invalid file format. Please upload JPEG, PNG, or GIF images. JFIF is not supported.",
      );
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }

    // ✅ Check if image limit is reached
    if (images.length >= maxImages) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      // Auto-hide error after 5 seconds
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }

    // Clear any previous errors
    setImageLimitError(null);

    const tempId = Math.random().toString(36).substring(2, 9);
    const previewUrl = URL.createObjectURL(file);

    const local: LocalImage = {
      id: tempId,
      url: previewUrl,
      uploading: false, // not uploading yet; we will upload when createPost is called
      file,
    };

    setImages((prev) => [...prev, local]);
  };

  // createPost expects files: [Upload!]!, we will pass actual File[] extracted from images
  const [createPost, { loading: creating }] = useMutation<CreatePostResponse>(
    CREATE_POST,
    {
      onCompleted: (data) => {
        let isProcessing = false;
        const created = data?.createPost;
        if (created) {
          const apiImages = created.images ?? [];
          const pendingCount = pendingImagesCountRef.current;
          // Only create processing slots if user actually uploaded media.
          // For text-only posts, keep images empty to avoid fake processing badge.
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
            postedFor: created.postedFor ?? null,
            originalPostUnavailable: false,
            originalPostUnavailableMessage: "",
            processed:
              (created as { processed?: boolean }).processed ?? !hasProcessing,
          };

          // Only push to feed when backend marks post as fully processed.
          if (isProcessedTrue) {
            dispatch(addPost(newPost));
          }
        }
        setText("");
        setImages([]);
        setImageLimitError(null);
        if (draftKey) {
          try { localStorage.removeItem(draftKey); } catch {}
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
          onClose();
        }
      },
      onError: (err) => {
        const apolloError = err as any;
        const errorMessage =
          err?.message ||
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

  // Update Post Mutation
  const [updatePost, { loading: updating }] = useMutation(
    UPDATE_POST_MUTATION,
    {
      onCompleted: (data: any) => {
        setImageLimitError(null);
        const u = data?.updatePost;
        if (!u?.id || !editPostData) {
          onClose();
          return;
        }
        const merged = buildMergedPostFromUpdate(u, editPostData, postVisibility);
        dispatch(mergePostUpdate(merged));
        dispatch(mergePostUpdateInDetail(merged));

        setText("");
        setImages([]);
        onClose();
      },
      onError: (err) => {
        console.error("Update post error:", err);
        // Check if error is "Identity verification required"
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
          // Redirect to identity verification page
          // Don't close modal - user should come back to continue creating post
          router.push("/identity-verificcation");
        }
      },
    },
  );

  // Handle update post function
  const handleUpdatePost = async () => {
    if (!editPostData) return;
    setSaving(true);

    try {
      // collect new files only (local images with file property)
      const newFiles = images
        .filter((img) => img.file)
        .map((img) => img.file!) as File[];

      // collect image IDs to delete (those that existed in editPostData but are no longer in images)
      const existingIds = editPostData.images?.map((img) => img.id) || [];
      const currentIds = images.map((img) => img.id);
      const deleteImageIds = existingIds.filter(
        (id) => !currentIds.includes(id),
      );

      await updatePost({
        variables: {
          postId: editPostData.id,
          content: text.slice(0, maxChars),
          visibility: postVisibility,
          files: newFiles.length > 0 ? newFiles : [],
          deleteImageIds: deleteImageIds.length > 0 ? deleteImageIds : [],
        },
      });

      setSaving(false);
    } catch (err: any) {
      console.error("Update post failed:", err);
      setSaving(false);

      // Check if error is "Identity verification required"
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

  // createPost handler: extract Files from LocalImage[] and pass to mutation
  const handleCreatePost = async () => {
    if (!text.trim() && images.length === 0) return;
    setSaving(true); // Start Loader
    // gather File[] from images (only those with a file property)
    const filesToUpload: File[] = images
      .map((i) => i.file)
      .filter(Boolean) as File[];

    pendingImagesCountRef.current = filesToUpload.length;

    try {
      await createPost({
        variables: {
          content: text.slice(0, maxChars),
          files: filesToUpload, // Apollo Upload should handle this
          visibility: postVisibility,
        },
      });
      setSaving(false); // stop loader
    } catch (err: any) {
      console.error("Create post failed:", err);
      setSaving(false); // stop loader

      // Check if error is "Identity verification required"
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

  // file input (when parent file input used)
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    const files = Array.from(event.target.files);

    // ✅ Only process files up to the limit
    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      event.target.value = "";
      return;
    }

    // Process only the number of files that fit within the limit
    const filesToProcess = files.slice(0, remainingSlots);
    filesToProcess.forEach(handleUpload);

    // Show error if user tried to upload more than allowed
    if (files.length > remainingSlots) {
      setImageLimitError(
        `You can only upload up to ${maxImages} images. Only ${remainingSlots} image(s) were added.`,
      );
      setTimeout(() => setImageLimitError(null), 5000);
    }

    event.target.value = "";
  };

  // 📌 Drag & Drop Handlers
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif"];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif"];

    const files = Array.from(e.dataTransfer.files).filter((f) => {
      const fileExtension = f.name
        .slice(f.name.lastIndexOf("."))
        .toLowerCase();
      const isValidMime = allowedMimeTypes.includes(f.type);
      const isValidExtension = allowedExtensions.includes(fileExtension);
      return isValidMime && isValidExtension;
    });

    // ✅ Only process files up to the limit
    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      setImageLimitError(`You can only upload up to ${maxImages} images`);
      setTimeout(() => setImageLimitError(null), 5000);
      return;
    }

    // Process only the number of files that fit within the limit
    const filesToProcess = files.slice(0, remainingSlots);
    filesToProcess.forEach(handleUpload);

    // Show error if user tried to drop more than allowed
    if (files.length > remainingSlots) {
      setImageLimitError(
        `You can only upload up to ${maxImages} images. Only ${remainingSlots} image(s) were added.`,
      );
      setTimeout(() => setImageLimitError(null), 5000);
    }
  };

  // 📌 Remove image (frontend only — doesn't delete from server yet)
  const handleRemoveImage = (index: number) => {
    // revoke object URL for new local previews to avoid leaks
    const img = images[index];
    if (img && img.file && img.url.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(img.url);
      } catch {}
    }
    setImages((prev) => prev.filter((_, i) => i !== index));
    // ✅ Clear error when image is removed (user can now upload again)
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

  // Detect mentions  and Hash tags
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setText(value);

    const cursorPos = e.target.selectionStart;

    // 🔹 Detect last @ and #
    const lastAt = value.lastIndexOf("@", cursorPos - 1);
    const lastHash = value.lastIndexOf("#", cursorPos - 1);

    // 🧠 Detect mention
    if (lastAt !== -1 && (lastHash === -1 || lastAt > lastHash)) {
      setLastAtPos(lastAt);
      const query = value.slice(lastAt + 1, cursorPos).trim();
      setMentionQuery(query);
      setShowMentions(query.length >= 1);
      setShowHashTags(false);
    }
    // 🧠 Detect hashtag
    else if (lastHash !== -1 && (lastAt === -1 || lastHash > lastAt)) {
      setLastHashPos(lastHash);
      const query = value.slice(lastHash + 1, cursorPos).trim();
      setHashTagQuery(query);
      setShowHashTags(query.length >= 1);
      setShowMentions(false);
    }
    // ❌ None active
    else {
      setShowMentions(false);
      setShowHashTags(false);
    }
  };

  // Insert hashtag into textarea
  const handleSelectHashTag = (tagName: string) => {
    if (lastHashPos === null) return;

    const before = text.slice(0, lastHashPos);
    const after = text.slice(lastHashPos + hashTagQuery.length + 1); // skip #
    const newText = `${before}#${tagName} ${after}`;

    setText(newText);
    setShowHashTags(false);
    setHashTagQuery("");
  };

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

  const charCount = text.length;
  const progress = Math.min((charCount / maxChars) * 100, 100);

  const handleRequestClose = () => {
    // In edit mode just close — draft flow is only for new posts
    if (editPostData) {
      onClose();
      return;
    }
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
        setTimeout(() => setImageLimitError(null), 6000);
        return;
      }
    }
    setShowDiscardSheet(false);
    onClose();
  };

  const handleDiscardPost = () => {
    images.forEach((img) => {
      if (img.file && img.url.startsWith("blob:")) {
        try { URL.revokeObjectURL(img.url); } catch {}
      }
    });
    setImages([]);
    setText("");
    setImageLimitError(null);
    setShowDiscardSheet(false);
    onClose();
  };

  const firstLetter = user?.profile?.name?.charAt(0).toUpperCase();

  if (processingPostSlug) {
    return (
      <ProcessingModal
        postSlug={processingPostSlug}
        onClose={() => {
          setProcessingPostSlug(null);
          onClose();
        }}
      />
    );
  }

  return (
    <div
      className="w-full max-w-2xl max-h-[700px] flex flex-col overflow-hidden mx-auto bg-white relative mt-1 px-4 rounded-3xl relative py-5"
      onClick={(e) => {
        e.stopPropagation();
        setShowEmojiPicker(false);
        setShowVisibilityModal(false);
      }}
    >
      {/* Loader Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-white bg-opacity-70 flex items-center justify-center z-50">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-shrink-0 justify-between items-center absolute top-2.5 right-4">
       
        <button
          type="button"
          className="flex items-center cursor-pointer justify-center text-gray-500 hover:bg-gray-100 transition "
          onClick={(e) => {
            e.stopPropagation();
            handleRequestClose();
          }}
        >
          <CloseButtonWithoutBorderIcon className="opacity-80" width={15} height={15} />
        </button>
      </div>

      {/* User Info & Actions fixed */}
      <div className="flex-shrink-0 flex items-start justify-between mt-4 pt-1">
        <div className="flex items-center space-x-3">
          <CreatePostUserProfile height={12} />
          <div className="flex flex-col -mt-1">
            <p className="text-[#1C1C1C] text-[17px] font-semibold flex items-center gap-1">
              {user?.profile?.name}
              {user?.profile?.verifiedBadge && <VerifiedBadge />}
            </p>
            <div className="flex items-center space-x-2 mt-0.5">
              <div className="bg-[#f0f0f0] px-3 py-0.5 rounded-full text-[11px] font-semibold text-gray-700">
                Feed
              </div>
              <div
                className="relative flex items-center gap-1 bg-[#f0f0f0] px-3 py-0.5 rounded-full text-[11px] font-semibold text-gray-700 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVisibilityModal(true);
                }}
              >
                <span>
                  {postVisibility
                    .toLowerCase()
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (char) => char.toUpperCase())}
                </span>
                <svg
                  className="w-[10px] h-[10px] opacity-70 mt[1px]"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
                {showVisisbilityModal && (
                  <div className="absolute right-0 top-6 bg-[#f0f0f0] z-50 border space-y-1 border-gray-300 w-28 rounded-lg py-3 px-3 shadow-md">
                    {visibility.map((item: string, index: number) => (
                      <div
                        key={index}
                        className="flex flex-col items-start cursor-pointer hover:text-[#3F51B5]"
                        onClick={() => setPostVisibility(item)}
                      >
                        <span className="text-gray-700 text-xs font-medium">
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
        </div>

        {/* Action Icons relative to User Info */}
        <div className="flex text-gray-500 gap-2 relative">
          <button
            type="button"
            className="text-[#3F51B5] hover:opacity-80 transition focus:outline-none"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (images.length >= maxImages) {
                setImageLimitError(`You can only upload up to ${maxImages} images`);
                setTimeout(() => setImageLimitError(null), 5000);
                return;
              }
              fileInputRef.current?.click();
            }}
          >
            <CameraIcon width={24} height={24} />
          </button>
          <button
            ref={emojiPickerBtnRef}
            className="text-[#3F51B5] hover:opacity-80 transition focus:outline-none"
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
              className="absolute right-0 top-full mt-2 z-[60] bg-white rounded-lg shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <EmojiPickerElement
                onEmojiClick={(emoji) => {
                  if (textareaRef.current) {
                    const cursorPos = lastSavedCursorPos !== null ? lastSavedCursorPos : textareaRef.current.selectionStart;
                    const value = text;
                    const newValue =
                      value.slice(0, cursorPos) +
                      emoji +
                      value.slice(cursorPos);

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
          <button className="text-[#3F51B5] hover:opacity-80 transition focus:outline-none hidden">
            <SlLocationPin size={22} className="mt-[1px]" />
          </button>
        </div>
      </div>

      {/* Scrollable content: only text area + images; header, user info, and Post button stay fixed */}
      <div
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-0.5 scrollbar-hidden"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {/* Draft restore banner — only shown for new posts, not edits */}
        {hasDraft && draftData && !editPostData && (
          <div className="mb-3 mt-4 flex items-center gap-2 rounded-xl border border-[#3F51B5]/25 bg-[#3F51B5]/[0.06] px-3 py-2.5">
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

        {/* Text Area */}
        <div className="relative mt-8 min-h-[80px]">
          <CreatePostTextArea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            placeholder="Share your thoughts..."
            maxChars={maxChars}
            charCount={charCount}
          />
          {/* Mention dropdown */}
          {showMentions && (
            <div
              className="absolute left-0 top--3 mt-2 w-full  border border-white bg-white rounded-md shadow-lg z-50 max-h-48 overflow-y-auto scrollbar-hidden"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {data?.searchUsersForMention
                .filter((u) =>
                  u.username.toLowerCase().includes(mentionQuery.toLowerCase()),
                )
                .map((u) => {
                  return (
                    <div
                      key={u.id}
                      tabIndex={-1}
                      className="flex items-center p-2  hover:bg-gray-100 cursor-pointer"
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
                          className="rounded-full "
                        />
                      ) : (
                        <TextShowOnProfile
                          firstLetter={u?.name?.charAt(0)?.toUpperCase() ?? "A"}
                          width={8}
                          height={8}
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
          {/* Hash Tag dropdown */}
          {showHashTags &&
            Array.isArray(hashTagsData?.hashTags?.hashTags) &&
            hashTagsData.hashTags.hashTags.length > 0 && (
              <div
                className="absolute left-0 top-full mt-2 w-64 border border-gray-200 bg-white rounded-md shadow-lg z-50 max-h-48 overflow-y-auto scrollbar-hidden"
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
              >
                {hashTagsData.hashTags.hashTags.map((tag: HashTag) => (
                  <div
                    key={tag.name}
                    tabIndex={-1}
                    className="flex items-center p-2 hover:bg-gray-100 cursor-pointer"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectHashTag(tag.name);
                    }}
                  >
                    <span className="text-[#6B21A8] font-semibold text-sm">
                      #{tag.name}
                    </span>
                  </div>
                ))}
              </div>
            )}
        </div>

        {/* Character Count Progress Circle right-aligned above Upload Box */}
        {text.replace(/[\n\r]+$/, '').length > 0 && (
          <div className="flex justify-end w-full mb-2">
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

        {/* ✅ Error message for image limit */}
       

        {/* Upload Box */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            // ✅ Don't allow clicking if limit is reached
            if (images.length >= maxImages) {
              setImageLimitError(
                `You can only upload up to ${maxImages} images`,
              );
              setTimeout(() => setImageLimitError(null), 5000);
              return;
            }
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
          className={`rounded-xl border border-gray-200 relative transition-colors overflow-hidden ${
            images.length >= maxImages
              ? "cursor-not-allowed"
              : "cursor-pointer hover:bg-gray-50"
          } ${
            isDragging && images.length < maxImages
              ? "bg-blue-50 border-2 border-[#3F51B5]"
              : ""
          }`}
          title={
            images.length >= maxImages
              ? `Maximum ${maxImages} images allowed`
              : "Upload images"
          }
        >
          {images.length === 0 ? (
            <div className="py-[70px] flex items-center justify-center rounded-xl bg-white w-full">
              <div className="flex items-center gap-4 hover:opacity-80 transition-opacity">
                <div className="w-[38px] h-[38px] rounded-full bg-[#3F51B5] flex items-center justify-center text-white shadow-sm">
                  <span className="text-[24px] font-medium leading-none">
                    +
                  </span>
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-[#8E8E8E] text-[16px] font-medium tracking-wide">
                  Upload photos
                  </span>
                  <span className="text-[#A2A2A2] text-[13px]">
                    or drag and drop
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="max-w-3xl mx-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* ✅ Image count indicator */}
              <ImageUploader
                images={images}
                onUpload={handleUpload}
                onRemove={handleRemoveImage}
                onEdit={handleEditImage}
              />
            </div>
          )}
        </div>

        {/* Hidden File Input */}
        <input
          type="file"
          accept=".jpg,.jpeg,.png"
          multiple
          ref={fileInputRef}
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Post Button */}
      <button
        onClick={editPostData ? handleUpdatePost : handleCreatePost}
        disabled={
          saving ||
          (!text.trim() && images.length === 0) ||
          text.length > maxChars
        }
        className="cursor-pointer my-2 w-full bg-[#3F51B5] text-white h-[44px] rounded-full font-bold text-[15px] leading-none flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {saving ? (
          <span className="inline-flex items-center justify-center">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
          </span>
        ) : editPostData ? (
          "Update Post"
        ) : (
          "Submit"
        )}
      </button>
      {/* Discard Post modal */}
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
            {/* Icon */}
            <div className="mx-auto mb-5 flex h-[68px] w-full items-center justify-center rounded-full">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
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
              You haven&apos;t finished your post yet.
              What would you like to do with it?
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
              onClick={handleSaveDraft}
              className="mb-3 w-full cursor-pointer rounded-full border border-[#3F51B5] py-3.5 text-[15px] font-semibold text-[#3F51B5] transition active:opacity-80"
            >
              Save as Draft 
            </button>

            <button
              type="button"
              onClick={handleDiscardPost}
              className="w-full cursor-pointer py-2 text-[15px] font-semibold text-red-500 transition active:opacity-70"
            >
              Discard Post
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
