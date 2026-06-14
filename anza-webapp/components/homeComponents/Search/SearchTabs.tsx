// File: components/Search/SearchTabs.tsx
"use client";

interface SearchTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = ["All", "People", "Post", "Topics"];

export default function SearchTabs({
  activeTab,
  onTabChange,
}: SearchTabsProps) {
  return (
    <div className="flex sticky top-0 bg-white z-10 gap-4 border-b border-gray-200 mb-4 w-full justify-between py-2 px-1">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => onTabChange(tab)}
          className={`font-semibold text-md  ${
            activeTab === tab
              ? "border-b-2 border-btnColor text-btnColor "
              : "text-[#AAAAAA]"
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
