"use client";

import { useEffect, useState, Suspense } from "react";
import BetaNoticeModal from "@/components/common/BetaNoticeModal";
import CookieConsentBanner from "@/components/common/CookieConsentBanner";
import { useSearchParams } from "next/navigation";
import LoginModal from "@/components/common/LoginModal";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import NewDeviceReviewModal from "@/components/auth/NewDeviceReviewModal";
import ExternalShareModal from "@/components/share/ExternalShareModal";

const STORAGE_KEY = "beta_notice_seen";
const DEACTIVATE_TOKEN_KEY = "deactivate_token";
const DELETE_PERMANENTLY_KEY = "delete_permanently";

function ClientLayoutContent({ children }: { children: React.ReactNode }) {
  const [showBetaNotice, setShowBetaNotice] = useState(false);
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const deletePermanently = searchParams.get("deletePermanently");
  const [showLoginModal, setShowLoginModal] = useState(false);
  const user = useSelector((state: RootState) => state.auth.user);
  const [newDeviceToken, setNewDeviceToken] = useState<string>("");
  const [openNewDeviceModal, setOpenNewDeviceModal] = useState(false);
  const [openExternalShareTest, setOpenExternalShareTest] = useState(false);
  const [externalShareUrl, setExternalShareUrl] = useState<string>("");
  const [externalShareText, setExternalShareText] = useState<string>("");

  useEffect(() => {
    const hasSeen = localStorage.getItem(STORAGE_KEY);

    if (!hasSeen) {
      setShowBetaNotice(true);
    }
  }, []);

  useEffect(() => {
    const onOpenShare = (e: Event) => {
      const detail = (e as CustomEvent)?.detail as
        | { url?: string; text?: string }
        | undefined;
      const url = typeof detail?.url === "string" ? detail.url : "";
      const text = typeof detail?.text === "string" ? detail.text : "";
      setExternalShareUrl(url);
      setExternalShareText(text);
      setOpenExternalShareTest(true);
    };
    window.addEventListener("OPEN_EXTERNAL_SHARE_MODAL", onOpenShare as any);
    return () =>
      window.removeEventListener("OPEN_EXTERNAL_SHARE_MODAL", onOpenShare as any);
  }, []);

  useEffect(() => {
    const isMobile =
      typeof window !== "undefined" &&
      (window.innerWidth < 768 ||
        /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        ));
    if (!isMobile) return;

    const lockOrientation = () => {
      try {
        const orientation = (screen as { orientation?: { lock?: (mode: string) => Promise<void> } }).orientation;
        if (orientation?.lock) {
          orientation.lock("portrait").catch(() => {});
        }
      } catch {
      }
    };

    lockOrientation();
    window.addEventListener("resize", lockOrientation);
    return () => window.removeEventListener("resize", lockOrientation);
  }, []);

  useEffect(() => {
    // If user has profile data, they are logged in
    if (user?.profile) {
      // User is logged in - close modal and clear saved token if exists
      setShowLoginModal(false);
      if (token) {
        localStorage.removeItem(DEACTIVATE_TOKEN_KEY);
      }
    } else if (token && !user?.profile) {
      // Token exists but user is not logged in - show login modal
      localStorage.setItem(DEACTIVATE_TOKEN_KEY, token);
      localStorage.setItem(
        DELETE_PERMANENTLY_KEY,
        deletePermanently === "true" ? "true" : "false"
      );
      setShowLoginModal(true);
    } else if (!token) {
      // No token - ensure modal is closed
      setShowLoginModal(false);
    }
  }, [token, user, deletePermanently]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data: any = (event as any)?.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "OPEN_NEW_DEVICE_REVIEW" && typeof data.trustToken === "string") {
        setNewDeviceToken(data.trustToken);
        setOpenNewDeviceModal(true);
      }
    };

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onMessage);
      return () => navigator.serviceWorker.removeEventListener("message", onMessage);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setShowBetaNotice(false);
  };

  return (
    <>
      <CookieConsentBanner />
      {showBetaNotice && <BetaNoticeModal onClose={handleClose} />}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
      <NewDeviceReviewModal
        open={openNewDeviceModal}
        token={newDeviceToken}
        username={user?.profile?.username ?? ""}
        onClose={() => {
          setOpenNewDeviceModal(false);
          setNewDeviceToken("");
        }}
      />
      <ExternalShareModal
        open={openExternalShareTest}
        shareUrl={externalShareUrl}
        shareText={externalShareText}
        onClose={() => setOpenExternalShareTest(false)}
      />
      {children}
    </>
  );
}

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={children}>
      <ClientLayoutContent>{children}</ClientLayoutContent>
    </Suspense>
  );
}
