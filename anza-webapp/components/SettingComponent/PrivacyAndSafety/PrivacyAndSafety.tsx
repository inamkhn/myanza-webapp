"use client";
import Heading from "@/components/ProfilePlan/Heading";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IoMdLock } from "react-icons/io";
import { BlockedAccountsIcon, RightArrowIcon } from "@/components/icons";
import { useMutation } from "@apollo/client/react";
import { USER_PROFILE_VISIBILITY_MUTATION } from "@/lib/graphql/apis";

type ProfileVisibility = "PUBLIC" | "PRIVATE";
interface SetProfileVisibilityResponse {
  setProfileVisibility: {
    visibility: ProfileVisibility;
  };
}
interface SetProfileVisibilityVariables {
  visibility: ProfileVisibility;
}

const PrivacyAndSafetyPage = ({
  blockedEntitiesCount,
}: {
  blockedEntitiesCount: number;
}) => {
  const router = useRouter();
  const [isPrivate, setIsPrivate] = useState(false);

  const [setProfileVisibility] = useMutation<
    SetProfileVisibilityResponse,
    SetProfileVisibilityVariables
  >(USER_PROFILE_VISIBILITY_MUTATION);

  const handleProfileVisibility = async () => {
    const nextPrivate = !isPrivate;
    try {
      await setProfileVisibility({
        variables: {
          visibility: nextPrivate
            ? ("PRIVATE" as ProfileVisibility)
            : ("PUBLIC" as ProfileVisibility),
        },
      });
      setIsPrivate(nextPrivate);
    } catch (error) {
      console.error("Profile visibility error:", error);
    }
  };
  return (
    <div>
      <Heading text="Privacy & Safety" />

      {/* Account Privacy Section */}
      <div className="space-y-2 mt-6">
        <h2 className="text-lg font-semibold text-gray-800">Account Privacy</h2>

        <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <IoMdLock />

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Private account
              </h3>
              <p className="mt-1 text-sm text-gray-500 max-w-md">
                When your account is private, only people you approve can see
                your posts and media.
              </p>
            </div>
          </div>

          {/* Toggle */}
          <button
            onClick={handleProfileVisibility}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
              isPrivate ? "bg-btnColor" : "bg-gray-300"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                isPrivate ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Safety Section */}
      <div className="space-y-1 mt-6">
        <h2 className="text-lg font-semibold text-gray-800">Safety</h2>

        <div className="  border-b border-gray-200 bg-white">
          <button
            onClick={() => router.push("/settings/block")}
            className="flex w-full items-center justify-between p-6 hover:bg-gray-50 transition cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <BlockedAccountsIcon />

              <div className="text-left">
                <h3 className="text-base font-semibold text-gray-900">
                  Blocked Accounts
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Manage accounts you have blocked from interacting with you.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-md bg-gray-100 px-2 py-1 text-sm font-medium text-gray-700">
                {blockedEntitiesCount}
              </span>
              <RightArrowIcon />
            </div>
          </button>

          <div className="border-t border-gray-200" />
        </div>
      </div>
    </div>
  );
};

export default PrivacyAndSafetyPage;
