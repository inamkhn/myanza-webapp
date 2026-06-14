import Button from "../button";
import { useRouter } from "next/navigation";

export default function ProfileNotAvailable() {
  const router = useRouter();

  return (
    <div className="bg-white min-h-screen flex flex-col">
      {/* Placeholder banner */}
      <div className="w-full h-32 md:h-48 bg-gray-200" />
      {/* Placeholder avatar */}
      <div className="flex justify-start ml-2 -mt-12 md:-mt-16 relative z-10">
        <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gray-200 border-4 border-white flex items-center justify-center">
          <svg
            className="w-12 h-12 md:w-16 md:h-16 text-gray-400"
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
        </div>
      </div>
      {/* Message */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 text-center">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Account Not Available
        </h1>
        <p className="text-gray-500 text-sm md:text-base mb-6 max-w-md">
          This account isn&apos;t available. It may have been removed or you may
          not have permission to view it.
        </p>
        <Button
          type="button"
          onClick={() => router.back()}
          className="rounded-full bg-[#3F51B5] text-white px-6 py-2.5 text-sm font-medium hover:bg-[#3f51b5ed] transition"
        >
          Go Back
        </Button>
      </div>
    </div>
  );
}
