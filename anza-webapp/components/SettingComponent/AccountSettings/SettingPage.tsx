"use client";

import {
  KeyIcon,
  ProfileIcon,
  RemoveHeartIcon,
  RightArrowIcon,
} from "@/components/icons";
import { useRouter } from "next/navigation";

const settings = [
  {
    icon: <ProfileIcon />,
    title: "Account information",
    link: "/settings/account",
    description:
      "See your account information like your phone number and email address",
  },
  {
    icon: <KeyIcon />,
    title: "Change your password",
    link: "/settings/password",
    description: "Change your password at anytime.",
  },
  {
    icon: <RemoveHeartIcon />,
    title: "Deactivate your account",
    link: "/settings/deactivate",
    description: "Find out how you can deactivate your account.",
  },
];

export default function YourAccountComp() {
  const router = useRouter();
  return (
    <div className="pt-3 lg:pt-8 w-full">
      {settings.map((setting, index) => (
        <div
          key={index}
          className="flex items-start justify-between gap-4 py-4 border-b border-[#C6C6C6] cursor-pointer"
          onClick={() => router.push(setting.link)}
        >
          <div>{setting.icon}</div>
          <div className="w-full">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">{setting.title}</h2>
              <span>
                <RightArrowIcon />
              </span>
            </div>
            <p className="text-[12px] lg:text-sm text-[#8E8E8E]">
              {setting.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
