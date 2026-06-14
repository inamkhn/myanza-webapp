"use client";

import { useEffect } from "react";
import { getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import { RxCross2 } from "react-icons/rx";

interface ProfileImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  alt?: string;
}

export default function ProfileImageModal({
  isOpen,
  onClose,
  imageUrl,
  alt = "Profile image",
}: ProfileImageModalProps) {
  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Handle keyboard navigation (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center"
      onClick={onClose}
    >
      {/* Close Button */}
      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={onClose}
          className="hover:bg-white/20 p-2 rounded-full transition-colors"
          aria-label="Close profile image"
        >
          <RxCross2 className="text-white" size={24} />
        </button>
      </div>

      {/* Main Content */}
      <div
        className="relative w-full h-full flex items-center justify-center px-4 py-20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Profile Image */}
        <div className="relative flex items-center justify-center max-w-md max-h-[70vh]">
          <Image
            src={getImageUrl(imageUrl)}
            alt={alt}
            width={800}
            height={800}
            className="object-contain max-h-full max-w-full rounded-full"
            unoptimized
          />
        </div>
      </div>
    </div>
  );
}
