"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/components/common/Modal";
import Image from "next/image";
import { useMutation, useQuery } from "@apollo/client/react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { GET_CHATS_QUERY, SEND_MESSAGE } from "@/lib/graphql/apis";
import { getImageUrl } from "@/utils/Helper";
import type { ChatItem, GetChatsResponse, GetChatsVariables } from "@/utils/chatType";
import { SearchIcon, TickIconFill, VerifiedBadge } from "@/components/icons";

type SharePerson = {
  id: string;
  username: string;
  name?: string;
  profileImage?: string | null;
  verified?: boolean;
};

const MOCK_PEOPLE: SharePerson[] = [];




function InitialAvatar({ name }: { name: string }) {
  const initial = (name.replace("@", "").trim()[0] || "?").toUpperCase();
  return (
    <div className="h-11 w-11 rounded-full bg-btnColor flex items-center justify-center text-sm font-semibold text-white">
      {initial}
    </div>
  );
}

function displayUsername(u: string) {
  const v = (u ?? "").trim();
  if (!v) return "@user";
  return v.startsWith("@") ? v : `@${v}`;
}

export default function ExternalShareModal(props: {
  open: boolean;
  shareUrl?: string;
  shareText?: string;
  onClose: () => void;
}) {
  const { open, onClose, shareUrl, shareText } = props;
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sendError, setSendError] = useState<string>("");
  const [isMobile, setIsMobile] = useState(false);
  const [sheetEntered, setSheetEntered] = useState(false);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const currentUserId = useSelector(
    (s: RootState) => s.auth?.user?.profile?.id ?? "",
  );

  const { data: chatsData, fetchMore } = useQuery<GetChatsResponse, GetChatsVariables>(
    GET_CHATS_QUERY,
    {
      variables: { limit: 50, filter: "ACCEPTED" },
      fetchPolicy: "cache-and-network",
      skip: !open,
    },
  );

  const [sendMessage, { loading: sending }] = useMutation(SEND_MESSAGE);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(media.matches);
    apply();
    if (media.addEventListener) {
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
    media.addListener(apply);
    return () => media.removeListener(apply);
  }, []);

  useEffect(() => {
    if (!(open && isMobile)) {
      setSheetEntered(false);
      return;
    }
    // Trigger slide-up transition after first paint.
    const raf = window.requestAnimationFrame(() => setSheetEntered(true));
    return () => window.cancelAnimationFrame(raf);
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedId(null);
    setCopied(false);
    setSendError("");
  }, [open]);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const updateScrollButtons = () => {
    const el = scrollerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(left > 4);
    setCanScrollRight(max > 4 && left < max - 4);
  };

  useEffect(() => {
    if (!open) return;
    updateScrollButtons();
    const onResize = () => updateScrollButtons();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, chatsData?.getChats?.data?.length]);

  const chatPeople = useMemo((): SharePerson[] => {
    const chats = (chatsData?.getChats?.data ?? []) as ChatItem[];
    const byUserId = new Map<string, SharePerson>();

    for (const chat of chats) {
      for (const m of chat?.members ?? []) {
        const u = m?.user;
        if (!u?.id) continue;
        if (currentUserId && u.id === currentUserId) continue;
        if (byUserId.has(u.id)) continue;
        byUserId.set(u.id, {
          id: u.id,
          username: u.username,
          name: u.name,
          profileImage: u.profileImage,
          verified: !!u.verifiedBadge,
        });
      }
    }

    return Array.from(byUserId.values());
  }, [chatsData, currentUserId]);

  const people = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chatPeople;
    return chatPeople.filter((p) => {
      const hay = `${p.username} ${p.name ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [chatPeople, query]);

  const selectedCount = selectedId ? 1 : 0;

  const scrollBy = (dx: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dx, behavior: "smooth" });
  };

  const onScroll = async () => {
    updateScrollButtons();

    const el = scrollerRef.current;
    if (!el) return;

    const max = el.scrollWidth - el.clientWidth;
    const nearEnd = el.scrollLeft >= max - 120;
    const hasMore = !!chatsData?.getChats?.hasMore;
    const nextCursor = chatsData?.getChats?.nextCursor ?? null;
    if (!nearEnd || !hasMore || !nextCursor || loadingMore) return;

    try {
      setLoadingMore(true);
      await fetchMore({
        variables: { limit: 50, filter: "ACCEPTED", cursor: nextCursor },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (!fetchMoreResult?.getChats) return prev;
          return {
            ...prev,
            getChats: {
              ...prev.getChats,
              ...fetchMoreResult.getChats,
              data: [...(prev.getChats.data ?? []), ...(fetchMoreResult.getChats.data ?? [])],
            },
          };
        },
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const modalStyle = isMobile
    ? `fixed inset-x-0 bottom-0 z-[10000] bg-white w-full max-w-none mx-0 rounded-t-3xl rounded-b-none px-4 pt-3 pb-6
       transform transition-transform duration-300 ease-out ${
         sheetEntered ? "translate-y-0" : "translate-y-full"
       }`
    : "bg-white rounded-3xl w-[96%] sm:w-[92%] max-w-xl mx-auto relative p-2 md:px-4 py-8 md:py-10 absolute";

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      style={modalStyle}
    >
      {isMobile ? (
        <button
          type="button"
          onClick={onClose}
          className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-gray-300"
          aria-label="Close share popup"
        />
      ) : (
        <button
          onClick={onClose}
          className="absolute top-1 md:top-2  right-1 md:right-2 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-btnColor/30"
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
      )}
      <div className="">
        

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5">
          <SearchIcon className="h-4.5 w-4.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full bg-transparent text-sm outline-none text-gray-900 placeholder:text-gray-400"
            />
          </div>
        </div>
      </div>

      {people.length > 0 ? (
      <div className="mt-5 relative">
          <button
          type="button"
          onClick={() => scrollBy(-320)}
            className={`absolute -left-2 top-[26px] z-10 text-btnColor hover:opacity-80 ${canScrollLeft ? "" : "hidden"}`}
          aria-label="Scroll left"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="px-4">
          <div
            ref={scrollerRef}
            onScroll={onScroll}
            className="overflow-x-auto scroll-smooth"
            style={{ scrollbarWidth: "none" }}
          >
              <div className="flex items-start gap-7 min-w-max py-1">
                {people.map((p) => {
                  const isOn = selectedId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSelectedId((prev) => (prev === p.id ? null : p.id))
                      }
                      className="flex flex-col items-center gap-2 outline-none"
                    >
                      <div className="relative">
                        <div
                          className={`rounded-full ring-2 ${
                            isOn ? "ring-btnColor" : "ring-transparent"
                          }`}
                        >
                          {p.profileImage ? (
                            <Image
                              src={getImageUrl(p.profileImage)}
                              alt={p.username}
                              width={44}
                              height={44}
                              unoptimized
                              className="h-11 w-11 rounded-full object-cover"
                            />
                          ) : (
                            <InitialAvatar name={p.username} />
                          )}
                        </div>
                        {isOn ? (
                          <div className="absolute -right-1 -bottom-1">
                            <TickIconFill className="h-[18px] w-[18px]" />
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1 max-w-[110px]">
                        <span className="text-xs text-gray-900 truncate">
                          {displayUsername(p.username)}
                        </span>
                        {p.verified ? (
                          <VerifiedBadge />
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollBy(320)}
          className={`absolute -right-2 top-[26px] z-10 text-btnColor hover:opacity-80 ${canScrollRight ? "" : "hidden"}`}
          aria-label="Scroll right"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      ) : null}

      <div className="mt-8 flex items-center gap-10 sm:gap-12">
        {/* <button type="button" className="flex flex-col items-center gap-2">
          <div className="h-12 w-12 rounded-full border border-gray-200 bg-white flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2a10 10 0 0 0-8.7 14.9L2 22l5.3-1.4A10 10 0 1 0 12 2Z"
                stroke="#16A34A"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-xs text-gray-600">WhatsApp</span>
        </button> */}

        <button type="button" className="flex flex-col items-center gap-2">
          <div className="h-12 w-12 rounded-full border border-gray-200 bg-white flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 6h16v12H4V6Z"
                stroke="#111827"
                strokeWidth="2"
              />
              <path
                d="M4 7l8 6 8-6"
                stroke="#111827"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-xs text-gray-600">text</span>
        </button>

        <button
          type="button"
          className="flex flex-col items-center gap-2"
          onClick={async () => {
            if (!shareUrl) return;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
              } else {
                const textarea = document.createElement("textarea");
                textarea.value = shareUrl;
                textarea.style.position = "fixed";
                textarea.style.left = "-9999px";
                textarea.style.top = "0";
                document.body.appendChild(textarea);
                textarea.focus();
                textarea.select();
                document.execCommand("copy");
                document.body.removeChild(textarea);
              }
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1200);
            } catch {
              // ignore
            }
          }}
        >
          <div className="h-12 w-12 rounded-full border border-gray-200 bg-white flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M9 9h10v10H9V9Z"
                stroke="#111827"
                strokeWidth="2"
              />
              <path
                d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"
                stroke="#111827"
                strokeWidth="2"
              />
            </svg>
          </div>
          <span className="text-xs text-gray-600">
            {copied ? "Copied" : "Copy"}
          </span>
        </button>
      </div>

      <button
        type="button"
        disabled={!selectedId || !shareUrl || sending}
        onClick={async () => {
          if (!selectedId || !shareUrl) return;
          try {
            setSendError("");
            const composed =
              typeof shareText === "string" && shareText.trim().length > 0
                ? `${shareText.trim()}\n${shareUrl}`
                : shareUrl;
            await sendMessage({
              variables: {
                recieverId: selectedId,
                content: composed,
                type: "TEXT",
              },
            });
            onClose();
          } catch (e: any) {
            setSendError(e?.message || "Failed to send message.");
          }
        }}
        className="mt-7 w-full rounded-[999px] bg-btnColor px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {sending ? "Sending..." : "Send"}
      </button>

      {sendError ? (
        <div className="mt-3 text-center text-xs text-red-600">{sendError}</div>
      ) : null}
    </Modal>
  );
}

