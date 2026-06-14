import { CompanyProfile as ReduxCompanyProfile, UserCompanyItem, UserProfile } from "@/redux/store/slices/authSlices";
import { getImageUrl } from "@/utils/Helper";
import { UsersProfile, CompanyProfile as TypesCompanyProfile } from "@/utils/types";

export const formatProfileData = (
  profile: UserProfile | UsersProfile | ReduxCompanyProfile | TypesCompanyProfile | UserCompanyItem | null
) => {
  if (!profile) {
    return {
      title: "",
      username: "",
      image: null,
      type: "unknown" as const,
      verifiedBadge: false,
      status: null,
    };
  }

  const isUser = "username" in profile && profile.__typename === "UserProfile";
  const isCompanyFull =
    "__typename" in profile && profile.__typename === "CompanyProfile";
  const isCompanyItem = !isUser && !isCompanyFull; // company in list

  const title = profile.name ?? "";

  const username = isUser
    ? profile.username
    : isCompanyFull
    ? profile.displayName
    : (profile as UserCompanyItem).displayName;

  const image = isUser
    ? profile.profileImage
      ? getImageUrl(profile.profileImage)
      : null
    : "logo" in profile && profile.logo
    ? getImageUrl(profile.logo)
    : null;

  const verified = isUser
    ? profile.verifiedBadge
    : isCompanyFull
    ? profile.verifiedBadge
    : (profile as UserCompanyItem).verifiedBadge;

  // ✅ Status logic
  const status = isCompanyFull
    ? profile.status
    : isCompanyItem
    ? (profile as UserCompanyItem).status
    : null;

  return {
    title,
    username,
    image,
    type: isUser ? "user" : "company",
    verified,
    status, // ⬅️ added here
  };
};

