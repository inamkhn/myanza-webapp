"use client";
import { LuRefreshCw } from "react-icons/lu";
import Image from "next/image";
import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import { getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import {
  CompanyProfile,
  UserCompanyItem,
  UserProfile,
} from "@/redux/store/slices/authSlices";

interface SwitchAccountModalProps {
  loadingSpinLoader: boolean;
}

const SwitchAccountModal = ({ loadingSpinLoader }: SwitchAccountModalProps) => {
  const user = useSelector((state: RootState) => state.auth.user);
  // Profile can be UserProfile or CompanyProfile at runtime when switched
  const profile = user?.profile as UserProfile | CompanyProfile | undefined;

  // Narrowing
  const isUser = profile?.__typename === "UserProfile";
  const isCompany = profile?.__typename === "CompanyProfile";

  // Target company (either company list item or full company profile)
  // If UserProfile, get first company from companies array
  // If CompanyProfile, the profile itself is the company
  const targetCompany: UserCompanyItem | CompanyProfile | null = isUser
    ? ((profile as UserProfile)?.companies?.[0] ?? null)
    : isCompany
      ? (profile as CompanyProfile)
      : null;

  const companyLogo =
    targetCompany && "logo" in targetCompany ? targetCompany.logo : null;

  const companyName =
    targetCompany && "name" in targetCompany ? targetCompany.name : "";

  return (
    <div className="flex flex-col items-center gap-5 justify-center">
      <div className="flex items-center justify-center gap-4">
        {/* Current profile avatar */}
        <div className="flex-shrink-0">
          {(() => {
            const profileImage = isUser
              ? (profile as UserProfile)?.profileImage
              : (profile as CompanyProfile)?.profileImage;
            const logo = isCompany ? (profile as CompanyProfile)?.logo : null;
            const imageUrl = profileImage || logo;

            return imageUrl ? (
              <Image
                src={getImageUrl(imageUrl)}
                alt="User Avatar"
                width={50}
                height={50}
                className="w-14 h-14 rounded-full"
                unoptimized
              />
            ) : (
              <TextShowOnProfile
                firstLetter={profile?.name?.charAt(0).toUpperCase() ?? "A"}
                width={14}
                height={14}
              />
            );
          })()}
        </div>

        <LuRefreshCw
          className={`text-[#3F51B5] ${
            loadingSpinLoader ? "animate-spin" : ""
          }`}
          size={30}
        />

        {/* Target company avatar */}
        <div className="flex-shrink-0">
          {companyLogo ? (
            <Image
              src={getImageUrl(companyLogo)}
              alt="Company Avatar"
              width={50}
              height={50}
              className="w-14 h-14 rounded-full"
              unoptimized
            />
          ) : (
            <TextShowOnProfile
              firstLetter={companyName.charAt(0).toUpperCase() ?? "A"}
              width={14}
              height={14}
            />
          )}
        </div>
      </div>

      <h1 className="text-black font-semibold text-lg">
        Switching to Company Account
      </h1>
    </div>
  );
};

export default SwitchAccountModal;
