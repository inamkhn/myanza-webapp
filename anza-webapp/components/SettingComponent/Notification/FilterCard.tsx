"use client";
import { RightArrowIcon } from "@/components/icons";
import { useRouter } from "next/navigation";

const FilterCard = () => {
  const router = useRouter();
  return (
    <div className="pt-8 w-full">
      <div className="border-b border-[#C6C6C6] pb-4">
        <div className="flex items-center justify-between">
          <h1 className="font-medium">Quality filters</h1>
          <input type="checkbox" />
        </div>
        <p className="text-[#8E8E8E] text-sm">
          Choose to filter out content such as duplicate or automated posts.
          This doesn’t apply to notifications from accounts you follow or have
          interacted with recently.
          <span className="text-btnColor pl-1">Learn more</span>
        </p>
      </div>
      <div
        className="flex items-start justify-between gap-4 py-4 border-b border-[#C6C6C6] cursor-pointer"
        onClick={() => router.push("/settings/notifications/advanced_filters")}
      >
        <div className="w-full">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Muted notifications</h2>
            <span>
              <RightArrowIcon />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FilterCard;
