"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";

interface CommonErrorProps {
  title?: string;
  message?: string;
  showBackButton?: boolean;
  onRetry?: () => void;
}

export default function CommonError({
  title = "Something went wrong",
  message = "The content you’re looking for may have been removed or is unavailable.",
  showBackButton = true,
  onRetry,
}: CommonErrorProps) {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center h-full px-4 text-center w-full">
      {/* Icon */}
      <div className="w-32 mb-4 z-50 flex items-center justify-center ">
        <Image
          src="/Isolation_Mode.png"
          alt="error"
          width={100}
          height={100}
          unoptimized
        />
      </div>

      {/* Title */}
      <h2 className="text-lg font-semibold text-gray-900 mb-1">{title}</h2>

      {/* Message */}
      <p className="text-sm text-gray-600 max-w-xs mb-6">{message}</p>

      {/* Actions */}
      <div className="flex gap-3">
        {showBackButton && (
          <button
            onClick={() => router.back()}
            className="px-4 py-2 rounded-full bg-[#3F51B5] text-white text-sm font-medium hover:bg-blue-700"
          >
            Go Back
          </button>
        )}

        {onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 rounded-full border border-gray-300 text-gray-700 text-sm hover:bg-gray-100"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
