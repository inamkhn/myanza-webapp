"use client";

import { getImageUrl } from "@/utils/Helper";
import { FormattedNotification } from "@/utils/notificationFormatterHelper";
import Image from "next/image";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import { useRouter } from "next/navigation";
import { useMutation } from "@apollo/client/react";
import {
  READ_NOTIFICATION_MARKED,
  HANDLE_ACCEPT_DECLINE_INVITATION,
} from "@/lib/graphql/apis";
import { useState, useRef, useEffect } from "react";
import {
  HandleInvitationResponse,
  HandleInvitationVariables,
} from "@/utils/notificationTypes";
import { VerifiedBadge } from "../icons";
import { HiDotsHorizontal } from "react-icons/hi";
import { FiTrash2 } from "react-icons/fi";

interface Props {
  data: FormattedNotification;
  selected?: boolean;
  onToggleSelect?: (checked: boolean) => void;
  onLongPress?: () => void;
  onRemoveClick?: () => void;
}

export function renderFormattedMessage(msg: string, msgStatus?: string | null) {
  const regexInvite =
    /You’ve been invited to join (.+?) — Role: (.+?) (PENDING|ACCEPTED|REJECTED|\(pending\))$/;

  const matchInvite = msg.match(regexInvite);

  // NEW pattern:
  const regexAction =
    /^(.+?) (accepted|rejected) the invitation to join (.+?) as an? (.+)$/i;

  const matchAction = msg.match(regexAction);

  // -------------------------------------------------------
  // 🔥 Handle: "Test accepted the invitation to join Aartec as an Admin"
  // -------------------------------------------------------
  if (matchAction) {
    const actor = matchAction[1];
    const action = matchAction[2];
    const company = matchAction[3];
    const role = matchAction[4];

    const boldFirst = (word: string) => (
      <>
        <span className="font-semibold text-black">{word}</span>
      </>
    );

    return (
      <span className="text-gray-500 text-sm">
        {boldFirst(actor)} {action} the invitation to join {boldFirst(company)}{" "}
        as an {boldFirst(role)}
      </span>
    );
  }

  // -------------------------------------------------------
  // 🔥 Your existing invite message formatter (unchanged)
  // -------------------------------------------------------
  if (!matchInvite) return <span className="text-gray-500 text-sm">{msg}</span>;

  const companyName = matchInvite[1];
  const role = matchInvite[2];
  const status = matchInvite[3] ?? "";

  return (
    <span className="text-gray-500 text-sm">
      You’ve been invited to join{" "}
      <span className="font-semibold text-black text-sm">{companyName}</span>
      <span className="font-semibold text-black text-sm">{" — Role: "}</span>
      <span className="font-semibold text-black text-sm">{role}</span>{" "}
      {status && (
        <span className={"text-gray-700 text-sm"}>
          (
          {msgStatus !== null ? msgStatus?.toLowerCase() : status.toLowerCase()}
          )
        </span>
      )}
    </span>
  );
}

const LONG_PRESS_MS = 500;

const NotificationItems: React.FC<Props> = ({
  data,
  selected = false,
  onToggleSelect,
  onLongPress,
  onRemoveClick,
}) => {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRefMobile = useRef<HTMLDivElement>(null);
  const menuRefDesktop = useRef<HTMLDivElement>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justLongPressed = useRef(false);

  const clearLongPressTimer = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleLongPressStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!onLongPress) return;
    clearLongPressTimer();
    justLongPressed.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTimer.current = null;
      justLongPressed.current = true;
      onLongPress();
    }, LONG_PRESS_MS);
  };

  const handleLongPressEnd = () => {
    clearLongPressTimer();
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inside =
        (menuRefMobile.current && menuRefMobile.current.contains(target)) ||
        (menuRefDesktop.current && menuRefDesktop.current.contains(target));
      if (!inside) setMenuOpen(false);
    };
    if (menuOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  useEffect(() => () => clearLongPressTimer(), []);

  // ✅ Local state to reflect read status immediately
  const [isRead, setIsRead] = useState(data.read);
  // Track invitation status locally
  const [inviteStatus, setInviteStatus] = useState<
    "ACCEPTED" | "REJECTED" | null
  >(null);

  // ✅ Mutation setup
  const [markAsRead] = useMutation(READ_NOTIFICATION_MARKED);

  // Handle accept and decline Mutation
  const [handleInvitation, { loading: inviteLoading }] = useMutation<
    HandleInvitationResponse,
    HandleInvitationVariables
  >(HANDLE_ACCEPT_DECLINE_INVITATION);
  // Handle accept
  const handleAccept = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!data.company?.id) return;

    const response = await handleInvitation({
      variables: {
        companyId: data.company.id,
        status: "ACCEPTED",
      },
    });

    // Update local state to show status
    if (response.data?.handleInvitation?.status) {
      setInviteStatus(response.data.handleInvitation.status);
    }
  };

  // Handle Decline
  const handleDecline = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!data.company?.id) return;

    const response = await handleInvitation({
      variables: {
        companyId: data.company.id,
        status: "REJECTED",
      },
    });

    // Update local state to show status
    if (response.data?.handleInvitation?.status) {
      setInviteStatus(response.data.handleInvitation.status);
    }
  };

  // ✅ Click handler
  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (justLongPressed.current) {
      justLongPressed.current = false;
      return;
    }

    // 🔹 Optimistically mark as read in UI
    setIsRead(true);

    try {
      await markAsRead({
        variables: { notificationId: data.id },
      });
    } catch (err) {
      console.error("Error marking notification as read:", err);
      // Optional: revert if failed
      setIsRead(false);
    }
    const statusTarget =
      data?.slug || data?.metadata?.slug || data?.metadata?.postId;

    if (data?.activityType === "CHAT_MESSAGE_CREATED") {
      router.push(`/messages/${data?.chatId}`);
    } else if (data?.activityType === "ENTITY_FOLLOWED") {
      router.push(`/profile/${data?.username}`);
    } else if (data?.activityType === "VERIFICATION_REVIEWED") {
      router.push("/verification/status");
    } else if (statusTarget) {
      router.push(`/status/${statusTarget}`);
    }
  };

  const firstLetter = data?.name?.charAt(0).toUpperCase();

  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <div
      className={`flex items-start overflow-visible py-4 md:px-4 px-2 cursor-pointer border-b border-gray-200 w-full ${
        isRead ? "" : "bg-gray-50"
      }`}
      onClick={handleClick}
      onMouseDown={handleLongPressStart}
      onMouseUp={handleLongPressEnd}
      onMouseLeave={handleLongPressEnd}
      onTouchStart={handleLongPressStart}
      onTouchEnd={handleLongPressEnd}
      onTouchCancel={handleLongPressEnd}
    >
      {onToggleSelect != null && (
        <div
          className="flex-shrink-0 pt-1 pr-2"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onToggleSelect(e.target.checked)}
            className="rounded border-gray-300 text-[#3F51B5] focus:ring-[#3F51B5]"
          />
        </div>
      )}
      {data?.type !== "invitation" ? (
        <div className="flex gap-3 items-start w-full flex-1 min-w-0">
          {data?.profileImage ? (
            <Image
              src={getImageUrl(data.profileImage)}
              alt={data.username}
              width={40}
              height={40}
              unoptimized
              className="rounded-full w-10 h-10 cursor-pointer flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${data?.username}`);
              }}
            />
          ) : (
            <div
              className="cursor-pointer flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${data?.username}`);
              }}
            >
              <TextShowOnProfile
                firstLetter={firstLetter ?? "A"}
                width={10}
                height={10}
              />
            </div>
          )}

          <div className="w-full flex flex-col items-start">
            {/* Top row: Name + Verified. On mobile: three-dot opposite. On desktop: + message inline */}
            <div className="flex items-center justify-between w-full gap-2">
              <div className="flex items-center gap-1.5 md:flex-wrap min-w-0 flex-1">
                <span
                  className="font-semibold text-[#1C1C1C] text-sm cursor-pointer truncate"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/profile/${data?.username}`);
                  }}
                >
                  {data.name}
                </span>
                {data.verifiedBadge && (
                  <span className="flex-shrink-0">
                    <VerifiedBadge />
                  </span>
                )}
                <span className="text-gray-500 text-xs md:text-sm ">
                  {data.message}
                </span>
              </div>
              {/* Three-dot opposite to name (all screens) */}
              {onRemoveClick != null && (
                <div
                  className="relative z-[60] flex-shrink-0 overflow-visible"
                  ref={menuRefMobile}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100"
                  >
                    <HiDotsHorizontal className="text-[#3F51B5]" size={18} />
                  </button>
                  {menuOpen && (
                    <div
                      className="absolute right-0 top-full z-[100] min-w-[10rem] overflow-hidden rounded-lg bg-white ring-1 ring-black/5"
                      role="menu"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onRemoveClick();
                        }}
                        className="group flex cursor-pointer w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-gray-800 transition-colors"
                      >
                        <FiTrash2
                          className="h-[16px] w-[16px] shrink-0 text-gray-500"
                          strokeWidth={2}
                          aria-hidden
                        />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Username below name */}
            <span
              className="text-gray-500 text-xs cursor-pointer truncate"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${data?.username}`);
              }}
            >
              @{data.username}
            </span>

            {data.snippet && (
              <span
                className={`text-gray-500 text-xs mt-0.5 leading-relaxed ml-1`}
              >
                {isMobile
                  ? data.snippet.slice(0, 80) +
                    (data.snippet.length > 80 ? "..." : "")
                  : data.snippet}
              </span>
            )}
            {/* Timestamp */}
            <div className="flex justify-end items-center w-full gap-1">
              <span className="text-gray-500 text-xs whitespace-nowrap flex-shrink-0">
                {data.createdAt}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex gap-1 md:gap-2 items-center w-full flex-1 min-w-0">
          {data?.profileImage ? (
            <Image
              src={getImageUrl(data.profileImage)}
              alt={data.username}
              width={40}
              height={40}
              className="rounded-full w-5 h-5 md:w-10 md:h-10 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${data?.username}`);
              }}
              unoptimized
            />
          ) : (
            <div
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${data?.username}`);
              }}
            >
              <TextShowOnProfile
                firstLetter={firstLetter ?? "A"}
                width={10}
                height={10}
              />
            </div>
          )}
          <div className="flex items-center gap-1 w-full">
            {/* LEFT SIDE */}
            <div className="flex flex-col items-start">
              {data?.invitaionAcception !== "COMPANY_INVITE_ACTION" ? (
                <p className="font-semibold text-gray-900 cursor-pointer flex items-center gap-2">
                  {data?.company?.name}
                  <span className="text-gray-500 text-xs font-normal">
                    {data.createdAt}
                  </span>
                </p>
              ) : (
                <span className="text-gray-500 text-sm">
                  {renderFormattedMessage(data.message)}
                </span>
              )}
              {data?.invitaionAcception !== "COMPANY_INVITE_ACTION" && (
                <span className="text-gray-500 text-sm">
                  {renderFormattedMessage(data.message, inviteStatus)}
                </span>
              )}
            </div>

            {/* RIGHT SIDE (Buttons for company invite) */}
            {inviteStatus === null && (
              <div className="flex items-center">
                {data?.invitationStatus !== "ACCEPTED" &&
                  data?.invitationStatus !== "REJECTED" && (
                    <div className="flex gap-1">
                      <button
                        onClick={handleDecline}
                        disabled={inviteLoading}
                        className="cursor-pointer px-2 py-1 border border-gray-300 rounded-full text-xs text-gray-700 hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Decline
                      </button>
                      <button
                        onClick={handleAccept}
                        disabled={inviteLoading}
                        className="cursor-pointer px-2 py-1 rounded-full text-xs text-white bg-[#3F51B5] hover:bg-[#3730A3] transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Accept
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
          {onRemoveClick != null && (
            <div
              className="relative z-[60] ml-auto flex-shrink-0 overflow-visible"
              ref={menuRefDesktop}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="rounded p-1 text-gray-500 hover:bg-gray-100"
              >
                <HiDotsHorizontal className="text-[#3F51B5]" size={18} />
              </button>
              {menuOpen && (
                <div
                  className="absolute right-0 top-full z-[100] mt-1.5 min-w-[10rem] overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-xl ring-1 ring-black/5"
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRemoveClick();
                    }}
                    className="group flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-gray-800 transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <FiTrash2
                      className="h-[18px] w-[18px] shrink-0 text-gray-500 group-hover:text-red-600"
                      strokeWidth={2}
                      aria-hidden
                    />
                    <span>Remove</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationItems;
