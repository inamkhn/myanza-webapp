"use client";
import ExperiencePlans from "@/components/SettingComponent/Verified/ExperiencePlane";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import VerifiedUserPage from "@/components/SettingComponent/Verified/VerifiedUserPage";
import Heading from "@/components/ProfilePlan/Heading";

export default function Verified() {
  const user = useSelector((state: RootState) => state.auth.user);
  return (
    <div className="md:pt-10 pt-5">
      <div>
        <Heading
          text="Settings"
          className="text-black flex items-center px-4 justify-start text-lg  font-semibold"
        />
      </div>
      {user?.profile?.verifiedBadge ? (
        <VerifiedUserPage />
      ) : (
        <ExperiencePlans />
      )}
    </div>
  );
}
