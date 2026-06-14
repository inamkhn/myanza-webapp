"use client";
import Image from "next/image";
import { NewAnzaLogoStable } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { formatProfileData } from "@/utils/profileFormatter";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import MobileMenuModal from "@/components/homeComponents/Sidebar/MobileMenuModal";

export default function MobileHeader({
  onLeftToggle: _onLeftToggle,
  onRightToggle: _onRightToggle,
}: {
  onLeftToggle: () => void;
  onRightToggle: () => void;
}) {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const profile = user?.profile ?? null;
  const { title, image } = formatProfileData(profile);
  const firstLetter = title?.charAt(0).toUpperCase() ?? "A";

  const handleProfileClick = () => {
    if (user) {
      setIsMobileMenuOpen(true);
    } else {
      router.push("/login");
    }
  };

  return (
    <>
      <div className="sticky z-40 flex w-full items-center justify-between bg-white md:hidden py-1">
      {/* Left: logo / home — NewAnzaLogoStable avoids duplicate SVG id collisions with PageLoader etc. (Safari/iOS can hide the logo otherwise) */}
      <button 
        type="button"
        className="shrink-0 touch-manipulation"
        onClick={() => {
          router.push("/");
          window.scrollTo(0, 0);
        }}
        aria-label="Go to home"
      >
        <span className="">
          <NewAnzaLogoStable width={32} height={32} />
        </span>
      </button>

      {/* Right: profile / login icon */}
      <button
        type="button"
        onClick={handleProfileClick}
        className="ml-auto flex shrink-0 items-center -pb-2 justify-center items-center gap-2 rounded-full hover:bg-gray-100 cursor-pointer text-center"
        aria-label={user ? "Open profile" : "Log in"}
      >
        {user ? (
          image ? (
            <Image
              src={image}
              alt={title || "Profile"}
              width={30}
              height={30}
              className="rounded-full"
              unoptimized
            />
          ) : (
            <TextShowOnProfile firstLetter={firstLetter} className="rounded-full border border-white bg-[#3F51B5] w-8 h-8" />
          )
        ) : (
          <Image
            src="/images/defaultProfile.jpg"
            alt="Profile"
            width={20}
            height={20}
            className="rounded-full w-9 h-9"
            unoptimized
          />
        )}
      </button>
      </div>

      <MobileMenuModal
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />
    </>
  );
}
