"use client";
import Heading from "@/components/ProfilePlan/Heading";
import { useRouter } from "next/navigation";
import { CiUser } from "react-icons/ci";
import { IoIosArrowForward } from "react-icons/io";
import { IoEyeOffOutline } from "react-icons/io5";
import { PiTrashLight } from "react-icons/pi";

const items = [
  {
    id: 1,
    name: "Activity Log",
    description:
      "Review your posts, comments, likes, and other actions on your account.",
    icon: <CiUser className="w-6 h-6 text-gray-800" />,
    link: "/settings/activity-log",
  },
  {
    id: 2,
    name: "Recycle Bin",
    description:
      "View and restore posts and comments you have recently deleted.",
    icon: <PiTrashLight className="w-6 h-6 text-gray-800" />,
    link: "/settings/recycle-bin",
  },
  {
    id: 3,
    name: "Archive",
    description: "See the posts and stories you've hidden from your profile.",
    icon: <IoEyeOffOutline className="w-6 h-6 text-gray-800" />,
    link: "/settings/archive",
  },
];

const YourActivityPage = () => {
  const router = useRouter();
  return (
    <div className="pt-3 lg:pt-10 px-[4%] text-customTextColor">
      <Heading text="Your activity" buttonText="Go Back" button={true} />
      <div className="w-full bg-white rounded-lg border-b border-[#E0E0E0] divide-y divide-[#E0E0E0] mt-5">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between py-4 px-4 hover:bg-[#FEF6FF] cursor-pointer transition-colors"
            onClick={() => router.push(item.link)}
          >
            <div className="flex items-center gap-3">
              {item.icon}
              <div>
                <p className="text-base font-medium text-[#1E1E1E]">
                  {item.name}
                </p>
                <p className="text-sm text-[#737373]">{item.description}</p>
              </div>
            </div>

            <IoIosArrowForward className="w-5 h-5 text-gray-500" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default YourActivityPage;
