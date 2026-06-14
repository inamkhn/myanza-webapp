"use client";
import {
  FilterIcon,
  PreferencesIcon,
  RightArrowIcon,
} from "@/components/icons";
import Heading from "@/components/ProfilePlan/Heading";
import { useRouter } from "next/navigation";

const notificationSettings = [
  {
    icon: <FilterIcon />,
    title: "Filter",
    link: "/settings/notifications/filters",
    description:
      "Choose the notifications that you'd like to see - and those you don't.",
  },
  {
    icon: <PreferencesIcon />,
    title: "Preferences",
    link: "/settings/notifications/preferences",
    description: "Select your preferences by notification type.",
  },
];

const NotificationsPage = () => {
  const router = useRouter();
  return (
    <div>
      <Heading text="Notifications" />
      <p className="text-[#8E8E8E] text-sm">
        Select the kinds of notifications you get about your activities,
        interests, and recommendations.
      </p>
      <div className="pt-8 w-full">
        {notificationSettings.map((setting, index) => (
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
              <p className="text-sm text-[#8E8E8E]">{setting.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default NotificationsPage;
