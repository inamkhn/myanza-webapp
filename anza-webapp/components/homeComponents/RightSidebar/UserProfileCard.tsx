"use client";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { MoreThreeDotIcon, VerifiedBadge } from "@/components/icons";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import UserMenuModal from "./UserMenuModal";
import { useMutation } from "@apollo/client/react";
import { LOGOUT_USER } from "@/lib/graphql/apis";
import client from "@/lib/apollo-client";
import { useDispatch } from "react-redux";
import {
  clearUser,
  CompanyProfile,
  UserProfile,
} from "@/redux/store/slices/authSlices";
import { getImageUrl } from "@/utils/Helper";
import { formatProfileData } from "@/utils/profileFormatter";
import { AuthUser } from "@/redux/store/slices/authSlices";
import { useRouter } from "next/navigation";

const UserProfileCard = ({ userDetails }: { userDetails: AuthUser }) => {
  // AuthUser has profile property
  const profile = userDetails.profile;
  const { title, username, image, type } = formatProfileData(profile);

  const firstLetter = title?.charAt(0).toUpperCase();

  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const dispatch = useDispatch();
  const router = useRouter();

  // Detect outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isMenuOpen]);

  const [logoutUser, { loading }] = useMutation(LOGOUT_USER, {
    onCompleted: async () => {
      localStorage.clear();
      sessionStorage.clear();
      await client.clearStore();
      dispatch(clearUser());
      // Redirect to home page after logout
      router.push("/");
      window.location.reload();
    },
  });

  return (
    <div className="relative w-full h-12 flex items-center gap-3 p-2 rounded-full border border-[#C6C6C6] ">
      {/* Avatar */}
      {image ? (
        <Image
          src={getImageUrl(image) || "/images/defaultProfile.jpg"}
          alt="avatar"
          className="w-10 h-10 rounded-full"
          width={40}
          height={40}
          unoptimized
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (target.src !== "/images/defaultProfile.jpg") {
              target.src = "/images/defaultProfile.jpg";
            }
          }}
        />
      ) : (
        <TextShowOnProfile firstLetter={firstLetter ?? "A"} />
      )}

      {/* Info */}
      <div className="overflow-hidden max-w-[150px] md:max-w-full flex-1 min-w-0">
        <p className="font-medium text-[#1C1C1C] flex items-center gap-1 text-[12px] md:text-sm truncate">
          <span className="truncate">{title}</span>
          {profile.verifiedBadge && <span className="flex-shrink-0"><VerifiedBadge /></span>}
        </p>
        <p className="text-gray-500 text-[12px] md:text-sm truncate">
          {username?.includes("@") ? username : `@${username}`}
        </p>
      </div>

      {/* Menu toggle */}
      <div
        className="ml-auto cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          setIsMenuOpen(!isMenuOpen);
        }}
      >
        <MoreThreeDotIcon />
      </div>

      {isMenuOpen && (
        <div ref={modalRef} className="absolute top-8 right-0">
          <UserMenuModal
            username={username ?? ""}
            onLogout={() => {
              logoutUser();
            }}
            onClose={() => setIsMenuOpen(false)}
          />
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 rounded-full text-sm">
          Logging out...
        </div>
      )}
    </div>
  );
};

export default UserProfileCard;
