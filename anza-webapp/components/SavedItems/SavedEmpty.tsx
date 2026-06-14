import { useRouter } from "next/navigation";
import { EmptySavedIcon } from "../icons";

export default function SavedEmpty() {
  const router = useRouter();
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return (
    <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4 gap-4">
      <EmptySavedIcon
        width={isMobile ? 80 : 134}
        height={isMobile ? 80 : 134}
      />
      <h1 className="text-md md:text-2xl font-bold text-[#3F51B5]">
        No Saved Items Yet
      </h1>
      <button
        onClick={() => router.push("/")}
        className="bg-[#3F51B5] text-white px-4 md:px-8 py-2 text-sm md:text-base rounded-full cursor-pointer"
      >
        Explore posts
      </button>
    </div>
  );
}
