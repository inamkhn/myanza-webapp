"use client";
import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";
import {
  DoubleTickIcon as SharedDoubleTickIcon,
  GalleryIcon,
  HappyEmojiIcon,
  MoreThreeDotIcon,
  SendIcon,
  SingleTickIcon as SharedSingleTickIcon,
  UserProfileIcon,
  VerifiedBadge,
} from "../icons";
import {
  GetMessagesResponse,
  ChatTypingResponse,
  ChatTypingVars,
  MessageType,
  SendMessageResponse,
  MessageReceivedResponse,
  MessageDeliveredResponse,
  MessageDeliveredVars,
  MessageReadResponse,
  MessageReadVars,
  MarkAsReadChatData,
  MarkAsReadChatVars,
  AcceptChatRequestData,
  AcceptChatRequestVars,
  UnBlockChatData,
  UnBlockChatVars,
  ChatMessage,
  MessageSender,
} from "@/utils/chatType";
import { formatPostTime, getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import ClientFormattedTime from "../common/ClientFormattedTime";
import Image from "next/image";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "@/redux/store";
import { useMutation, useSubscription } from "@apollo/client/react";
import {
  SEND_MESSAGE,
  MESSAGE_SUBSCRIPTION,
  MESSAGE_DELIVERED_SUBSCRIPTION,
  MESSAGE_READ_SUBSCRIPTION,
  MESSAGE_DELETE_MUTATION,
  MARK_AS_READ_CHAT,
  ACCEPTED_OR_REJECTED_REQUEST,
  CHAT_TYPING_SUBSCRIPTION,
  UN_BLOCKED_CHAT,
} from "@/lib/graphql/apis";
import EmojiPickerElement from "@/components/common/EmojiPickerElement";
import { BiChevronDown } from "react-icons/bi";
import { BsThreeDots } from "react-icons/bs";
import {
  clearChatMeta,
  setBlockedCount,
  setIsBlockedByMe,
} from "@/redux/store/slices/chatMetaSlice";
import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";
import { AccountStatus } from "@/utils/enum";
import { useSocket } from "@/redux/SocketContext";
import InitSocket from "@/lib/initSocket";
import { FiCornerUpLeft, FiCopy, FiEye, FiTrash2 } from "react-icons/fi";
import { MdBlock } from "react-icons/md";
import { HiOutlineMicrophone } from "react-icons/hi";
import { IoCloseOutline } from "react-icons/io5";

// --- Optimistic message types and storage ---
const PENDING_STORAGE_KEY = (chatId: string) => `anza_chat_pending_${chatId}`;

export type PendingStored = {
  tempId: string;
  content: string;
  status: "SENDING" | "FAILED";
  createdAt: string;
  replyToMessage?: ChatMessage["replyToMessage"];
};

export type OptimisticChatMessage = {
  tempId: string;
  content: string;
  createdAt: string;
  sender: MessageSender;
  type: MessageType;
  status: "SENDING" | "FAILED";
  attachments?: ChatMessage["attachments"];
  replyToMessage?: ChatMessage["replyToMessage"];
};

export type DisplayMessage = ChatMessage | OptimisticChatMessage;

const URL_REGEX =
  /\bhttps?:\/\/[^\s<>()]+|www\.[^\s<>()]+/gi;

function getMessageKey(m: DisplayMessage): string {
  return "id" in m && m.id ? m.id : (m as OptimisticChatMessage).tempId;
}

function isOptimistic(m: DisplayMessage): m is OptimisticChatMessage {
  return "tempId" in m;
}

/** Message status for tick UI: sent (single) | delivered (double gray) | read (double colored) */
function getMessageStatus(m: DisplayMessage): "sent" | "delivered" | "read" {
  if (isOptimistic(m)) return "sent";
  const delivered = "delivered" in m && Boolean((m as ChatMessage).delivered);
  const read = "read" in m && Boolean((m as ChatMessage).read);
  if (delivered && read) return "read";
  if (delivered) return "delivered";
  return "sent";
}

/** Single tick (sent) - ✔ style, gray */
function SingleTickIcon({ className }: { className?: string }) {
  return (
    <SharedSingleTickIcon className={className ?? "shrink-0 text-gray-400"} />
  );
}

/** Double tick (delivered/read) - ✔✔ style, gray or primary */
function DoubleTickIcon({
  className,
  colored = false,
}: {
  className?: string;
  colored?: boolean;
}) {
  const c = colored ? "text-[#3F51B5]" : "text-gray-400";
  return <SharedDoubleTickIcon className={className ?? `shrink-0 ${c}`} />;
}

function getPendingFromStorage(chatId: string): PendingStored[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PENDING_STORAGE_KEY(chatId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingStored[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setPendingInStorage(chatId: string, items: PendingStored[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PENDING_STORAGE_KEY(chatId), JSON.stringify(items));
  } catch {
    // ignore
  }
}

function removePendingFromStorage(chatId: string, tempId: string): void {
  const rest = getPendingFromStorage(chatId).filter((p) => p.tempId !== tempId);
  setPendingInStorage(chatId, rest);
}

function mergeServerWithPending(
  serverMessages: ChatMessage[],
  pending: PendingStored[],
  sender: MessageSender | null,
): DisplayMessage[] {
  if (!sender || pending.length === 0) return serverMessages;
  const optimistic: OptimisticChatMessage[] = pending.map((p) => ({
    tempId: p.tempId,
    content: p.content,
    createdAt: p.createdAt,
    sender,
    type: "TEXT" as MessageType,
    status: p.status,
    replyToMessage: p.replyToMessage,
  }));
  const combined = [...serverMessages, ...optimistic];
  combined.sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
  return combined;
}

function getChatDateLabel(timestamp: string) {
  const messageDate = new Date(Number(timestamp));
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (messageDate.toDateString() === today.toDateString()) return "Today";
  if (messageDate.toDateString() === yesterday.toDateString())
    return "Yesterday";

  return messageDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year:
      messageDate.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  });
}

/** Mobile: open message actions menu after holding this long (ms); cancelled if finger moves (scroll). */
const MESSAGE_BUBBLE_LONG_PRESS_MS = 520;

function extractFirstUrl(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.match(URL_REGEX);
  if (!m || m.length === 0) return null;
  return m[0] || null;
}

function stripFirstUrl(text: string): string {
  const m = text.match(URL_REGEX);
  if (!m || m.length === 0) return text;
  const first = m[0];
  const idx = text.indexOf(first);
  if (idx < 0) return text;
  const before = text.slice(0, idx);
  const after = text.slice(idx + first.length);
  return `${before} ${after}`.replace(/\s+/g, " ").trim();
}

function normalizeUrlCandidate(raw: string): string {
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (raw.startsWith("www.")) return `https://${raw}`;
  return raw;
}

function isInternalAnzaUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    return host === "myanza.com";
  } catch {
    return false;
  }
}

function getInternalPathIfAny(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host !== "myanza.com") return null;
    return `${u.pathname}${u.search}`;
  } catch {
    return null;
  }
}

/** True when the message is a shared post link (same card treatment as outgoing). */
function isMyAnzaStatusPostMessage(content: string | null | undefined): boolean {
  const first = extractFirstUrl(content);
  if (!first) return false;
  const normalized = normalizeUrlCandidate(first);
  if (!isInternalAnzaUrl(normalized)) return false;
  const internalPath = getInternalPathIfAny(normalized);
  return Boolean(internalPath?.startsWith("/status/"));
}

interface ChatSectionProps {
  data?: GetMessagesResponse;
  chatId: string;
  initialIsBlockedByMe?: boolean;
}

export default function ChatSection({ data, chatId, initialIsBlockedByMe = false }: ChatSectionProps) {
  const { socket } = useSocket();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<DisplayMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [singleChatId, setSingleChatId] = useState("");
  const [activeImagePreview, setActiveImagePreview] = useState<string | null>(
    null,
  );
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  const typingIndicatorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const typingStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingSentRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const newUser = useSelector(
    (state: RootState) => state.auth.messageRequestUser,
  );
  const chatMeta = useSelector((state: RootState) => state.chatMeta);

  const [messages, setMessages] = useState<DisplayMessage[]>(() => {
    const server = data?.getMessages?.data ?? [];
    const sender = user?.profile
      ? {
        id: user.profile.id,
        name: user.profile.name ?? "",
        profileImage: user.profile.profileImage ?? null,
        username: user.profile.username ?? "",
      }
      : null;
    return mergeServerWithPending(
      server,
      typeof window !== "undefined" ? getPendingFromStorage(chatId) : [],
      sender,
    );
  });
  const [retryingTempId, setRetryingTempId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  /** Updated on scroll: whether the user is viewing the latest (bottom) of the thread. */
  const userNearBottomRef = useRef(true);

  const renderMessageWithLinks = useCallback(
    (text: string) => {
      const parts = text.split(URL_REGEX);
      const matches = text.match(URL_REGEX) || [];
      const out: React.ReactNode[] = [];
      for (let i = 0; i < parts.length; i++) {
        const plain = parts[i];
        if (plain) out.push(<span key={`t-${i}`}>{plain}</span>);
        const urlRaw = matches[i];
        if (urlRaw) {
          const url = normalizeUrlCandidate(urlRaw);
          const internalPath = getInternalPathIfAny(url);
          out.push(
            <a
              key={`u-${i}`}
              href={internalPath ?? url}
              target={internalPath ? undefined : "_blank"}
              rel={internalPath ? undefined : "noreferrer"}
              onClick={(e) => {
                e.stopPropagation();
                if (internalPath) {
                  e.preventDefault();
                  router.push(internalPath);
                }
              }}
              className="text-[#3F51B5] underline break-all"
            >
              {urlRaw}
            </a>,
          );
        }
      }
      return out;
    },
    [router],
  );
  const prevMessagesLengthRef = useRef(0);
  const isLayoutReadyRef = useRef<boolean>(false);
  const suppressNextScrollClearRef = useRef(false);
  const messageLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const messageBubbleTouchRef = useRef<{
    key: string;
    startTime: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const clearMessageLongPressTimer = () => {
    if (messageLongPressTimerRef.current != null) {
      clearTimeout(messageLongPressTimerRef.current);
      messageLongPressTimerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      if (messageLongPressTimerRef.current != null) {
        clearTimeout(messageLongPressTimerRef.current);
        messageLongPressTimerRef.current = null;
      }
    },
    [],
  );

  const memberUser = data?.getMessages?.member?.user;
  const isDeletedUser =
    memberUser?.accountStatus?.toUpperCase() === AccountStatus.DELETED;
  const isDeactivatedUser =
    memberUser?.accountStatus?.toUpperCase() === AccountStatus.DEACTIVATED;

  // isBlockedByMe: start from server-fetched value, updated locally when user unblocks
  const [isBlockedByMe, setIsBlockedByMeLocal] = useState(initialIsBlockedByMe);

  // ✅ Sync local blocked state with Redux whenever sidebar block/unblock dispatches
  useEffect(() => {
    setIsBlockedByMeLocal(chatMeta.isBlockedByMe);
  }, [chatMeta.isBlockedByMe]);

  // Only trust chatMeta pending/request state when it belongs to THIS chat
  const isChatMetaForThisChat = chatMeta?.chatId === chatId;
  const isPendingForMe = isChatMetaForThisChat && chatMeta?.pendingFor === user?.profile?.id;
  const isRequestedByMe = isChatMetaForThisChat && chatMeta?.requestedBy === user?.profile?.id;

  // NOTE: By backend design, PENDING chat is ONLY created when:
  // Unverified sender → Verified receiver
  // So if isPendingForMe is true, the requester IS unverified - no need for extra checks

  const emitTyping = (typing: boolean) => {
    if (!socket || !chatId) return;
    socket.emit("chat_typing", { chatId, typing });
  };

  const stopTyping = () => {
    if (typingStartTimeoutRef.current) {
      clearTimeout(typingStartTimeoutRef.current);
      typingStartTimeoutRef.current = null;
    }
    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    if (typingSentRef.current) {
      emitTyping(false);
      typingSentRef.current = false;
    }
  };

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  useEffect(() => {
    if (!activeImagePreview) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveImagePreview(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [activeImagePreview]);

  useEffect(() => {
    return () => {
      stopTyping();
    };
  }, []);

  // ✅ Sync messages when data prop changes; merge with pending/failed from localStorage.
  // Preserve local delivered/read from subscriptions so we don't overwrite with stale server data.
  useEffect(() => {
    if (!data?.getMessages?.data) return;
    const sender = user?.profile
      ? {
        id: user.profile.id,
        name: user.profile.name ?? "",
        profileImage: user.profile.profileImage ?? null,
        username: user.profile.username ?? "",
      }
      : null;
    const merged = mergeServerWithPending(
      data.getMessages.data,
      getPendingFromStorage(chatId),
      sender,
    );
    setMessages((prev) =>
      merged.map((m) => {
        if (!("id" in m)) return m;
        const existing = prev.find(
          (p) => "id" in p && !isOptimistic(p) && p.id === m.id,
        );
        if (!existing || isOptimistic(existing)) return m;
        const curr = m as ChatMessage;
        const prevMsg = existing as ChatMessage;
        return {
          ...m,
          delivered: curr.delivered || prevMsg.delivered,
          read: curr.read || prevMsg.read,
        };
      }),
    );
  }, [
    data,
    chatId,
    user?.profile?.id,
    user?.profile?.name,
    user?.profile?.profileImage,
    user?.profile?.username,
  ]);

  const [sendMessage] = useMutation<SendMessageResponse>(SEND_MESSAGE);
  const [deleteMessage] = useMutation(MESSAGE_DELETE_MUTATION);

  // ✅ Subscription for real-time messages
  const { data: subData } = useSubscription<MessageReceivedResponse>(
    MESSAGE_SUBSCRIPTION,
    {
      variables: { chatId },
    },
  );

  // ✅ Subscription for message delivered (mark messages as delivered when other user receives)
  const { data: deliveredData } = useSubscription<
    MessageDeliveredResponse,
    MessageDeliveredVars
  >(MESSAGE_DELIVERED_SUBSCRIPTION, {
    variables: { chatId, userId: user?.profile?.id ?? "" },
    skip: !user?.profile?.id,
  });

  // ✅ Subscription for message read (mark messages as read when other user reads)
  const { data: readData } = useSubscription<
    MessageReadResponse,
    MessageReadVars
  >(MESSAGE_READ_SUBSCRIPTION, {
    variables: { chatId, userId: user?.profile?.id ?? "" },
    skip: !user?.profile?.id,
  });

  // ✅ Subscription for typing indicator
  const { data: typingData } = useSubscription<ChatTypingResponse, ChatTypingVars>(
    CHAT_TYPING_SUBSCRIPTION,
    {
      variables: { chatId, userId: user?.profile?.id ?? "" },
      skip: !chatId || !user?.profile?.id,
      shouldResubscribe: true,
    },
  );

  // ✅ Mutation to mark chat as read
  const [markChatAsRead] = useMutation<MarkAsReadChatData, MarkAsReadChatVars>(
    MARK_AS_READ_CHAT,
    {
      onError: (err) => console.error("Mark as read error:", err.message),
    },
  );

  // ✅ Unblock Chat Mutation
  const [unblockChat, { loading: unblockingChat }] = useMutation<
    UnBlockChatData,
    UnBlockChatVars
  >(UN_BLOCKED_CHAT, {
    onCompleted: (res) => {
      if (res?.unblockChat?.success) {
        setIsBlockedByMeLocal(false);
        dispatch(setIsBlockedByMe(false));
        dispatch(setBlockedCount(1));
      }
    },
    onError: (err: any) => {
      setErrorMessage(err.message);
      console.error("❌ Block Chat Error:", err.message);
    },
  });

  // Accept and Reject Mutation
  const [acceptOrRejectChat, { loading: acceptLoading }] = useMutation<
    AcceptChatRequestData,
    AcceptChatRequestVars
  >(ACCEPTED_OR_REJECTED_REQUEST, {
    onError: (err) => console.error("Accept/Reject error:", err.message),
  });

  const NEAR_BOTTOM_THRESHOLD_PX = 100;

  function isScrollNearBottom(
    el: HTMLElement,
    thresholdPx = NEAR_BOTTOM_THRESHOLD_PX,
  ) {
    return el.scrollHeight - el.scrollTop - el.clientHeight <= thresholdPx;
  }

  const syncUserNearBottomFromScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    userNearBottomRef.current = isScrollNearBottom(el);
  }, []);

  // ⬇️ Scroll to bottom helper
  function scrollToBottom() {
    const chatContainer = scrollAreaRef.current;
    if (!chatContainer) return;
    chatContainer.scrollTop = chatContainer.scrollHeight;
    userNearBottomRef.current = true;
  }

  useEffect(() => {
    userNearBottomRef.current = true;
    prevMessagesLengthRef.current = 0;
  }, [chatId]);

  // ✅ Handle message delivered: set delivered = true for messageIds
  useEffect(() => {
    const payload = deliveredData?.messageDelivered;
    if (!payload?.messageIds?.length) return;

    const ids = new Set(payload.messageIds);
    setMessages((prev) =>
      prev.map((m) => {
        if (!("id" in m) || !ids.has(m.id)) return m;
        if (isOptimistic(m)) return m;
        return { ...m, delivered: true };
      }),
    );
  }, [deliveredData]);

  // ✅ Handle message read: set read = true and delivered = true for messageIds
  useEffect(() => {
    const payload = readData?.messageRead;
    if (!payload?.messageIds?.length) return;

    const ids = new Set(payload.messageIds);
    setMessages((prev) =>
      prev.map((m) => {
        if (!("id" in m) || !ids.has(m.id)) return m;
        if (isOptimistic(m)) return m;
        return { ...m, delivered: true, read: true };
      }),
    );
  }, [readData]);

  // ✅ Handle subscription messages (avoid duplicate when backend echoes our own message)
  useEffect(() => {
    if (!subData?.messageReceived) return;

    const raw = subData.messageReceived;
    const newMsg: ChatMessage = {
      ...raw,
      delivered: raw.delivered ?? false,
      read: raw.read ?? false,
      deleted: raw.deleted ?? false,
    };
    const isFromMe = user?.profile?.id && newMsg.sender?.id === user.profile.id;

    setMessages((prev) => {
      if (prev.some((m) => "id" in m && m.id === newMsg.id)) return prev;

      if (isFromMe) {
        let lastSendingIndex = -1;
        for (let i = prev.length - 1; i >= 0; i--) {
          const m = prev[i];
          if (isOptimistic(m) && m.status === "SENDING") {
            lastSendingIndex = i;
            break;
          }
        }
        if (lastSendingIndex !== -1) {
          const toReplace = prev[lastSendingIndex];
          const tempId = isOptimistic(toReplace) ? toReplace.tempId : null;
          const next = [...prev];
          next[lastSendingIndex] = newMsg;
          if (tempId) removePendingFromStorage(chatId, tempId);
          return next;
        }
      }

      return [...prev, newMsg];
    });
  }, [subData, user?.profile?.id]);

  // ✅ New messages: auto-scroll only if the user was already near the bottom.
  useEffect(() => {
    if (!messages.length) {
      prevMessagesLengthRef.current = 0;
      return;
    }
    const increased = messages.length > prevMessagesLengthRef.current;
    prevMessagesLengthRef.current = messages.length;
    if (!increased) return;
    if (!userNearBottomRef.current) return;
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      userNearBottomRef.current = true;
    });
  }, [messages.length]);

  // ✅ When pinned to bottom, typing row adds height — scroll so full dots stay visible. If reading history, do not scroll.
  useLayoutEffect(() => {
    if (!isOtherUserTyping) return;
    if (!userNearBottomRef.current) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    userNearBottomRef.current = true;
  }, [isOtherUserTyping]);

  // ✅ Handle typing events (show three-dot indicator for the other user)
  useEffect(() => {
    const payload = typingData?.chatTyping;
    if (!payload || payload.chatId !== chatId) return;
    if (payload.userId === user?.profile?.id) return;

    const isTyping =
      payload.typing === true ||
      (typeof payload.typing === "string" && payload.typing === "true");

    if (typingIndicatorTimeoutRef.current) {
      clearTimeout(typingIndicatorTimeoutRef.current);
      typingIndicatorTimeoutRef.current = null;
    }

    if (isTyping) {
      setIsOtherUserTyping(true);
      // Fallback auto-hide in case "typing:false" event is missed.
      typingIndicatorTimeoutRef.current = setTimeout(() => {
        setIsOtherUserTyping(false);
      }, 2500);
      return;
    }

    setIsOtherUserTyping(false);
  }, [typingData, chatId, user?.profile?.id]);

  useEffect(() => {
    return () => {
      if (typingIndicatorTimeoutRef.current) {
        clearTimeout(typingIndicatorTimeoutRef.current);
      }
    };
  }, []);

  // ✅ Initial scroll to bottom when messages first load
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el || messages.length === 0) return;
    if (isLayoutReadyRef.current) return;

    let rafId: number;

    const waitForLayout = () => {
      const images = el.querySelectorAll("img");
      const allLoaded = Array.from(images).every((img) => img.complete);

      if (allLoaded) {
        el.scrollTop = el.scrollHeight;
        userNearBottomRef.current = true;
        isLayoutReadyRef.current = true;
        return;
      }

      rafId = requestAnimationFrame(waitForLayout);
    };

    rafId = requestAnimationFrame(waitForLayout);

    return () => cancelAnimationFrame(rafId);
  }, [messages.length]);

  // ✅ Scroll after images load (images can change scrollHeight)
  useLayoutEffect(() => {
    const container = scrollAreaRef.current;
    const bottom = bottomRef.current;

    if (!container || !bottom) return;
    if (messages.length === 0) return;
    if (isLayoutReadyRef.current) return;

    const observer = new ResizeObserver(() => {
      bottom.scrollIntoView({ block: "end" });
      userNearBottomRef.current = true;
      isLayoutReadyRef.current = true;
      observer.disconnect();
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, [messages.length]);

  // ✅ Handle image selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    setImages((prev) => [...prev, ...files]);

    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls((prev) => [...prev, ...urls]);
  };

  // ✅ Remove image before sending
  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const currentSender: MessageSender | null = user?.profile
    ? {
      id: user.profile.id,
      name: user.profile.name ?? "",
      profileImage: user.profile.profileImage ?? null,
      username: user.profile.username ?? "",
    }
    : null;

  // ✅ Send message (with optional images) — optimistic update + local storage
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!message.trim() && images?.length === 0) return;
    if (!currentSender) return;

    const content = message.trim() || "";
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const createdAt = Date.now().toString();

    const optimisticReplyTo = replyTo && "id" in (replyTo as any) ? {
      id: (replyTo as any).id,
      content: (replyTo as any).content || "",
      sender: {
        id: (replyTo as any).sender?.id || "",
        name: (replyTo as any).sender?.name || "",
      }
    } : undefined;

    const optimistic: OptimisticChatMessage = {
      tempId,
      content: content || "(sending media)",
      createdAt,
      sender: currentSender,
      type: images?.length ? "IMAGE" : "TEXT",
      status: "SENDING",
      replyToMessage: optimisticReplyTo,
    };

    const filesToSend = images.length ? [...images] : undefined;
    setMessages((prev) => [...prev, optimistic]);
    const pendingItem: PendingStored = {
      tempId,
      content: content || "(sending media)",
      status: "SENDING",
      createdAt,
      replyToMessage: optimisticReplyTo,
    };
    setPendingInStorage(chatId, [
      ...getPendingFromStorage(chatId),
      pendingItem,
    ]);

    setMessage("");
    stopTyping();
    setImages([]);
    setPreviewUrls([]);
    setReplyTo(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "40px";
      textareaRef.current.style.overflowY = "hidden";
    }
    requestAnimationFrame(() => {
      setTimeout(() => scrollToBottom(), 100);
    });

    try {
      const { data: response } = await sendMessage({
        variables: {
          recieverId: data?.getMessages?.member?.user?.id
            ? data?.getMessages?.member?.user?.id
            : chatId,
          content: content || "",
          type: images?.length ? "IMAGE" : ("TEXT" as MessageType),
          files: filesToSend,
          replyToMessageId: replyTo && "id" in (replyTo as any) ? (replyTo as any).id : null,
        },
      });

      const newMsg = response?.sendMessage;
      if (newMsg) {
        const asChatMessage: ChatMessage = {
          ...newMsg,
          deleted: false,
          delivered: false,
          read: false,
        };
        setMessages((prev) =>
          prev.map((m) =>
            isOptimistic(m) && m.tempId === tempId ? asChatMessage : m,
          ),
        );
        removePendingFromStorage(chatId, tempId);
      }
    } catch (err: unknown) {
      console.error("Error sending message:", err);
      setMessages((prev) =>
        prev.map((m) =>
          isOptimistic(m) && m.tempId === tempId
            ? { ...m, status: "FAILED" as const }
            : m,
        ),
      );
      const pending = getPendingFromStorage(chatId).map((p) =>
        p.tempId === tempId ? { ...p, status: "FAILED" as const } : p,
      );
      setPendingInStorage(chatId, pending);
    }
  };

  // ✅ Retry sending a failed message (optimistic)
  const handleRetryFailed = async (tempId: string) => {
    const failed = messages.find(
      (m): m is OptimisticChatMessage =>
        isOptimistic(m) && m.tempId === tempId && m.status === "FAILED",
    );
    if (!failed || !currentSender) return;

    setRetryingTempId(tempId);
    setMessages((prev) =>
      prev.map((m) =>
        isOptimistic(m) && m.tempId === tempId
          ? { ...m, status: "SENDING" as const }
          : m,
      ),
    );
    const pending = getPendingFromStorage(chatId).map((p) =>
      p.tempId === tempId ? { ...p, status: "SENDING" as const } : p,
    );
    setPendingInStorage(chatId, pending);

    try {
      const { data: response } = await sendMessage({
        variables: {
          recieverId: data?.getMessages?.member?.user?.id
            ? data?.getMessages?.member?.user?.id
            : chatId,
          content: failed.content === "(sending media)" ? "" : failed.content,
          type: "TEXT" as MessageType,
        },
      });
      const newMsg = response?.sendMessage;
      if (newMsg) {
        const asChatMessage: ChatMessage = {
          ...newMsg,
          deleted: false,
          delivered: false,
          read: false,
        };
        setMessages((prev) =>
          prev.map((m) =>
            isOptimistic(m) && m.tempId === tempId ? asChatMessage : m,
          ),
        );
        removePendingFromStorage(chatId, tempId);
      }
    } catch (err: unknown) {
      setMessages((prev) =>
        prev.map((m) =>
          isOptimistic(m) && m.tempId === tempId
            ? { ...m, status: "FAILED" as const }
            : m,
        ),
      );
      const updated = getPendingFromStorage(chatId).map((p) =>
        p.tempId === tempId ? { ...p, status: "FAILED" as const } : p,
      );
      setPendingInStorage(chatId, updated);
    } finally {
      setRetryingTempId(null);
    }
  };

  // ✅ Delete message (server message) or remove optimistic from list + storage
  const handleDeleteMessage = async (id: string, forEveryone: boolean) => {
    const optimistic = messages.find(
      (m): m is OptimisticChatMessage => isOptimistic(m) && m.tempId === id,
    );
    if (optimistic) {
      setMessages((prev) => prev.filter((m) => getMessageKey(m) !== id));
      removePendingFromStorage(chatId, id);
      setShowDeleteModal(false);
      setSingleChatId("");
      return;
    }
    try {
      await deleteMessage({ variables: { messageId: id, forEveryone } });
      setMessages((prev) => prev.filter((m) => getMessageKey(m) !== id));
      setShowDeleteModal(false);
      setSingleChatId("");
    } catch (err) {
      console.error("Error deleting message:", err);
    }
  };

  // Handle accept or reject function
  const handleAcceptOrReject = async (action: "ACCEPTED" | "REJECTED") => {
    if (!chatMeta?.chatId) return;

    try {
      const { data } = await acceptOrRejectChat({
        variables: { chatId: chatMeta.chatId, action },
      });

      if (action === "REJECTED") {
        router.push("/messages");
      }

      if (action === "ACCEPTED") {
        // ✅ Clear chatMeta from Redux on successful accept
        dispatch(clearChatMeta());
      }

      console.log(`Chat request ${action.toLowerCase()} successfully`, data);
    } catch (err) {
      console.error(`Error performing ${action} action:`, err);
    }
  };

  const onMessageBubbleTouchStart = (
    messageKey: string,
    e: React.TouchEvent,
    canOpenMenu: boolean,
  ) => {
    clearMessageLongPressTimer();
    if (!canOpenMenu) return;
    if (typeof window !== "undefined" && window.innerWidth >= 768) return;
    messageBubbleTouchRef.current = {
      key: messageKey,
      startTime: Date.now(),
      startY: e.touches[0]?.clientY ?? 0,
      moved: false,
    };
    messageLongPressTimerRef.current = setTimeout(() => {
      messageLongPressTimerRef.current = null;
      const t = messageBubbleTouchRef.current;
      if (
        !t ||
        t.key !== messageKey ||
        t.moved ||
        (typeof window !== "undefined" && window.innerWidth >= 768)
      ) {
        return;
      }
      suppressNextScrollClearRef.current = true;
      window.setTimeout(() => {
        suppressNextScrollClearRef.current = false;
      }, 450);
      setSingleChatId(messageKey);
      setShowDropdownMenu(true);
    }, MESSAGE_BUBBLE_LONG_PRESS_MS);
  };

  const onMessageBubbleTouchMove = (messageKey: string, e: React.TouchEvent) => {
    const t = messageBubbleTouchRef.current;
    if (!t || t.key !== messageKey) return;
    const y = e.touches[0]?.clientY;
    if (y != null && Math.abs(y - t.startY) > 12) {
      if (!t.moved) {
        t.moved = true;
        clearMessageLongPressTimer();
      }
    }
  };

  const onMessageBubbleTouchEnd = (messageKey: string) => {
    clearMessageLongPressTimer();
    const t = messageBubbleTouchRef.current;
    if (t?.key === messageKey) messageBubbleTouchRef.current = null;
  };

  const onMessageBubbleTouchCancel = () => {
    clearMessageLongPressTimer();
    messageBubbleTouchRef.current = null;
  };

  // ✅ Group messages by date
  const groupedMessages = messages
    .slice()
    .sort((a, b) => Number(a.createdAt) - Number(b.createdAt))
    .reduce((groups: Record<string, typeof messages>, msg) => {
      const dateLabel = getChatDateLabel(msg.createdAt);
      if (!groups[dateLabel]) groups[dateLabel] = [];
      groups[dateLabel].push(msg);
      return groups;
    }, {});

  /** Inline icons when idle; first keystroke or attachments → toolbar below + full-width field. */
  const composerExpanded =
    message.length > 0 ||
    images.length > 0 ||
    previewUrls.length > 0;

  const composerToolbar = (
    <div
      className={
        composerExpanded
          ? "flex items-center justify-end gap-2 text-[#3F51B5] md:gap-3"
          : "flex shrink-0 items-center gap-1 text-[#3F51B5] md:gap-2"
      }
    >
      <button
        type="button"
        className="flex items-center justify-center p-1 transition-opacity hover:opacity-80"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 16.25C9.38 16.25 7.25 14.12 7.25 11.5V6C7.25 3.38 9.38 1.25 12 1.25C14.62 1.25 16.75 3.38 16.75 6V11.5C16.75 14.12 14.62 16.25 12 16.25ZM12 2.75C10.21 2.75 8.75 4.21 8.75 6V11.5C8.75 13.29 10.21 14.75 12 14.75C13.79 14.75 15.25 13.29 15.25 11.5V6C15.25 4.21 13.79 2.75 12 2.75Z"
            fill="#3F51B5"
          />
          <path
            d="M12 19.7504C7.36998 19.7504 3.59998 15.9804 3.59998 11.3504V9.65039C3.59998 9.24039 3.93998 8.90039 4.34998 8.90039C4.75998 8.90039 5.09998 9.24039 5.09998 9.65039V11.3504C5.09998 15.1504 8.19998 18.2504 12 18.2504C15.8 18.2504 18.9 15.1504 18.9 11.3504V9.65039C18.9 9.24039 19.24 8.90039 19.65 8.90039C20.06 8.90039 20.4 9.24039 20.4 9.65039V11.3504C20.4 15.9804 16.63 19.7504 12 19.7504Z"
            fill="#3F51B5"
          />
          <path
            d="M13.39 7.18031C13.31 7.18031 13.22 7.17031 13.13 7.14031C12.4 6.87031 11.6 6.87031 10.87 7.14031C10.48 7.28031 10.05 7.08031 9.91 6.69031C9.77 6.30031 9.97 5.87031 10.36 5.73031C11.42 5.35031 12.59 5.35031 13.65 5.73031C14.04 5.87031 14.24 6.30031 14.1 6.69031C13.98 6.99031 13.69 7.18031 13.39 7.18031Z"
            fill="#3F51B5"
          />
          <path
            d="M12.8 9.30031C12.73 9.30031 12.67 9.29031 12.6 9.27031C12.2 9.16031 11.79 9.16031 11.39 9.27031C10.99 9.38031 10.58 9.14031 10.47 8.74031C10.36 8.35031 10.6 7.94031 11 7.83031C11.65 7.65031 12.35 7.65031 13 7.83031C13.4 7.94031 13.64 8.35031 13.53 8.75031C13.44 9.08031 13.13 9.30031 12.8 9.30031Z"
            fill="#3F51B5"
          />
          <path
            d="M12 22.75C11.59 22.75 11.25 22.41 11.25 22V19C11.25 18.59 11.59 18.25 12 18.25C12.41 18.25 12.75 18.59 12.75 19V22C12.75 22.41 12.41 22.75 12 22.75Z"
            fill="#3F51B5"
          />
        </svg>
      </button>
      <label className="flex flex-shrink-0 cursor-pointer items-center justify-center p-1 transition-opacity hover:opacity-80">
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleImageChange}
        />
        <GalleryIcon
          width={isMobile ? 20 : 22}
          height={isMobile ? 20 : 22}
        />
      </label>
      <div className="relative flex items-center justify-center">
        <button
          type="button"
          className="flex items-center justify-center p-1 transition-opacity hover:opacity-80"
          onClick={(e) => {
            e.stopPropagation();
            setShowEmojiPicker((prev) => !prev);
          }}
        >
          <HappyEmojiIcon
            width={isMobile ? 20 : 22}
            height={isMobile ? 20 : 22}
          />
        </button>
        {showEmojiPicker && (
          <div className="absolute bottom-full right-0 z-50 mb-2">
            <EmojiPickerElement
              onEmojiClick={(emoji) => {
                if (textareaRef.current) {
                  const cursorPos = textareaRef.current.selectionStart;
                  const value = message;
                  const newValue =
                    value.slice(0, cursorPos) +
                    emoji +
                    value.slice(cursorPos);
                  setMessage(newValue);
                  setTimeout(() => {
                    textareaRef.current!.focus();
                    textareaRef.current!.selectionStart =
                      textareaRef.current!.selectionEnd =
                        cursorPos + emoji.length;
                  }, 0);
                }
              }}
            />
          </div>
        )}
      </div>
      <button
        type="submit"
        disabled={!message.trim() && images.length === 0}
        className="flex items-center justify-center p-1 transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <SendIcon width={isMobile ? 26 : 30} height={isMobile ? 26 : 30} />
      </button>
    </div>
  );

  return (
    <div className="flex min-h-0 max-h-full w-full max-w-full flex-1 flex-col bg-white rounded-t-2xl md:rounded-t-3xl">
      <InitSocket userId={user?.profile?.id} chatId={chatId} />
      {errorMessage && (
        <div className="bg-red-100 text-red-700 text-sm p-2 rounded-md mb-2 flex justify-between items-center">
          <span>{errorMessage}</span>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-red-500 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header: flex child only (no sticky — iOS Safari mis-handles sticky vs inner scroll, hides header or composer when scrolling) */}
      <div className="z-20 shrink-0 border-b border-gray-200 bg-white pt-2 pb-3 md:px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IoIosArrowBack
              onClick={() => {
                // On mobile, navigate to messages and open sidebar
                if (window.innerWidth < 1024) {
                  router.push("/messages");
                  // Dispatch custom event to open sidebar
                  window.dispatchEvent(new CustomEvent("openRightSidebar"));
                } else {
                  router.back();
                }
              }}
              className="cursor-pointer md:hidden -mr-1"
              size={18}
            />
            {!isDeletedUser ? (
              data?.getMessages?.member?.user?.profileImage ||
                newUser?.profileImage ? (
                <Image
                  src={
                    data?.getMessages?.member?.user?.profileImage
                      ? getImageUrl(
                        data?.getMessages?.member?.user?.profileImage,
                      )
                      : getImageUrl(newUser?.profileImage || "")
                  }
                  alt="Profile"
                  className="w-8 h-8 md:w-12 md:h-12 rounded-full"
                  width={30}
                  height={30}
                  unoptimized
                />
              ) : (
                <div className={isDeletedUser ? "opacity-60" : undefined}>
                  <TextShowOnProfile
                    firstLetter={
                      isDeletedUser
                        ? "?"
                        : ((
                          data?.getMessages?.member?.user?.name || newUser?.name
                        )
                          ?.charAt(0)
                          .toUpperCase() ?? "A")
                    }
                    textSize="text-sm"
                    width={isMobile ? 9 : 10}
                    height={isMobile ? 9 : 10}
                  />
                </div>
              )
            ) : (
              <UserProfileIcon
                width={isMobile ? 32 : 30}
                height={isMobile ? 32 : 30}
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm md:text-xl font-semibold flex items-center gap-1 truncate">
                <span className="truncate">
                  {isDeletedUser
                    ? "Deleted User"
                    : data?.getMessages?.member?.user?.name
                      ? data?.getMessages?.member?.user?.name
                      : newUser?.name}
                </span>
                <span className="flex-shrink-0">
                  {!isDeletedUser &&
                    (data?.getMessages?.member?.user?.verifiedBadge ||
                      newUser?.verifiedBadge) ? (
                    <VerifiedBadge />
                  ) : null}
                </span>
              </p>
              {/* Username line commented out */}
            </div>
          </div>
          <div className="flex items-center gap-5">
            <MoreThreeDotIcon />
          </div>
        </div>
      </div>

      {/* Deleted account notice */}
      {isDeletedUser && (
        <div className="flex items-center gap-2 bg-[#3F51B51A] text-btnColor px-3 py-2.5 md:px-4 md:py-3  shadow-sm rounded-md my-2">
          <svg
            className="w-5 h-5 flex-shrink-0"
            fill="currentColor"
            viewBox="0 0 20 20"
            aria-hidden
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-sm font-medium">
            {isDeactivatedUser
              ? "This account is temporarily unavailable"
              : "This account is no longer available"}
          </span>
        </div>
      )}

      {/* Scrollable Messages */}
      <div
        ref={scrollAreaRef}
        id="chat-scroll-area"
        data-messages-scroll
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain pt-1 scrollbar-hidden md:pt-2 lg:min-h-full"
        onScroll={syncUserNearBottomFromScroll}
        onClick={(e) => {
          e.stopPropagation();
          if (suppressNextScrollClearRef.current) return;
          setShowEmojiPicker(false);
          setSingleChatId("");
          setShowDropdownMenu(false);
          setShowDeleteModal(false);
          markChatAsRead({
            variables: { chatId: data?.getMessages?.member?.user?.id },
          });
        }}
      >
        {Object.entries(groupedMessages).map(([date, msgs]) => (
          <div key={date}>
            <div className="bg-[#F2F2F2] text-[#8E8E8E] text-[8px] md:text-xs  w-fit mx-auto rounded-[40px] px-2 md:px-4 py-0.5 mb-2">
              {date}
            </div>
            <div className="flex flex-col mt-2">
              {msgs.map((msg) => {
                const isMe = msg.sender.id === user?.profile?.id;
                const key = getMessageKey(msg);
                const messageStatus = getMessageStatus(msg);
                const optimisticMsg = isOptimistic(msg) ? msg : null;
                const status = optimisticMsg?.status;
                const isSending =
                  status === "SENDING" ||
                  (status === "FAILED" &&
                    retryingTempId === optimisticMsg?.tempId);
                const isFailed =
                  status === "FAILED" &&
                  retryingTempId !== optimisticMsg?.tempId;
                const canDeleteForEveryone =
                  isMe &&
                  !optimisticMsg &&
                  (!("deleted" in msg) || !msg.deleted);
                const canOpenMessageMenu =
                  !(optimisticMsg && isSending) &&
                  !("deleted" in msg && msg.deleted);
                const messageDeleted = "deleted" in msg && msg.deleted;
                return (
                  <div
                    key={key}
                    className={`flex flex-col mb-2 ${isMe ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`flex items-center gap-2 w-full max-w-[85%] ${isMe ? "flex-row-reverse" : "flex-row"}`}
                    >
                      <div
                        onTouchStart={(e) =>
                          onMessageBubbleTouchStart(key, e, canOpenMessageMenu)
                        }
                        onTouchMove={(e) => onMessageBubbleTouchMove(key, e)}
                        onTouchEnd={() => onMessageBubbleTouchEnd(key)}
                        onTouchCancel={onMessageBubbleTouchCancel}
                        className={`relative max-w-[85%] select-none touch-manipulation px-3 py-2.5 [touch-callout:none] rounded-2xl group flex flex-col ${messageDeleted
                            ? isMe ? "bg-[#EEF2FF] text-[#3F51B5] rounded-br-none" : "bg-[#F2F2F2] text-gray-500 rounded-bl-none"
                            : isMe
                              ? "bg-btnColor text-white rounded-br-none"
                              : "bg-[#F2F2F2] text-black rounded-bl-none"
                          }`}
                      >
                        {isSending && (
                          <div className="absolute -left-6 top-1/2 -translate-y-1/2" aria-hidden>
                            <span
                              className="inline-block w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"
                              style={{ minWidth: 16, minHeight: 16 }}
                            />
                          </div>
                        )}

                        <div
                          className={`absolute top-1 ${isMe ? "right-1.5" : "left-1.5"} z-20`}
                        >
                          {canOpenMessageMenu && (
                            <button
                              type="button"
                              aria-label="Message actions"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowDropdownMenu((prev) => {
                                  const sameMessage = singleChatId === key;
                                  const nextOpen = sameMessage ? !prev : true;
                                  setSingleChatId(nextOpen ? key : "");
                                  return nextOpen;
                                });
                              }}
                              onDoubleClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              className={`hidden md:flex shrink-0 items-center justify-center rounded-md p-1 transition-all opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto ${
                                isMe
                                  ? "text-white hover:bg-white/15 active:bg-white/20"
                                  : "text-[#1C1C1C] hover:bg-black/10 active:bg-black/15"
                              }`}
                            >
                              <BsThreeDots size={17} className="opacity-95" />
                            </button>
                          )}

                          {/* Dropdown Menu */}
                          {showDropdownMenu && key === singleChatId && (
                            <div
                              className={`absolute top-9 ${isMe ? "right-0" : "left-0"
                                } z-[60] inline-flex max-w-[min(100vw-1.5rem,18rem)] flex-col gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-xl md:top-4`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="text-left text-xs md:text-sm cursor-pointer rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-[#1C1C1C] hover:bg-gray-50 transition-colors whitespace-nowrap border-0 outline-none focus:outline-none appearance-none bg-transparent"
                                onClick={() => { setReplyTo(msg); setShowDropdownMenu(false); setSingleChatId(""); }}
                              >
                                <FiCornerUpLeft className="text-gray-500" size={16} />
                                Reply
                              </button>
                              <button
                                type="button"
                                className="text-left text-xs md:text-sm cursor-pointer rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-[#1C1C1C] hover:bg-gray-50 transition-colors whitespace-nowrap border-0 outline-none focus:outline-none appearance-none bg-transparent"
                                onClick={() => { if (msg.content) navigator.clipboard.writeText(msg.content); setShowDropdownMenu(false); setSingleChatId(""); }}
                              >
                                <FiCopy className="text-gray-500" size={16} />
                                Copy
                              </button>
                              <button
                                type="button"
                                className="text-left text-xs md:text-sm cursor-pointer rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-[#E33535] hover:bg-red-50 transition-colors whitespace-nowrap border-0 outline-none focus:outline-none appearance-none bg-transparent"
                                onClick={() => { setShowDropdownMenu(false); setShowDeleteModal(true); }}
                              >
                                <FiTrash2 className="text-[#E33535]" size={16} />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>

                        {msg.replyToMessage && !messageDeleted && (
                          <div className={`mb-2 py-2.5 rounded-lg flex flex-col ${isMe ? "bg-black/20 pl-3 pr-3 md:pr-8" : "bg-black/5 pl-3 pr-3 md:pl-8"} overflow-hidden max-w-full min-w-[150px]`}>
                            <span className={`text-[12px] md:text-sm font-bold leading-tight truncate ${isMe ? "text-white" : "text-[#3F51B5]"}`}>
                              {msg.replyToMessage.sender?.name || "User"}
                            </span>
                            <span className={`text-[11px] md:text-[13px] truncate opacity-80 leading-snug mt-1 ${isMe ? "text-white" : "text-[#1C1C1C]"}`}>
                              {msg.replyToMessage.content || "Media"}
                            </span>
                          </div>
                        )}

                        {(() => {
                          const first = extractFirstUrl(msg.content);
                          if (!first) return null;
                          const normalized = normalizeUrlCandidate(first);
                          if (!isInternalAnzaUrl(normalized)) return null;
                          const internalPath = getInternalPathIfAny(normalized);
                          if (!internalPath) return null;
                          if (!internalPath.startsWith("/status/")) return null;
                          const previewText = stripFirstUrl(msg.content);
                          const caption = previewText.trim();
                          if (isMe) {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(internalPath);
                                }}
                                className="mb-2 w-full max-w-[400px] text-left rounded-xl border border-white/15 bg-[#303F9F] hover:bg-[#283593] active:bg-[#1E2A6E] transition-colors overflow-hidden flex flex-col"
                              >
                                <div className="flex items-center gap-2 px-3 py-2 border-b border-white/15 shrink-0">
                                  <Image
                                    src="/icons/sideBarlogo.svg"
                                    alt="My Anza"
                                    width={18}
                                    height={18}
                                    className="shrink-0 brightness-0 invert opacity-95"
                                  />
                                  <span className="text-xs font-semibold text-white">
                                    My Anza
                                  </span>
                                </div>
                                {caption ? (
                                  <div className="px-3 py-2 text-xs text-white/95 whitespace-pre-wrap break-words border-b border-white/15 [&_a]:!text-white [&_a]:underline">
                                    {renderMessageWithLinks(caption)}
                                  </div>
                                ) : null}
                                <div className="px-3 py-2">
                                  <div className="text-[11px] text-white/80 break-words leading-snug">
                                    {normalized}
                                  </div>
                                </div>
                              </button>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(internalPath);
                              }}
                              className="mb-2 w-full max-w-[400px] text-left rounded-xl border border-gray-200 bg-white/90 hover:bg-white transition-colors overflow-hidden flex flex-col"
                            >
                              <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 shrink-0">
                                <Image
                                  src="/icons/sideBarlogo.svg"
                                  alt="My Anza"
                                  width={18}
                                  height={18}
                                  className="shrink-0"
                                />
                                <span className="text-xs font-semibold text-[#1C1C1C]">
                                  My Anza
                                </span>
                              </div>
                              {caption ? (
                                <div className="px-3 py-2 text-xs text-gray-800 whitespace-pre-wrap break-words border-b border-gray-100">
                                  {renderMessageWithLinks(caption)}
                                </div>
                              ) : null}
                              <div className="px-3 py-2">
                                <div className="text-[11px] text-gray-500 break-words leading-snug">
                                  {normalized}
                                </div>
                              </div>
                            </button>
                          );
                        })()}

                        {/* Message Text */}
                        {"deleted" in msg && msg.deleted ? (
                          <div className="flex items-center gap-1.5 my-0.5 mx-1">
                            <MdBlock size={16} className={isMe ? "text-[#3F51B5]" : "text-gray-500"} />
                            <p className={`text-[12px] md:text-sm italic ${isMe ? "text-[#3F51B5]" : "text-gray-500"}`}>
                              {isMe ? "You Deleted the message" : "This Message Was Deleted"}
                            </p>
                          </div>
                        ) : msg.content ? (
                          <p
                            className={`text-[12px] md:text-sm whitespace-pre-wrap word-break break-words ${
                              isMe
                                ? "pr-1 md:pr-9"
                                : !msg.replyToMessage
                                  ? "max-md:indent-0 md:indent-7"
                                  : ""
                            }`}
                          >
                            {(() => {
                              const first = extractFirstUrl(msg.content);
                              if (!first) return renderMessageWithLinks(msg.content);
                              const normalized = normalizeUrlCandidate(first);
                              const internalPath = getInternalPathIfAny(normalized);
                              const isStatusLink =
                                Boolean(internalPath) &&
                                internalPath!.startsWith("/status/");
                              // If we're showing the preview card, don't duplicate the URL again in the message body.
                              const textWithoutUrl =
                                isInternalAnzaUrl(normalized) && isStatusLink
                                  ? stripFirstUrl(msg.content)
                                  : msg.content;
                              if (!textWithoutUrl) return null;
                              // Caption for My Anza status posts is shown only under the preview header (not here).
                              if (isInternalAnzaUrl(normalized) && isStatusLink) {
                                return null;
                              }
                              return renderMessageWithLinks(textWithoutUrl);
                            })()}
                          </p>
                        ) : null}

                        {/* ✅ Show images if any */}
                        {!("deleted" in msg && msg.deleted) && msg.attachments && msg.attachments.length > 0 && (
                          <>
                            {msg.attachments.length === 1 ? (
                              <div className="mt-2 w-full flex justify-start">
                                <div className="relative rounded-xl overflow-hidden bg-gray-200 max-w-[280px]">
                                  <Image
                                    src={getImageUrl(
                                      msg.attachments[0].preview,
                                    )}
                                    alt="attachment"
                                    width={500}
                                    height={500}
                                    className="object-cover w-full h-full cursor-zoom-in"
                                    onClick={() => {
                                      const preview = msg.attachments?.[0]?.preview;
                                      if (!preview) return;
                                      setActiveImagePreview(getImageUrl(preview));
                                    }}
                                    unoptimized
                                  />
                                </div>
                              </div>
                            ) : (
                              <div
                                className={`grid gap-2 mt-2 ${msg.attachments.length === 2
                                    ? "grid-cols-2"
                                    : "grid-cols-2"
                                  }`}
                              >
                                {msg.attachments.map((file, index) => (
                                  <div
                                    key={index}
                                    className="relative w-full overflow-hidden rounded-xl bg-gray-200"
                                    style={{ aspectRatio: "1 / 1" }}
                                  >
                                    <Image
                                      src={getImageUrl(file.preview)}
                                      alt="attachment"
                                      width={200}
                                      height={200}
                                      className="object-cover hover:scale-105 transition-transform duration-300 w-full h-full cursor-zoom-in"
                                      onClick={() =>
                                        setActiveImagePreview(
                                          getImageUrl(file.preview),
                                        )
                                      }
                                      unoptimized
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div
                      className={`text-[10px] md:text-[12px] mt-1 flex flex-col ${isMe
                          ? "text-gray-400 items-end"
                          : "text-gray-500 items-start"
                        } ${isFailed && optimisticMsg ? "cursor-pointer" : ""}`}
                      onClick={
                        isFailed && optimisticMsg
                          ? () => handleRetryFailed(optimisticMsg.tempId)
                          : undefined
                      }
                    >
                      {isFailed && optimisticMsg ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-gray-500">
                            <span
                              className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-1 border-[#E38C01] text-[#E38C01] text-[10px] font-bold "
                              aria-hidden
                            >
                              !
                            </span>
                            <span>Message not sent. Tap to retry.</span>
                          </span>
                          <span
                            className={`mt-0.5 opacity-80 ${isMe ? "text-right" : "text-left"}`}
                          >
                            <ClientFormattedTime createdAt={msg.createdAt} />
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-[4px] text-[11px] md:text-[12px]">
                          <ClientFormattedTime createdAt={msg.createdAt} />
                          {isMe && (
                            <span className="inline-flex items-center ml-0.5 shrink-0" aria-label={messageStatus === "read" ? "Seen" : messageStatus === "delivered" ? "Delivered" : "Sent"}>
                              {messageStatus === "sent" && (
                                <SingleTickIcon className="text-gray-400" />
                              )}
                              {messageStatus === "delivered" && (
                                <DoubleTickIcon className="text-gray-400" />
                              )}
                              {messageStatus === "read" && (
                                <DoubleTickIcon className="text-[#3F51B5]" colored />
                              )}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {isOtherUserTyping && (
          <div className="flex items-end mb-2 pb-0.5 md:pb-1">
            <div
              className="inline-flex items-center justify-center rounded-xl rounded-bl-none bg-[#F2F2F2] px-2 py-1 gap-1 min-h-0 md:min-h-[2rem] md:rounded-2xl md:px-3 md:py-2 md:gap-1"
              aria-hidden
            >
              <span
                className="inline-block size-1 shrink-0 rounded-full bg-gray-500 animate-bounce will-change-transform md:size-1.25"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="inline-block size-1 shrink-0 rounded-full bg-gray-500 animate-bounce will-change-transform md:size-1.25"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="inline-block size-1 shrink-0 rounded-full bg-gray-500 animate-bounce will-change-transform md:size-1.25"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        )}

        {isRequestedByMe && (
          <div className="flex items-center justify-center my-3">
            <div className="bg-[#F5F6FF] text-[#3F51B5] text-sm rounded-full px-4 py-2 flex items-center gap-2 shadow-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="currentColor"
                viewBox="0 0 16 16"
                className="w-4 h-4 text-[#3F51B5]"
              >
                <path d="M8 0a8 8 0 1 0 8 8A8.009 8.009 0 0 0 8 0ZM7.002 4a1 1 0 1 1 2 0v4.268l3.146 1.853a1 1 0 0 1-1 1.732l-3.646-2.146A1 1 0 0 1 7 8V4Z" />
              </svg>
              <span>Message sent as a request — awaiting acceptance.</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ✅ Request from Unverified User - Accept/Decline Banner */}
      {isPendingForMe && (
        <div className="sticky bottom-0 z-20 bg-white px-3 md:px-4 py-4 flex-shrink-0">
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="text-center">
              <p className="font-semibold text-[#393939] text-sm">
                Request from an unverified user
              </p>
              <p className="text-[#8E8E8E] text-xs mt-1">
                This user hasn't been verified. Please review before accepting the request.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleAcceptOrReject("REJECTED")}
                disabled={acceptLoading}
                className="border cursor-pointer border-btnColor text-btnColor px-6 py-1.5 rounded-full font-semibold disabled:opacity-50 hover:bg-gray-50 transition-colors"
              >
                Decline
              </button>
              <button
                onClick={() => handleAcceptOrReject("ACCEPTED")}
                disabled={acceptLoading}
                className="bg-btnColor cursor-pointer text-white px-6 py-1.5 rounded-full font-semibold disabled:opacity-50 hover:opacity-90 transition-opacity"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Blocked Message Section - shown when user has blocked the chat */}
      {isBlockedByMe && (
        <div className="sticky bottom-0 z-20 bg-white px-3 md:px-4 py-5 flex-shrink-0 border-t border-gray-200">
          <div className="flex flex-col items-center justify-center">
            <p className="font-semibold text-[#393939] text-sm">
              {`You've blocked messages from ${data?.getMessages?.member?.user?.name}`}
            </p>
            <p className="text-center text-[#8E8E8E] text-xs w-[60%] mt-2">
              You can't message them in this chat, and you won't receive their messages.
            </p>
            <button
              onClick={() => unblockChat({ variables: { chatId: chatId } })}
              disabled={unblockingChat}
              className="px-20 py-2 mt-5 rounded-full cursor-pointer bg-[#3F51B5] text-white"
            >
              {unblockingChat ? "Unblocking..." : "Unblock"}
            </button>
          </div>
        </div>
      )}

      {/* ✅ Composer: flex footer only (no sticky — avoids iOS overlap with sticky header / wrong scrollport) */}
      {!isBlockedByMe && !isPendingForMe && (
        <div
          className={`z-20 flex shrink-0 flex-col border-t border-gray-200 bg-white pt-2 pb-1 md:pt-2 md:pb-1.5 lg:pt-3 lg:pb-1.5 ${isRequestedByMe ? "opacity-50 pointer-events-none" : ""}`}
        >
          {previewUrls.length > 0 && (
            <div className="flex gap-2 flex-wrap mb-2">
              {previewUrls.map((url, i) => (
                <div key={i} className="relative">
                  <Image
                    src={url}
                    alt={`preview-${i}`}
                    width={80}
                    height={80}
                    className="w-20 h-20 rounded-lg object-cover border"
                    unoptimized
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(i)}
                    className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full px-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Reply Indicator Box */}
          {replyTo && (
            <div className="flex items-center justify-between bg-[#F2F2F2] px-3 py-2 rounded-xl mb-2 mx-1">
              <div className="flex flex-col overflow-hidden relative pl-2 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5 before:rounded-full">
                <span className="text-[#1C1C1C] text-xs font-bold truncate">{replyTo.sender?.name || 'User'}</span>
                <span className="text-gray-500 text-xs truncate w-auto">{"deleted" in replyTo && replyTo.deleted ? "Deleted Message" : replyTo.content || 'Media'}</span>
              </div>
              <button type="button" onClick={() => setReplyTo(null)} className="text-gray-500 hover:text-gray-700">
                <IoCloseOutline size={20} />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className={
              composerExpanded
                ? "flex flex-col gap-0"
                : "flex items-center gap-2"
            }
            style={{
              opacity: isDeletedUser || isDeactivatedUser ? 0.5 : 1,
              pointerEvents: isDeletedUser || isDeactivatedUser ? "none" : "auto",
            }}
          >
            <div
              className={
                composerExpanded
                  ? "relative w-full min-w-0"
                  : "relative min-w-0 flex-1"
              }
            >
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setMessage(nextValue);

                  const hasContent = nextValue.trim().length > 0;
                  if (!hasContent) {
                    stopTyping();
                    return;
                  }

                  if (!typingSentRef.current && !typingStartTimeoutRef.current) {
                    typingStartTimeoutRef.current = setTimeout(() => {
                      emitTyping(true);
                      typingSentRef.current = true;
                      typingStartTimeoutRef.current = null;
                    }, 350);
                  }

                  if (typingStopTimeoutRef.current) {
                    clearTimeout(typingStopTimeoutRef.current);
                  }
                  typingStopTimeoutRef.current = setTimeout(() => {
                    if (typingSentRef.current) {
                      emitTyping(false);
                      typingSentRef.current = false;
                    }
                    typingStopTimeoutRef.current = null;
                  }, 2000);
                }}
                placeholder="Type your message..."
                rows={1}
                className={`w-full resize-none px-3 text-sm outline-none transition-colors focus:outline-none scrollbar-hidden md:px-4 md:text-base ${
                  composerExpanded
                    ? "min-h-[40px] pt-2 pb-0.5 md:pt-3 md:pb-1"
                    : "min-h-[36px] py-1.5 md:min-h-[40px] md:py-2"
                }`}
                style={{
                  maxHeight: "120px",
                  minHeight: composerExpanded ? 40 : 36,
                  overflow: "hidden",
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                onBlur={() => {
                  stopTyping();
                }}
                onInput={(e) => {
                  const target = e.currentTarget;
                  target.style.height = "auto";
                  target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
                  target.style.overflowY =
                    target.scrollHeight > 120 ? "auto" : "hidden";
                }}
              />
            </div>
            {composerToolbar}
          </form>
        </div>
      )}

      {/* Delete Message Modal */}
      {showDeleteModal && singleChatId && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
          onClick={() => {
            setShowDeleteModal(false);
            setSingleChatId("");
          }}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-[320px] shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                setShowDeleteModal(false);
                setSingleChatId("");
              }}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <IoCloseOutline size={20} />
            </button>

            {/* Title */}
            <div className="pt-6 pb-4 px-5 text-center">
              <h3 className="text-lg font-bold text-[#1C1C1C]">Delete message?</h3>
            </div>

            {/* Buttons */}
            <div className="px-4 pb-4 flex flex-col gap-2">
              {/* For Every One - only show if user can delete for everyone */}
              {(() => {
                const msg = messages.find(
                  (m) => getMessageKey(m) === singleChatId
                );
                const isMe = msg && msg.sender.id === user?.profile?.id;
                const isOptimisticMsg = msg && isOptimistic(msg);
                const canDeleteForEveryone = isMe && !isOptimisticMsg && !("deleted" in msg && msg.deleted);
                return canDeleteForEveryone;
              })() && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMessage(singleChatId, true)}
                    className="w-full py-3 px-4 rounded-xl bg-[#F5F6FF] text-[#3F51B5] font-normalsemibold text-sm hover:bg-[#EEF2FF] transition-colors"
                  >
                    For Every One
                  </button>
                )}
              <button
                type="button"
                onClick={() => handleDeleteMessage(singleChatId, false)}
                className="w-full py-3 px-4 rounded-xl bg-[#F5F6FF] text-[#3F51Bnormalsemibold text-sm hover:bg-[#EEF2FF] transition-colors"
              >
                For Me
              </button>
            </div>
          </div>
        </div>
      )}

      {activeImagePreview && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setActiveImagePreview(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 text-white text-2xl leading-none p-2 cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              setActiveImagePreview(null);
            }}
            aria-label="Close image preview"
          >
            ×
          </button>
          <div
            className="relative w-full h-full max-w-6xl max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={activeImagePreview}
              alt="Full preview"
              fill
              className="object-contain"
              unoptimized
            />
          </div>
        </div>
      )}
    </div>
  );
}
