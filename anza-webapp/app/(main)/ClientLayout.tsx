"use client";

import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import SideBar from "@/components/homeComponents/Sidebar/SideBar";
import RightSideBar from "@/components/homeComponents/RightSidebar/RightSidebar";
import MobileHeader from "@/components/homeComponents/Header/Header";
import Modal from "@/components/common/Modal";
import CreatePostContent from "@/components/homeComponents/CreatePostContent";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import SignInPageContent from "@/components/auth/SignInPageContent";
import { ChatItem } from "@/utils/chatType";
import { GetFollowSuggestion, TrendingPost } from "@/utils/types";
import { TrendingTopic } from "@/utils/trendingTopicTypes";
import SwitchAccountModal from "@/components/homeComponents/Sidebar/SwitchAccountModal";
import FeedbackModal from "@/components/common/FeedbackModal";
import PageLoader from "@/components/common/PageLoader";
import InitSocket from "@/lib/initSocket";
import GlobalPostProcessedToast from "@/components/common/GlobalPostProcessedToast";
import GlobalRepostProcessingModal from "@/components/common/GlobalRepostProcessingModal";
import NotificationPermissionPrompt from "@/components/common/NotificationPermissionPrompt";
import { FaArrowRightLong } from "react-icons/fa6";
import useIsIOS from "@/lib/hooks/useIsIOS";

type ChatData = {
  data: ChatItem[];
  pending: number;
  accepted: number;
  blocked: number;
};

type UnreadCountType = {
  count: number;
  userId: string;
};

export default function ClientLayout({
  children,
  data,
  unreadMsgCount,
  followSuggestions,
  trendingTopics,
  notificationCount,
  trendingPosts,
}: {
  children: React.ReactNode;
  data: ChatData;
  unreadMsgCount: UnreadCountType;
  followSuggestions: GetFollowSuggestion["followSuggestions"];
  trendingTopics: TrendingTopic[];
  notificationCount: number;
  trendingPosts: TrendingPost | null;
}) {
  const [isLeftOpen, setIsLeftOpen] = useState<boolean>(false);
  const [isRightOpen, setIsRightOpen] = useState<boolean>(false);
  const [forceTrending, setForceTrending] = useState<boolean>(false);
  const [openPostModal, setOpenModal] = useState<boolean>(false);
  const [openSwitchModal, setOpenSwitchModal] = useState<boolean>(false);
  const user = useSelector((state: RootState) => state.auth.user);
  const [loadingSpinLoader, setLoadingSpinLoader] = useState<boolean>(false);
  const [openFeedbackModal, setOpenFeedbackModal] = useState<boolean>(false);
  const [isPageLoading, setIsPageLoading] = useState<boolean>(true);
  const [isIdentityVerificationPending, setIsIdentityVerificationPending] =
    useState<boolean>(false);
  const router = useRouter();
  const pathname = usePathname();
  const isIOS = useIsIOS();
  const hideMobileHeaderForChatThread =
    typeof pathname === "string" && /^\/messages\/[^/]+$/.test(pathname);
  const identityBannerRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const hasScrollGestureRef = useRef(false);
  const [mobileHeaderHidden, setMobileHeaderHidden] = useState(false);
  const mobileHeaderCollapsed = mobileHeaderHidden || hideMobileHeaderForChatThread;


  useLayoutEffect(() => {
    hasScrollGestureRef.current = false;
    setMobileHeaderHidden(false);
  }, [pathname]);

  useEffect(() => {
    const isMobile = () => typeof window !== "undefined" && window.innerWidth < 768;

  
    const resolveScrollTargets = (): HTMLElement[] => {
      const mainEl = mainScrollRef.current;
      if (!mainEl) return [];
      const singlePost = mainEl.querySelectorAll("[data-single-post-scroll]");
      if (singlePost.length > 0) {
        return Array.from(singlePost).filter(
          (n): n is HTMLElement => n instanceof HTMLElement,
        );
      }
      const profile = mainEl.querySelectorAll("[data-profile-scroll]");
      if (profile.length > 0) {
        return Array.from(profile).filter(
          (n): n is HTMLElement => n instanceof HTMLElement,
        );
      }
      const messages = mainEl.querySelectorAll("[data-messages-scroll]");
      if (messages.length > 0) {
        return Array.from(messages).filter(
          (n): n is HTMLElement => n instanceof HTMLElement,
        );
      }
      const feed = mainEl.querySelector("[data-home-feed-scroll]");
      if (feed instanceof HTMLElement) return [feed];
      return [mainEl];
    };

    let raf = 0;
    const lastScrollTopByEl = new Map<HTMLElement, number>();

    const attach = (): (() => void) | undefined => {
      const mainEl = mainScrollRef.current;
      if (!mainEl) return undefined;
      const targets = resolveScrollTargets();
      const uniqueTargets = Array.from(
        new Set<HTMLElement>([mainEl, ...targets]),
      );
      const trackedTargets = new Set(uniqueTargets);
      if (uniqueTargets.length === 0) return undefined;

      lastScrollTopByEl.clear();
      for (const el of uniqueTargets) {
        lastScrollTopByEl.set(el, el.scrollTop);
      }

      const onScroll = (e: Event) => {
        const scrollEl = e.currentTarget;
        if (!(scrollEl instanceof HTMLElement)) return;

        if (!isMobile()) {
          setMobileHeaderHidden(false);
          return;
        }
        if (!hasScrollGestureRef.current) {
          setMobileHeaderHidden(false);
          return;
        }

        const y = scrollEl.scrollTop;
        const prev = lastScrollTopByEl.get(scrollEl) ?? y;
        const delta = y - prev;
        lastScrollTopByEl.set(scrollEl, y);

        if (y < 36) {
          setMobileHeaderHidden(false);
          return;
        }
        if (delta > 6) setMobileHeaderHidden(true);
        else if (delta < -6) setMobileHeaderHidden(false);
      };

      const onCapturedScroll = (e: Event) => {
        const target = e.target;
        if (!(target instanceof HTMLElement)) return;
        if (!trackedTargets.has(target)) return;

        if (!isMobile()) {
          setMobileHeaderHidden(false);
          return;
        }
        if (!hasScrollGestureRef.current) {
          setMobileHeaderHidden(false);
          return;
        }

        const y = target.scrollTop;
        const prev = lastScrollTopByEl.get(target) ?? y;
        const delta = y - prev;
        lastScrollTopByEl.set(target, y);

        if (y < 36) {
          setMobileHeaderHidden(false);
          return;
        }
        if (delta > 6) setMobileHeaderHidden(true);
        else if (delta < -6) setMobileHeaderHidden(false);
      };

      for (const el of uniqueTargets) {
        el.addEventListener("scroll", onScroll, { passive: true });
      }
      const markGesture = () => {
        hasScrollGestureRef.current = true;
      };
      for (const el of uniqueTargets) {
        el.addEventListener("touchstart", markGesture, { passive: true });
      }
      window.addEventListener("wheel", markGesture, { passive: true });
      // Capture descendant scrolls as well (some routes mount inner scrollers dynamically).
      mainEl.addEventListener("scroll", onCapturedScroll, {
        passive: true,
        capture: true,
      });
      return () => {
        for (const el of uniqueTargets) {
          el.removeEventListener("scroll", onScroll);
          el.removeEventListener("touchstart", markGesture);
        }
        window.removeEventListener("wheel", markGesture);
        mainEl.removeEventListener("scroll", onCapturedScroll, true);
      };
    };

    let detach: (() => void) | undefined;
    const tryAttach = () => {
      detach?.();
      detach = attach();
    };

    tryAttach();
    raf = requestAnimationFrame(() => {
      tryAttach();
      raf = requestAnimationFrame(tryAttach);
    });

    /** Routes that mount a dedicated inner scroller after loading/skeleton; pathname effect alone misses re-attach. */
    const mainEl = mainScrollRef.current;
    let moDebounce: ReturnType<typeof setTimeout> | null = null;
    let mo: MutationObserver | null = null;
    if (mainEl && typeof MutationObserver !== "undefined") {
      mo = new MutationObserver(() => {
        if (moDebounce) clearTimeout(moDebounce);
        moDebounce = setTimeout(() => {
          moDebounce = null;
          tryAttach();
        }, 80);
      });
      mo.observe(mainEl, { childList: true, subtree: true });
    }

    const onResize = () => {
      if (!isMobile()) setMobileHeaderHidden(false);
      tryAttach();
    };
    window.addEventListener("resize", onResize);

    return () => {
      mo?.disconnect();
      if (moDebounce) clearTimeout(moDebounce);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      detach?.();
    };
  }, [pathname, isIOS]);

  // Auto-hide banner after 5s; hide when clicking outside (listener attached after short delay so the same interaction that opened the popup doesn't close it)
  useEffect(() => {
    if (!isIdentityVerificationPending) return;

    const timer = setTimeout(() => {
      setIsIdentityVerificationPending(false);
    }, 5000);

    const handleClickOutside = (e: MouseEvent) => {
      if (
        identityBannerRef.current &&
        !identityBannerRef.current.contains(e.target as Node)
      ) {
        setIsIdentityVerificationPending(false);
      }
    };

    // Delay attaching click-outside so focus/click that triggered the popup (e.g. on SinglePostDetail ReplyBox) doesn't immediately close it
    const listenerDelay = setTimeout(() => {
      document.addEventListener("click", handleClickOutside, true);
    }, 200);

    return () => {
      clearTimeout(timer);
      clearTimeout(listenerDelay);
      document.removeEventListener("click", handleClickOutside, true);
    };
  }, [isIdentityVerificationPending]);

  // Check if Redux is rehydrated
  const rehydrated =
    useSelector((state: RootState) => (state as any)._persist?.rehydrated) ??
    true;

  // Show page loader on initial load
  useEffect(() => {
    // Hide loader after Redux is rehydrated and page is ready
    if (rehydrated) {
      const timer = setTimeout(() => {
        setIsPageLoading(false);
      }, 300); // Small delay to ensure everything is loaded

      return () => clearTimeout(timer);
    }
  }, [rehydrated]);

  // Prevent body and html scrolling
  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.height = "100vh";
    document.documentElement.style.height = "100vh";
    return () => {
      document.body.style.overflow = "unset";
      document.documentElement.style.overflow = "unset";
      document.body.style.height = "unset";
      document.documentElement.style.height = "unset";
    };
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          // Ensure updated SW logic is applied quickly (notification click routing, etc.)
          reg.update().catch(() => {});
          navigator.serviceWorker.ready
            .then((r) => r.update().catch(() => {}))
            .catch(() => {});

          // If there's a waiting SW, ask it to activate immediately.
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }

          // If an update is found, also skip waiting ASAP.
          reg.addEventListener("updatefound", () => {
            const sw = reg.installing;
            if (!sw) return;
            sw.addEventListener("statechange", () => {
              if (sw.state === "installed" && reg.waiting) {
                reg.waiting.postMessage({ type: "SKIP_WAITING" });
              }
            });
          });
        })
        .catch((err) => console.error("SW registration failed:", err));
    }
  }, []);

  // Listen for custom event to open right sidebar ONLY from explicit sources (e.g. trending button)
  useEffect(() => {
    const handleOpenRightSidebar = (event: Event) => {
      const custom = event as CustomEvent<{ source?: string }>;
      if (custom.detail?.source !== "trending") {
        return;
      }

      setTimeout(() => {
        setForceTrending(true);
        setIsRightOpen(true);
        setIsLeftOpen(false);
      }, 100);
    };

    window.addEventListener(
      "openRightSidebar",
      handleOpenRightSidebar as EventListener,
    );

    return () => {
      window.removeEventListener(
        "openRightSidebar",
        handleOpenRightSidebar as EventListener,
      );
    };
  }, []);

  // Listen for custom event to show identity verification popup (from PostInputBox, comment click, etc.)
  useEffect(() => {
    const handleShowIdentityVerificationPopup = () => {
      setIsIdentityVerificationPending(true);
    };

    window.addEventListener(
      "showIdentityVerificationPopup",
      handleShowIdentityVerificationPopup,
    );

    return () => {
      window.removeEventListener(
        "showIdentityVerificationPopup",
        handleShowIdentityVerificationPopup,
      );
    };
  }, []);

  return (
    <>
      {isPageLoading && <PageLoader />}
      <InitSocket userId={user?.profile?.id} />
      <NotificationPermissionPrompt isLoggedIn={!!user?.profile} />

      <div className="max-w-[1920px] h-screen mx-auto px-[2%] xl:px-[6%] 2xl:px-[12%] flex flex-col overflow-hidden">
        <div
          className={`md:hidden overflow-hidden shrink-0 transition-[max-height,opacity,margin-bottom] duration-300 ease-out ${
            mobileHeaderCollapsed
              ? "max-h-0 opacity-0 mb-0 pointer-events-none"
              : "max-h-[4.5rem] opacity-100 my-2"
          }`}
        >
          <MobileHeader
            onLeftToggle={() => {
              setIsLeftOpen((prev) => !prev);
              setIsRightOpen(false);
            }}
            onRightToggle={() => {
              setIsRightOpen((prev) => !prev);
              setIsLeftOpen(false);
            }}
          />
        </div>
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <SideBar
            sidebarOpen={isLeftOpen}
            toggleSidebar={() => setIsLeftOpen(false)}
            setOpenModal={setOpenModal}
            setOpenSwitchModal={setOpenSwitchModal}
            unreadMsgCount={unreadMsgCount}
            setLoadingSpinLoader={setLoadingSpinLoader}
            notificationCountsData={notificationCount}
            setOpenFeedbackModal={setOpenFeedbackModal}
            setIsIdentityVerificationPending={setIsIdentityVerificationPending}
          />
          <main
            ref={mainScrollRef}
            className={`flex flex-col flex-1 overflow-y-auto overflow-x-hidden w-full scrollbar-hidden h-full min-h-0 md:border md:border-t-white md:border-b-white md:border-l-[#C6C6C6] md:border-r-[#C6C6C6] ${
              pathname === "/messages" ||
              pathname?.startsWith("/messages/") ||
              pathname === "/saved" ||
              pathname?.startsWith("/saved")
                ? "max-lg:max-w-none max-md:overflow-hidden lg:max-w-[650px]"
                : "max-w-[650px]"
            }`}
          >
            {isIdentityVerificationPending && (
              <div
                ref={identityBannerRef}
                role="button"
                tabIndex={0}
                onClick={() => router.push("/identity-verificcation")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/user-type");
                  }
                }}
                className=" sticky top-2 z-[10000] mx-2 mt-2 mb-1 flex items-center justify-between gap-3 rounded-xl bg-[#3F51B5] px-4 py-3 text-white shadow-md transition-all opacity-70 hover:opacity-95 active:scale-[0.99] cursor-pointer"
                style={{
                  background:
                    "linear-gradient(to right, #3F51B5 61%, #77276C 99%)",
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="flex-shrink-0" aria-hidden>
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-white"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <span className="text-sm font-medium truncate">
                    Verify your identity to unlock this feature
                  </span>
                </div>
                <FaArrowRightLong className="flex-shrink-0 text-white/95 w-4 h-4" />
              </div>
            )}
            {children}
          </main>
          <Modal
            isOpen={openPostModal}
            onClose={() => setOpenModal(false)}
            closeOnOverlayClick={false}
          >
            {!user ? (
              <SignInPageContent onLoginSuccess={() => setOpenModal(false)} />
            ) : (
              <CreatePostContent onClose={() => setOpenModal(false)} />
            )}
          </Modal>
          <Modal
            isOpen={openSwitchModal}
            onClose={() => setOpenSwitchModal(false)}
            style="bg-white rounded-lg p-6 w-full max-w-sm mx-auto relative"
          >
            <SwitchAccountModal loadingSpinLoader={loadingSpinLoader} />
          </Modal>
          <FeedbackModal
            open={openFeedbackModal}
            onClose={() => setOpenFeedbackModal(false)}
          />
          <GlobalPostProcessedToast />
          <GlobalRepostProcessingModal />
          <RightSideBar
            rightSideChats={data}
            sidebarOpen={isRightOpen}
            toggleSidebar={() => {
              setIsRightOpen(false);
              setForceTrending(false);
            }}
            followSuggestions={followSuggestions}
            trendingTopics={trendingTopics}
            trendingPosts={trendingPosts}
            forceTrending={forceTrending}
          />
        </div>
      </div>
    </>
  );
}
