"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Heading from "@/components/ProfilePlan/Heading";
import {
  FaRegThumbsUp,
  FaRegImage,
  FaUserPlus,
  FaPlus,
} from "react-icons/fa";
import { TbMessageDots } from "react-icons/tb";
import { RiRepeat2Line } from "react-icons/ri";
import { FiEdit2, FiCamera } from "react-icons/fi";
import { HiHandRaised } from "react-icons/hi2";

type ActivityTab = "All" | "Posts" | "Comments" | "Likes" | "Reposts";

type ActivityType =
  | "applauded"
  | "commented"
  | "reposted"
  | "started_following"
  | "created_post"
  | "liked"
  | "added_photos"
  | "edited"
  | "updated_profile_picture";

type ActivityItem = {
  id: string;
  type: ActivityType;
  dateKey: string; // "2026-02-20"
  dateLabel: string; // "Friday, February 20, 2026"
  description: string; // e.g. "You applauded **Emma Wilson's update**"
  boldParts: string[]; // names/entities to bold
  timeAgo: string; // "4h", "5h"
  snippet?: string; // content preview
  profileImageUrl?: string; // for profile picture update
};

const TABS: ActivityTab[] = ["All", "Posts", "Comments", "Likes", "Reposts"];

// Mock data grouped by date
const MOCK_ACTIVITIES: ActivityItem[] = [
  {
    id: "1",
    type: "applauded",
    dateKey: "2026-02-20",
    dateLabel: "Friday, February 20, 2026",
    description: "You applauded Emma Wilson's update",
    boldParts: ["Emma Wilson's update"],
    timeAgo: "4h",
    snippet:
      "Just finished an amazing hiking trip in Yosemite! The views were absolutely breathtaking.",
  },
  {
    id: "2",
    type: "commented",
    dateKey: "2026-02-20",
    dateLabel: "Friday, February 20, 2026",
    description: "You commented on John Doe's post",
    boldParts: ["John Doe's post"],
    timeAgo: "5h",
    snippet: "Great shot! Would love to visit someday.",
  },
  {
    id: "3",
    type: "reposted",
    dateKey: "2026-02-20",
    dateLabel: "Friday, February 20, 2026",
    description: "You reposted Sarah Smith's post",
    boldParts: ["Sarah Smith's post"],
    timeAgo: "6h",
    snippet: "Check out this new feature release.",
  },
  {
    id: "4",
    type: "started_following",
    dateKey: "2026-02-20",
    dateLabel: "Friday, February 20, 2026",
    description: "You started following Alex Johnson",
    boldParts: ["Alex Johnson"],
    timeAgo: "7h",
  },
  {
    id: "5",
    type: "created_post",
    dateKey: "2026-02-20",
    dateLabel: "Friday, February 20, 2026",
    description: "You created a new post",
    boldParts: [],
    timeAgo: "8h",
    snippet: "Sharing some thoughts on the latest updates...",
  },
  {
    id: "6",
    type: "liked",
    dateKey: "2026-01-05",
    dateLabel: "Friday, January 05, 2026",
    description: "You liked Mike Brown's post",
    boldParts: ["Mike Brown's post"],
    timeAgo: "2d",
    snippet: "Another great day at the office.",
  },
  {
    id: "7",
    type: "added_photos",
    dateKey: "2026-01-05",
    dateLabel: "Friday, January 05, 2026",
    description: "You added photos to your post",
    boldParts: [],
    timeAgo: "3d",
  },
  {
    id: "8",
    type: "edited",
    dateKey: "2025-12-05",
    dateLabel: "Friday, December 05, 2025",
    description: "You edited your post",
    boldParts: [],
    timeAgo: "1w",
    snippet: "Updated with the correct information.",
  },
  {
    id: "9",
    type: "updated_profile_picture",
    dateKey: "2025-12-05",
    dateLabel: "Friday, December 05, 2025",
    description: "You updated your profile picture",
    boldParts: [],
    timeAgo: "2w",
    profileImageUrl: "/icons/Profile-Photo.png",
  },
];

function getIconForType(type: ActivityType) {
  const iconClass = "w-5 h-5 text-[#3F51B5]";
  switch (type) {
    case "applauded":
      return <HiHandRaised className={iconClass} />;
    case "commented":
      return <TbMessageDots className={iconClass} />;
    case "reposted":
      return <RiRepeat2Line className={iconClass} />;
    case "started_following":
      return <FaUserPlus className={iconClass} />;
    case "created_post":
      return <FaPlus className={iconClass} />;
    case "liked":
      return <FaRegThumbsUp className={iconClass} />;
    case "added_photos":
      return <FaRegImage className={iconClass} />;
    case "edited":
      return <FiEdit2 className={iconClass} />;
    case "updated_profile_picture":
      return <FiCamera className={iconClass} />;
    default:
      return <FaPlus className={iconClass} />;
  }
}

function renderDescription(text: string, boldParts: string[]) {
  if (boldParts.length === 0) return <>{text}</>;
  let remaining = text;
  const parts: React.ReactNode[] = [];
  boldParts.forEach((bold) => {
    const idx = remaining.indexOf(bold);
    if (idx === -1) return;
    parts.push(remaining.slice(0, idx));
    parts.push(
      <strong key={bold} className="font-semibold text-[#1C1C1C]">
        {bold}
      </strong>,
    );
    remaining = remaining.slice(idx + bold.length);
  });
  if (remaining) parts.push(remaining);
  return <>{parts}</>;
}

export default function YourActivityComponent() {
  const [activeTab, setActiveTab] = useState<ActivityTab>("All");

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ActivityItem[]>();
    MOCK_ACTIVITIES.forEach((item) => {
      const list = map.get(item.dateKey) ?? [];
      list.push(item);
      map.set(item.dateKey, list);
    });
    // Sort so newest date first
    return Array.from(map.entries()).sort(
      (a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime(),
    );
  }, []);

  return (
    <div className="flex flex-col h-full max-h-[100vh] text-[#1C1C1C] overflow-hidden">
      <div className="flex-shrink-0 px-1">
        <Heading text="Activity Log" buttonText="Go Back" button />

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mt-4 mb-4">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition ${
                activeTab === tab
                  ? "bg-[#3F51B5] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Activity list — only this section scrolls */}
      <div className="flex-1 min-h-0 max-h-[calc(100vh-220px)] overflow-y-auto scrollbar-hidden px-1">
        <div className="space-y-6 pb-6">
          {groupedByDate.map(([dateKey, items]) => (
            <div key={dateKey}>
              <h2 className="text-sm font-semibold text-gray-500 mb-3 sticky top-0 bg-white py-1 z-10">
                {items[0]?.dateLabel ?? dateKey}
              </h2>
              <div className="space-y-4">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 p-0"
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#EEF1FF] flex items-center justify-center">
                      {getIconForType(item.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#1C1C1C]">
                        {renderDescription(
                          item.description,
                          item.boldParts,
                        )}{" "}
                        <span className="text-gray-400 text-xs ml-1">
                          {item.timeAgo}
                        </span>
                      </p>
                      {item.snippet && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {item.snippet}
                        </p>
                      )}
                      {item.profileImageUrl && (
                        <div className="mt-2">
                          <div className="relative w-10 h-10 rounded-full overflow-hidden bg-gray-100">
                            <Image
                              src={item.profileImageUrl}
                              alt="Profile"
                              fill
                              className="object-cover"
                              unoptimized
                              sizes="40px"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
