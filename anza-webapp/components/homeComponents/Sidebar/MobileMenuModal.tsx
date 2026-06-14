"use client";
import { useEffect, useRef, useState } from "react";
import moment from "moment-timezone";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useMutation } from "@apollo/client/react";
import { LOGOUT_USER } from "@/lib/graphql/apis";
import { clearUser } from "@/redux/store/slices/authSlices";
import client from "@/lib/apollo-client";
import { getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { formatProfileData } from "@/utils/profileFormatter";
import { MdOutlineCalendarMonth } from "react-icons/md";
import {
  VerifiedBadge,
  RegisterCompanyIcon,
  LogoutIcon,
  MenuSavedIcon,
  FeedBackIcon,
  MenuProfileIcon,
} from "@/components/icons";
import {
  HiOutlineCog6Tooth,
  HiOutlineQuestionMarkCircle,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import FeedbackModal from "@/components/common/FeedbackModal";

interface MobileMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileMenuModal({
  isOpen,
  onClose,
}: MobileMenuModalProps) {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const profile = user?.profile;
  const { title, username, image, type } = formatProfileData(profile ?? null);
  const profilePath = username ? `/profile/${username}` : "/profile";
  const [openFeedbackModal, setOpenFeedbackModal] = useState(false);
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Get following and followers count
  const followingCount =
    profile?.__typename === "UserProfile" ? (profile.following ?? 0) : 0;
  const followersCount =
    profile?.__typename === "UserProfile" ? (profile.followers ?? 0) : 0;
  const formattedJoinedTime =
    type === "user" && profile?.__typename === "UserProfile" && profile.createdAt
      ? moment
          .tz(Number(profile.createdAt), userTimezone)
          .format("MMMM YYYY")
      : null;

  const [logoutUser, { loading: logoutLoading }] = useMutation(LOGOUT_USER, {
    onCompleted: async () => {
      localStorage.clear();
      sessionStorage.clear();
      await client.clearStore();
      dispatch(clearUser());
      router.replace("/");
      window.location.reload();
    },
  });

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  // Close on escape key
  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] md:hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black bg-opacity-30"
        style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
        onClick={onClose}
      />

      {/* Sidebar */}
      <div
        ref={modalRef}
        className="absolute right-0 top-0 h-full w-[75%] max-w-[320px] bg-white shadow-2xl transform transition-transform duration-300 ease-in-out"
      >
        <div className="h-full flex flex-col mt-2">
          {/* Header with close button */}

          {/* User Profile Section */}
          {user?.profile && (
            <div className="px-4 py-2 border-b border-gray-200">
              <div className="flex flex-col items-start mb-1 ">
                <div className="flex items-center gap-2">
                {image ? (
                  <Image
                    src={getImageUrl(image)}
                    alt={title}
                    className="w-10 h-10 rounded-full object-cover"
                    width={7}
                    height={7}
                    unoptimized
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#3F51B5] flex items-center justify-center">
                    <TextShowOnProfile
                      firstLetter={title?.charAt(0).toUpperCase() ?? "A"}
                      className="text-white text-2xl font-semibold"
                    />
                  </div>
                )}
                 <div>
                 <div className="text-md font-bold text-[#1C1C1C] mt-1 flex items-center gap-1">
                  {title}
                  {profile?.verifiedBadge && (
                    <span>
                      <VerifiedBadge />
                    </span>
                  )}
                </div>
                <div>
                {username && (
                  <p className="text-gray-500 text-xs">@{username}</p>
                )}
                </div>
                  </div>
                 
                </div>
                <div className="flex gap-4 text-xs mt-3 text-gray-600">
                  <span>
                    <strong className="text-[#1C1C1C]">{followingCount}</strong>{" "}
                    Following
                  </span>
                  <span>
                    <strong className="text-[#1C1C1C]">{followersCount}</strong>{" "}
                    Followers
                  </span>
                </div>
                {profile?.__typename === "UserProfile" &&
                  profile.location &&
                  profile.location !== "" && (
                    <p className="text-btnColor text-xs mt-2 ">
                      {profile.location}
                    </p>
                  )}
                {formattedJoinedTime && (
                  <div className="flex items-center text-xs text-gray-500 mt-1">
                    <span className="flex items-center gap-2">
                      <MdOutlineCalendarMonth />
                      {`Joined ${formattedJoinedTime}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          

          {/* Scrollable middle */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            {/* Menu Items */}
            <div className="p-2">
            <ul className="flex flex-col gap-1">
            <li>
                <Link
                  href={profilePath}
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-2 text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <MenuProfileIcon color="#1C1C1C" width={22} height={22} />
                  <span className="text-sm font-medium">Profile</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/saved"
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-2 text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <MenuSavedIcon color="#1C1C1C" width={22} height={22} />
                  <span className="text-sm font-medium">Saved</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/settings"
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-2 text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <HiOutlineCog6Tooth size={22} className="text-gray-600" />
                  <span className="text-sm font-medium">Settings</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/"
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-2 text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <HiOutlineQuestionMarkCircle
                    size={22}
                    className="text-gray-600"
                  />
                  <span className="text-sm font-medium">Help Centre</span>
                </Link>
              </li>
              <li>
                <Link
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setOpenFeedbackModal(true);
                  }}
                  className="flex items-center gap-3 px-3 py-2 text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <FeedBackIcon />
                  <span className="text-sm font-medium">Feedback</span>
                </Link>
              </li>

              <li className="mt-6">
              {user?.profile && type !== "company" && (
            <div className="px-4 py-1 border-b border-gray-200">
              <h3 className="font-semibold text-md text-[#1C1C1C] mb-1">
                Company Account
              </h3>
              <Link
                href="/company_register"
                onClick={onClose}
                className="flex items-center gap-2 text-[#3F51B5] font-medium text-xs cursor-pointer hover:opacity-80 transition-opacity"
              >
                <RegisterCompanyIcon />
                <span>Create Company account</span>
              </Link>
            </div>
          )}
              </li>
            </ul>

            {/* Company Account Section */}
          
          </div>
          </div>

          {/* Logout (pinned above links/footer) */}
          <div className="flex-shrink-0 px-2 bg-white">
            <button
              onClick={() => {
                logoutUser();
                onClose();
              }}
              disabled={logoutLoading}
              className="flex items-center gap-3 p-3 w-full text-[#1C1C1C] hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            >
              <LogoutIcon />
              <span className="text-sm font-medium">
                {logoutLoading ? "Logging out..." : "Logout"}
              </span>
            </button>
          </div>

          {/* Bottom footer links (pinned to bottom) */}
          <div className="flex-shrink-0 px-4 pb-3">
            <div className="flex items-center justify-center gap-3 text-[11px] text-gray-600">
              <Link
                href="/privacy-policy"
                onClick={onClose}
                className="hover:text-gray-700"
              >
                Privacy Policy
              </Link>
              <Link
                href="/impressum"
                onClick={onClose}
                className="hover:text-gray-700"
              >
                Impressum (Legal)
              </Link>
              <Link
                href="/cookie-policy"
                onClick={onClose}
                className="hover:text-gray-700"
              >
                Cookies
              </Link>
            </div>
            {process.env.NEXT_PUBLIC_VERSION ? (
              <div className="mt-1 text-center text-[10px] text-gray-500">
                {process.env.NEXT_PUBLIC_VERSION}
              </div>
            ) : null}
          </div>

          
        </div>
        <FeedbackModal
          open={openFeedbackModal}
          onClose={() => setOpenFeedbackModal(false)}
        />
      </div>
    </div>
  );
}
