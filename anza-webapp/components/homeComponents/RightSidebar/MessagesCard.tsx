"use client";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import {
  ChatBlockIcon,
  ChatDeleteIcon,
  MoreThreeDotIcon,
  UserProfileIcon,
  VerifiedBadge,
} from "@/components/icons";
import {
  NEW_CHAT_SUBSCRIPTION,
  UNREAD_CHAT_COUNT_SUBSCRIPTION,
  MARK_AS_READ_CHAT,
  REMOVE_CHAT,
  BLOCKED_CHAT,
  UN_BLOCKED_CHAT,
} from "@/lib/graphql/apis";
import { RootState } from "@/redux/store";
import { useDispatch } from "react-redux";
import {
  ChatItem,
  NewChatData,
  NewChatVars,
  UnreadChatCountData,
  UnreadChatCountVars,
  MarkAsReadChatData,
  MarkAsReadChatVars,
  SearchUserForChatResponse,
  RemoveChatData,
  RemoveChatVars,
  BlockChatData,
  BlockChatVars,
  UnBlockChatData,
  UnBlockChatVars,
} from "@/utils/chatType";
import { getImageUrl } from "@/utils/Helper";
import ClientFormattedTime from "@/components/common/ClientFormattedTime";
import { useMutation, useSubscription } from "@apollo/client/react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import {
  setChatMeta,
  setIsBlockedByMe,
} from "@/redux/store/slices/chatMetaSlice";
import EmptyMessages from "@/components/MessageComponent/EmptyMessages";
import { setMessageUser } from "@/redux/store/slices/authSlices";
import Modal from "@/components/common/Modal";
import { IoIosCloseCircleOutline } from "react-icons/io";

export default function MessagesCard({
  data,
  filter,
  suggestedUser,
  onClick,
}: {
  data: ChatItem[];
  filter: string;
  suggestedUser?: SearchUserForChatResponse;
  onClick: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useDispatch();
  const [showMoreModal, setShowMoreModal] = useState<boolean>(false);
  const [modalChatId, setModalChatId] = useState<string>("");
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [confirmModalType, setConfirmModalType] = useState<"delete" | "block">("delete");
  const [selectedChatData, setSelectedChatData] = useState<ChatItem | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const menuAnchorRef = useRef<HTMLDivElement | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ✅ Position menu when open (for portaled dropdown)
  useLayoutEffect(() => {
    if (!showMoreModal || !menuAnchorRef.current) {
      setMenuPosition(null);
      return;
    }
    const rect = menuAnchorRef.current.getBoundingClientRect();
    const menuWidth = 96;
    setMenuPosition({
      top: rect.bottom + 4,
      left: Math.max(8, rect.right - menuWidth),
    });
  }, [showMoreModal, modalChatId]);

  // ✅ Detect clicks outside modal
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node) &&
        menuAnchorRef.current &&
        !menuAnchorRef.current.contains(event.target as Node)
      ) {
        setShowMoreModal(false);
      }
    }

    if (showMoreModal) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showMoreModal]);

  // ✅ Lock body scroll when three-dots menu is open (prevents scrollbar)
  useEffect(() => {
    if (showMoreModal) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showMoreModal]);

  // ✅ Extract chatId from the URL
  const activeChatId = pathname.split("/").pop();
  const user = useSelector((state: RootState) => state.auth.user);

  // ✅ Maintain a local list of chats (start with initial `data`)
  const [chatList, setChatList] = useState<ChatItem[]>(data || []);

  // ✅ Listen for new chats in real-time
  const { data: subscriptionData } = useSubscription<NewChatData, NewChatVars>(
    NEW_CHAT_SUBSCRIPTION,
    {
      variables: { userId: user?.profile?.id || "" },
      skip: !user?.profile?.id, // avoid running before user is loaded
    },
  );

  // ✅ Subscription: unread chat count updates
  const { data: unreadCountData } = useSubscription<
    UnreadChatCountData,
    UnreadChatCountVars
  >(UNREAD_CHAT_COUNT_SUBSCRIPTION, {
    variables: { userId: user?.profile?.id || "" },
    skip: !user?.profile?.id,
  });

  // ✅ Mutation to mark chat as read
  const [markChatAsRead] = useMutation<MarkAsReadChatData, MarkAsReadChatVars>(
    MARK_AS_READ_CHAT,
    {
      onError: (err) => console.error("Mark as read error:", err.message),
    },
  );

  const [removeChat, { loading: removingChat }] = useMutation<
    RemoveChatData,
    RemoveChatVars
  >(REMOVE_CHAT, {
    onCompleted: (res) => {
      if (res?.deleteChat?.success) {
        const deletedChatId = res.deleteChat.chatId;
        
        // ✅ Close modal
        setShowMoreModal(false);
        setShowConfirmModal(false);
        setSelectedChatData(null);
        
        // ✅ Update local chat list and redirect
        setChatList((prev) => {
          const updated = prev.filter((chat) => chat.id !== deletedChatId);
          
          // ✅ Always redirect to /messages (shows StartChattingPlaceholder)
          // User can click any remaining chat from the sidebar
          router.push("/messages");
          
          return updated;
        });
      }
    },
    onError: (err) => console.error("❌ Remove Chat Error:", err.message),
  });

  // ✅ Sync with parent when `data` changes
  useEffect(() => {
    console.log("[MessagesCard] data changed:", data?.length, "chats");
    if (data) setChatList(data);
  }, [data]);

  // ✅ When new chat data arrives, merge it (avoid duplicates)
  useEffect(() => {
    if (subscriptionData?.newChat) {
      const { newChat } = subscriptionData;

      // ✅ Only add "PENDING" chats if current filter is "PENDING"
      if (newChat.status === "PENDING" && filter !== "PENDING") {
        return; // skip adding
      }

      setChatList((prevChats) => {
        const exists = prevChats.some((chat) => chat.id === newChat.id);
        if (exists) return prevChats; // avoid duplicates

        const formattedChat: ChatItem = {
          id: newChat.id,
          members: newChat.members,
          messages: newChat.messages || [],
          pendingFor: newChat.pendingFor,
          requestedBy: newChat.requestedBy,
          unreadCount: newChat.unreadCount || 0,
          status: newChat.status,
        };

        // ✅ Add new chat to top of list
        return [formattedChat, ...prevChats];
      });
    }
  }, [subscriptionData, filter]);

  // ✅ Update unread count in the list when new unread data arrives
  useEffect(() => {
    if (unreadCountData?.chatUnreadCount) {
      const { chatId, unreadCount } = unreadCountData.chatUnreadCount;
      setChatList((prevChats) =>
        prevChats.map((chat) =>
          chat.id === chatId ? { ...chat, unreadCount } : chat,
        ),
      );
    }
  }, [unreadCountData]);

  // ✅ Automatically mark the active chat as read when it’s opened
  useEffect(() => {
    if (!activeChatId) return;

    // Run once per active chat
    markChatAsRead({ variables: { chatId: activeChatId } });
    // Find the active chat object
    const activeChat = chatList.find((chat) => chat.id === activeChatId);

    // Only dispatch if the data is valid and not already in Redux

    // ✅ Only dispatch if both pendingFor and requestedBy exist
    if (activeChat?.pendingFor && activeChat?.requestedBy) {
      dispatch(
        setChatMeta({
          chatId: activeChat.id,
          pendingFor: activeChat.pendingFor,
          requestedBy: activeChat.requestedBy,
        }),
      );
    }
    // Optimistically set unread count to 0 (but check to avoid unnecessary updates)
    setChatList((prev) => {
      const updated = prev.map((chat) =>
        chat.id === activeChatId ? { ...chat, unreadCount: 0 } : chat,
      );
      return JSON.stringify(prev) === JSON.stringify(updated) ? prev : updated;
    });

    // 👇 Run only when `activeChatId` changes
    // Don't include functions or objects that change on every render
  }, [activeChatId]);

  // ✅ Remove chat handler - delegates to mutation's onCompleted
  const handleRemoveChat = async (chatId: string) => {
    try {
      await removeChat({ variables: { chatId } });
    } catch (err) {
      console.error("Error removing chat:", err);
    }
  };

  // ✅ Mutation: Block Chat
  const [blockChat, { loading: blockingChat }] = useMutation<
    BlockChatData,
    BlockChatVars
  >(BLOCKED_CHAT, {
    onCompleted: (res) => {
      if (res?.blockChat?.success) {
        setChatList((prev) =>
          prev.map((chat) =>
            chat.id === res.blockChat.chatId
              ? { ...chat, isBlockedByMe: true }
              : chat,
          ),
        );
        // ✅ Sync Redux so ChatSection re-renders immediately
        dispatch(setIsBlockedByMe(true));
        setShowConfirmModal(false);
        setSelectedChatData(null);
      }
    },
    onError: (err) => console.error("❌ Block Chat Error:", err.message),
  });

  // ✅ Mutation: Unblock Chat
  const [unblockChat, { loading: unblockingChat }] = useMutation<
    UnBlockChatData,
    UnBlockChatVars
  >(UN_BLOCKED_CHAT, {
    onCompleted: (res) => {
      if (res?.unblockChat?.success) {
        setChatList((prev) =>
          prev.map((chat) =>
            chat.id === res.unblockChat.chatId
              ? { ...chat, isBlockedByMe: false }
              : chat,
          ),
        );
        // ✅ Sync Redux so ChatSection re-renders immediately
        dispatch(setIsBlockedByMe(false));
        setShowConfirmModal(false);
        setSelectedChatData(null);
      }
    },
    onError: (err) => console.error("❌ Unblock Chat Error:", err.message),
  });

  return (
    <div
      className="h-[100%]"
      onClick={(e) => {
        e.stopPropagation();
        setShowMoreModal(false);
      }}
    >
      {chatList.length === 0 ? (
        <div className="mt-3 px-3">
          {/* 🟡 Show empty state for PENDING */}
          {filter === "PENDING" && <EmptyMessages filter="PENDING" />}
          {/* 🔴 Show empty state for BLOCKED */}
          {filter === "BLOCKED" && <EmptyMessages filter="BLOCKED" />}
          {/* 💬 Show empty state for ACCEPTED (Chats tab) */}
          {filter === "ACCEPTED" && <EmptyMessages filter="ACCEPTED" />}
        </div>
      ) : (
        chatList.map((person, index) => {
          const isActive = person.id === activeChatId;
          const isDisabled =
            person?.members[0]?.user?.accountStatus?.toUpperCase() === "DELETED" ||
            person?.members[0]?.user?.accountStatus?.toUpperCase() === "DEACTIVATED" ||
            person.isBlockedByMe;
          return (
            <div key={person.id || index}>
            <div
              className={`flex items-center gap-3 px-3 py-3 cursor-pointer transition-colors ${
                isActive ? "bg-[#FEF6FF] rounded-2xl" : "hover:bg-gray-50"
              } ${isDisabled ? "opacity-40" : ""}`}
              onClick={() => {
                // ✅ Only dispatch if both pendingFor and requestedBy exist (not null)
                if (person.pendingFor && person.requestedBy) {
                  dispatch(
                    setChatMeta({
                      chatId: person.id,
                      pendingFor: person.pendingFor,
                      requestedBy: person.requestedBy,
                    }),
                  );
                }
                // ✅ Always sync isBlockedByMe so switching chats resets stale state
                dispatch(setIsBlockedByMe(person.isBlockedByMe ?? false));
                if (person.isBlockedByMe) {
                  dispatch(setChatMeta({ chatId: person.id }));
                }
                router.push(`/messages/${person.id}`);
                markChatAsRead({ variables: { chatId: person.id } }); // ✅ Also mark as read when clicked
                setChatList((prevChats) =>
                  prevChats.map((chat) =>
                    chat.id === person.id ? { ...chat, unreadCount: 0 } : chat,
                  ),
                );
                onClick();
              }}
            >
              {/* Avatar */}
              {person?.members[0]?.user?.accountStatus?.toUpperCase() === "DELETED" ? (
                <UserProfileIcon width={44} height={44} />
              ) : (
                <>
                  {person?.members[0]?.user?.profileImage ? (
                    <Image
                      src={getImageUrl(person.members[0].user.profileImage)}
                      alt="Profile"
                      className="w-11 h-11 rounded-full object-cover flex-shrink-0"
                      width={44}
                      height={44}
                      unoptimized
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full flex-shrink-0">
                      <TextShowOnProfile
                        firstLetter={
                          person?.members[0]?.user?.name
                            ?.charAt(0)
                            .toUpperCase() ?? "A"
                        }
                        width={11}
                        height={11}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Text area */}
              <div className="flex-1 min-w-0">
                {/* Row 1: Name + Timestamp + Three-dots */}
                <div className="flex items-center justify-between gap-1">
                  <p className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1 truncate">
                    <span className="truncate">
                      {person?.members[0]?.user?.name}
                    </span>
                    <span className="flex-shrink-0">
                      {person?.members[0]?.user?.verifiedBadge && (
                        <VerifiedBadge />
                      )}
                    </span>
                  </p>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[11px] text-[#8E8E8E] whitespace-nowrap">
                      <ClientFormattedTime
                        createdAt={person?.createdAt || ""}
                        className="text-[11px] text-[#8E8E8E]"
                      />
                    </span>
                    {person?.unreadCount > 0 && (
                      <span className="bg-[#3F51B5] text-white text-[10px] font-medium rounded-full min-w-[18px] h-[18px] flex items-center justify-center">
                        {person?.unreadCount > 9 ? "9+" : person.unreadCount}
                      </span>
                    )}
                    <div
                      className="cursor-pointer hover:bg-gray-100 rounded-full p-0.5 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        menuAnchorRef.current = e.currentTarget as HTMLDivElement;
                        setModalChatId(person?.id ?? "");
                        setShowMoreModal(true);
                      }}
                    >
                      <MoreThreeDotIcon width={16} height={16} />
                    </div>
                  </div>
                </div>
                {/* Row 2: Preview text */}
                <p className="text-xs text-gray-500 truncate mt-0.5">
                  {person?.messages?.[0]?.content
                    ? person.messages[0].content.length > 30
                      ? person.messages[0].content.slice(0, 30) + "..."
                      : person.messages[0].content
                    : ""}
                </p>
              </div>
            </div>
            {/* Divider between chat items */}
            <div className="h-px border-[#C6C6C6] border-b-1" />
            </div>
          ); 
        })
      )}

      {/* Three-dots menu portaled to body so it's visible and doesn't cause scrollbar */}
      {showMoreModal &&
        modalChatId &&
        menuPosition != null &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={modalRef}
            className="fixed z-[9999] bg-white rounded-2xl px-1.5 py-1.5 shadow-xl border border-gray-100"
            style={{
              top: menuPosition.top,
              left: menuPosition.left,
              minWidth: 152,
            }}
          >
            {(() => {
              const person = chatList.find((c) => c.id === modalChatId);
              if (!person) return null;
              return (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedChatData(person);
                      setConfirmModalType("delete");
                      setShowConfirmModal(true);
                      setShowMoreModal(false);
                    }}
                    className="flex items-center gap-2.5 w-full text-left text-sm text-[#1C1C1C] cursor-pointer hover:bg-gray-50 rounded-xl px-3 py-2.5 transition-colors"
                  >
                    <ChatDeleteIcon />
                    Delete Chat
                  </button>
                  <div className="h-px bg-gray-300 mx-1 my-0.5" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedChatData(person);
                      setConfirmModalType("block");
                      setShowConfirmModal(true);
                      setShowMoreModal(false);
                    }}
                    className="flex items-center gap-2.5 w-full text-left text-sm text-[#1C1C1C] cursor-pointer hover:bg-gray-50 rounded-xl px-3 py-2.5 transition-colors"
                  >
                    <ChatBlockIcon />
                    {person.isBlockedByMe ? "Unblock" : "Block"}
                  </button>
                </>
              );
            })()}
          </div>,
          document.body,
        )}

      {/* Reusable Confirmation Modal for Delete & Block */}
      <Modal isOpen={showConfirmModal} onClose={() => setShowConfirmModal(false)}>
        <div className="">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 w-full border-b border-b-gray-200">
            <p className="text-[#1C1C1C] font-bold text-lg">
              {confirmModalType === "delete"
                ? `Remove conversation?`
                : selectedChatData?.isBlockedByMe
                  ? `Unblock ${selectedChatData?.members[0]?.user?.name}`
                  : `Block ${selectedChatData?.members[0]?.user?.name}`}
            </p>
            <button>
              <IoIosCloseCircleOutline
                className="text-[#AAAAAA] cursor-pointer"
                size={24}
                onClick={() => setShowConfirmModal(false)}
              />
            </button>
          </div>
          <p className="flex items-center gap-3 mt-3 text-[#1C1C1C] font-medium text-base">
            {confirmModalType === "delete" ? (
              <>
                This will permanently remove your chat with {selectedChatData?.members[0]?.user?.name}. This action cannot be undone.
              </>
            ) : (
              <>
                {selectedChatData?.isBlockedByMe
                  ? `You will be able to receive messages from ${selectedChatData?.members[0]?.user?.name} again.`
                  : `You will not receive any messages from ${selectedChatData?.members[0]?.user?.name}.`}
              </>
            )}  
          </p>
          <div className="flex items-center justify-end w-full gap-5 mt-5">
            <button
              onClick={() => setShowConfirmModal(false)}
              className="px-5 py-2 border border-[#3F51B5] text-[#3F51B5] rounded-full cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (!selectedChatData?.id) return;
                if (confirmModalType === "delete") {
                  // Modal closing and state cleanup handled in mutation's onCompleted
                  handleRemoveChat(selectedChatData.id);
                } else {
                  if (selectedChatData.isBlockedByMe) {
                    unblockChat({ variables: { chatId: selectedChatData.id } });
                  } else {
                    blockChat({ variables: { chatId: selectedChatData.id } });
                  }
                }
              }}
              disabled={removingChat || blockingChat || unblockingChat}
              className={`px-5 py-2 rounded-full cursor-pointer ${
                removingChat || blockingChat || unblockingChat
                  ? "bg-gray-300 text-gray-600"
                  : confirmModalType === "delete"
                    ? "bg-[#3F51B5] text-white"
                    : "bg-[#3F51B5] text-white"
              }`}
            >
              {confirmModalType === "delete"
                ? removingChat
                  ? "Removing..."
                  : "Remove"
                : (blockingChat || unblockingChat)
                  ? selectedChatData?.isBlockedByMe ? "Unblocking..." : "Blocking..."
                  : selectedChatData?.isBlockedByMe ? "Unblock" : "Block"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
