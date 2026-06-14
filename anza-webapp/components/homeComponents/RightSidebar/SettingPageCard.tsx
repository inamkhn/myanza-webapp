"use client";
import { useState } from "react";
import { RightArrowIcon } from "@/components/icons";
import { usePathname, useRouter } from "next/navigation";

const settingText = [
  {
    name: "Your account",
    icon: <RightArrowIcon />,
    link: "/settings/account",
  },
  {
    name: "Privacy & Safety",
    icon: <RightArrowIcon />,
    link: "/settings/privacy-safety",
  },
  {
    name: "Verified",
    icon: <RightArrowIcon />,
    link: "/settings/verified",
  },
  {
    name: "Notifications",
    icon: <RightArrowIcon />,
    link: "/settings/notifications",
  },
  {
    name: "Your activity",
    icon: <RightArrowIcon />,
    link: "/settings/your-activity",
  },
];

const SettingPageCard = ({ onClick }: { onClick: () => void }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const handleClick = (item: any) => {
    if (item.subMenu) {
      setOpenMenu((prev) => (prev === item.name ? null : item.name));
    } else {
      router.push(item.link);
      onClick();
    }
  };

  const handleSubClick = (link: string) => {
    router.push(link);
  };

  return (
    <div className="py-8">
      {settingText.map((item, index) => {
        const isActive = pathname.includes(item.link);
        return (
          <div key={index} className="py-1">
            {/* Main menu item */}
            <div
              className={`flex items-center px-4 rounded-2xl justify-between py-4 cursor-pointer transition-colors ${
                isActive
                  ? "bg-[#FEF6FF]"
                  : "border-b border-[#E1E1E1] hover:bg-gray-50"
              }`}
              onClick={() => handleClick(item)}
            >
              <p className="text-[17px] font-medium text-[#1C1C1C]">{item.name}</p>
              <div className="text-lg text-[#1C1C1C]">{item.icon}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default SettingPageCard;
