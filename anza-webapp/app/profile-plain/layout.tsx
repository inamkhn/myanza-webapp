"use client";
import { HomeIcon } from "@/components/icons";
import { useRouter } from "next/navigation";

// Custom layout for the pricing page
export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const route = useRouter();
  return (
    <div className="bg-[white] text-black px-[0%] md:px-[4%] py-7">
      <div className=" max-w-[1536px] w-full mx-auto flex flex-col">
        <button onClick={() => route.push("/")} className="cursor-pointer pb-5">
          <HomeIcon />
        </button>{" "}
        <main>{children}</main>
      </div>
    </div>
  );
}
