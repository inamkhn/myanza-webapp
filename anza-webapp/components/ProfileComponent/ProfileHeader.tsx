"use client";

import { useState } from "react";
import { getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import { CompanyProfile, UserProfile } from "@/redux/store/slices/authSlices";
import { PublicUser, PublicCompany } from "@/utils/types";
import ProfileImageModal from "./ProfileImageModal";

type ProfileUnion = UserProfile | CompanyProfile | PublicUser | PublicCompany;

export default function ProfileHeader({
  currentUser,
}: {
  currentUser: ProfileUnion;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Handle different types: PublicCompany has displayName, others have name
  const displayName =
    currentUser?.__typename === "PublicCompany"
      ? (currentUser as PublicCompany).displayName
      : "name" in currentUser && currentUser.name
      ? currentUser.name
      : null;
  const firstLetter = displayName?.charAt(0).toUpperCase();
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Handle profileImage/logo for different types
  const profileImage =
    currentUser?.profileImage ||
    (currentUser?.__typename === "CompanyProfile"
      ? (currentUser as CompanyProfile).logo
      : null);

  const handleProfileImageClick = () => {
    if (profileImage) {
      setIsModalOpen(true);
    }
  };

  return (
    <>
      <div className="relative w-full">
        {currentUser?.coverImage ? (
          <Image
            src={getImageUrl(currentUser?.coverImage)} // Put the banner image in /public folder
            alt="Banner"
            width={1500}
            height={600}
            unoptimized
            className="object-cover w-full h-48 md:h-56"
          />
        ) : (
          <div className="w-full h-48 md:h-56 object-cover bg-[#CDCDCD]"></div>
        )}
        {profileImage ? (
          <div
            className="absolute -bottom-8 md:-bottom-10 left-2 cursor-pointer transition-transform hover:scale-105"
            onClick={handleProfileImageClick}
          >
            <Image
              src={getImageUrl(profileImage)}
              alt="Profile"
              width={100}
              height={100}
              unoptimized
              className="rounded-full border border-white w-16 h-16 md:w-20 md:h-20"
            />
          </div>
        ) : (
          <div className="absolute -bottom-1 md:-bottom-10 left-2 w-10 h-10 md:w-20 md:h-20 ">
            <TextShowOnProfile
              firstLetter={firstLetter ?? "A"}
              width={isMobile ? 16 : 20}
              height={isMobile ? 16 : 20}
              textSize="lg md:xl"
            />
          </div>
        )}
      </div>

      {/* Profile Image Modal */}
      {profileImage && (
        <ProfileImageModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          imageUrl={profileImage}
          alt={`${displayName || "User"}'s profile picture`}
        />
      )}
    </>
  );
}
