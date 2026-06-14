"use client";

import { CrossIcon } from "@/components/icons";
import { getImageUrl } from "@/utils/Helper";
import { useState, useEffect, useRef } from "react";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";

type MediaImage = {
  id: string;
  largeUrl: string;
  mediumUrl: string;
  smallUrl: string;
  extraCount?: number;
};

interface MediaGalleryModalProps {
  images: MediaImage[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

export default function MediaGalleryModal({
  images,
  initialIndex,
  isOpen,
  onClose,
}: MediaGalleryModalProps) {
  const [modalIndex, setModalIndex] = useState(initialIndex);
  const thumbnailRef = useRef<HTMLDivElement>(null);

  // Update modal index when initialIndex or images change
  useEffect(() => {
    if (isOpen && images && images.length > 0) {
      // Ensure index is within bounds
      const safeIndex = Math.min(initialIndex, images.length - 1);
      setModalIndex(Math.max(0, safeIndex));
    }
  }, [initialIndex, isOpen, images]);

  const handlePrevious = () => {
    setModalIndex((prev) => {
      if (!images || images.length === 0) return 0;
      return prev === 0 ? images.length - 1 : prev - 1;
    });
  };

  const handleNext = () => {
    setModalIndex((prev) => {
      if (!images || images.length === 0) return 0;
      return prev === images.length - 1 ? 0 : prev + 1;
    });
  };

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setModalIndex((prev) => {
          if (!images || images.length === 0) return 0;
          return prev === 0 ? images.length - 1 : prev - 1;
        });
      } else if (e.key === "ArrowRight") {
        setModalIndex((prev) => {
          if (!images || images.length === 0) return 0;
          return prev === images.length - 1 ? 0 : prev + 1;
        });
      } else if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [isOpen, images.length, onClose]);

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

  // Auto-scroll thumbnail to center when modalIndex changes
  useEffect(() => {
    if (thumbnailRef.current && images.length > 1) {
      const thumbnailContainer = thumbnailRef.current;
      const activeThumbnail = thumbnailContainer.children[modalIndex] as HTMLElement;
      
      if (activeThumbnail) {
        const containerWidth = thumbnailContainer.offsetWidth;
        const thumbnailWidth = activeThumbnail.offsetWidth;
        const thumbnailLeft = activeThumbnail.offsetLeft;
        const scrollPosition = thumbnailLeft - (containerWidth / 2) + (thumbnailWidth / 2);
        
        thumbnailContainer.scrollTo({
          left: scrollPosition,
          behavior: 'smooth'
        });
      }
    }
  }, [modalIndex, images.length]);

  // Don't render if modal is closed or no images
  if (!isOpen) return null;

  // Don't render if images array is empty or invalid
  if (!images || images.length === 0) return null;

  // Ensure modalIndex is within bounds
  const safeIndex = Math.min(Math.max(0, modalIndex), images.length - 1);
  const currentImage = images[safeIndex];

  // Double check that currentImage exists
  if (!currentImage) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.8)" }}
      onClick={onClose}
    >
      {/* Close Button */}
      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={onClose}
          className="hover:bg-white/60 p-2 rounded-full transition-colors"
          aria-label="Close gallery"
        >
          <CrossIcon fill="white" color="white" />
        </button>
      </div>

      {/* Main Content */}
      <div
        className="relative w-full h-full flex flex-col items-center justify-between px-4 py-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Main large image */}
        <div className="relative flex items-center justify-center w-full flex-1 min-h-0 max-w-7xl my-auto">
          {currentImage ? (
            <img
              src={getImageUrl(currentImage.largeUrl)}
              alt={`Gallery image ${modalIndex + 1}`}
              className="object-contain max-h-full max-w-full rounded-xl"
            />
          ) : (
            <div className="flex items-center justify-center w-full h-full text-gray-400">
              No image available
            </div>
          )}
        </div>

        {/* Arrow buttons - positioned on sides of image */}
        {images.length > 1 && (
          <>
            <button
              onClick={handlePrevious}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white p-1 lg:p-3 rounded-full bg-[#3F51B5]/80 hover:bg-[#3F51B5] transition-colors shadow-lg z-10"
              aria-label="Previous image"
            >
              <IoIosArrowBack size={20} className="lg:size-4" />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white p-1 lg:p-3 rounded-full bg-[#3F51B5]/80 hover:bg-[#3F51B5] transition-colors shadow-lg z-10"
              aria-label="Next image"
            >
              <IoIosArrowForward size={20} className="lg:size-4" />
            </button>
          </>
        )}

        {/* Thumbnails row - fixed at bottom */}
        {images.length > 1 && (
          <div className="w-full flex justify-center pb-4 pt-2">
            <div
              ref={thumbnailRef}
              className="flex gap-3 overflow-x-auto max-w-full px-4 scrollbar-hide"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }}
            >
              {images.map((img, idx) => (
                <img
                  key={img.id || idx}
                  src={getImageUrl(img.mediumUrl)}
                  alt={`Thumbnail ${idx + 1}`}
                  onClick={() => setModalIndex(idx)}
                  className={`h-24 w-24 md:h-28 md:w-28 object-cover rounded-lg cursor-pointer border-2 transition-all flex-shrink-0 ${
                    modalIndex === idx
                      ? "border-[#3F51B5] opacity-100 scale-110 shadow-lg"
                      : "border-transparent opacity-60 hover:opacity-100 hover:scale-105"
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
