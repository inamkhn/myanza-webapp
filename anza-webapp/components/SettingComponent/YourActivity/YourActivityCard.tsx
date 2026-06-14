import { CustomButton } from "@/components/button";
import { MoreThreeDotIcon } from "@/components/icons";
import Image from "next/image";

const YourActivityCard = () => {
  return (
    <div className="pt-8">
      <h1 className="text-xl font-bold text-customTextColor">28 May 2025</h1>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-center justify-between ">
          <div className="flex items-center py-4 gap-2">
            <div className="rounded-full">
              <Image
                src={"/icons/Profile-Photo.png"}
                alt={"Icon"}
                className="w-10 h-10 rounded-full"
                width={1000}
                height={1000}
                unoptimized
              />
            </div>
            <p className="text-base font-semibold text-customTextColor flex items-center gap-1">
              Bradley Ortiz
              <span className="font-semibold text-[#8E8E8E]">
                reacted to
              </span>{" "}
              <p className="text-sm font-semibold text-customTextColor">
                {" "}
                Eleanor Pena
                <span className="font-semibold text-[#8E8E8E] ml-1">post</span>
              </p>
            </p>
            <p className="text-sm text-[#8E8E8E] ">•</p>
            <p className="text-sm text-[#8E8E8E]">10:00</p>
          </div>
          <div className="w-28 h-8 flex items-center gap-3">
            <CustomButton className="w-full h-8 items-center">
              View
            </CustomButton>
            <div className="w-8 h-8">
              <MoreThreeDotIcon />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default YourActivityCard;
