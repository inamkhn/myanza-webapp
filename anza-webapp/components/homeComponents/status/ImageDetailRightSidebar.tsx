"use client";

import { CrossIcon } from "@/components/icons";
import { getImageUrl } from "@/utils/Helper";
import { useState } from "react";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import type { PostImage } from "@/utils/types";

/** Full CDN URLs first; otherwise LQIP `preview` (data / blob / http) while media is processing. */
function resolvePostImageDisplaySrc(img: PostImage | undefined): string | null {
  if (!img) return null;
  for (const u of [
    img.largeUrl,
    img.mediumUrl,
    img.smallUrl,
    img.originalUrl,
  ]) {
    if (u != null && String(u).trim() !== "") {
      return getImageUrl(u);
    }
  }
  const p = img.preview?.trim();
  if (!p) return null;
  return getImageUrl(p);
}

interface PostImagesGridProps {
  images?: PostImage[];
  postUsername?: string;
  slug?: string;
  setCloseLeftSidebar: React.Dispatch<React.SetStateAction<boolean>>;
  closeLeftSidebar: boolean;
  setIsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function ImageDetailRightSidebar({
  images,
  setCloseLeftSidebar,
  closeLeftSidebar,
  setIsModalOpen,
}: PostImagesGridProps) {
  const [modalIndex, setModalIndex] = useState(0);

  return (
    <div className="w-full h-screen">
      <div className="relative w-full h-[50px] flex items-center justify-between px-4 ">
        <div>
          {closeLeftSidebar && (
            <IoIosArrowForward
              className="absolute  text-black hidden md:block"
              size={32}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setCloseLeftSidebar(!closeLeftSidebar);
              }}
            />
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(false);
          }}
        >
          <CrossIcon />
        </button>
      </div>

      <div
        className="w-full h-full relative flex flex-col items-center justify-center"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {/* Main large image */}
        <div className="relative flex items-center justify-center w-full h-[70vh]">
          {images && images[modalIndex] ? (
            (() => {
              const current = images[modalIndex];
              const src = resolvePostImageDisplaySrc(current);
              if (!src) {
                return (
                  <div className="flex items-center justify-center w-full h-full text-gray-400">
                    No image available
                  </div>
                );
              }
              return (
                <img
                  src={src}
                  alt={`Modal image ${modalIndex + 1}`}
                  className="object-contain max-h-full max-w-full rounded-xl"
                />
              );
            })()
          ) : (
            <div className="flex items-center justify-center w-full h-full text-gray-400">
              No image available
            </div>
          )}
        </div>
        {/* Arrow buttons centered below image */}
        {images && images.length > 1 && (
          <div className="flex items-center justify-center gap-4 mt-4">
            <button
              onClick={() =>
                setModalIndex((prev) => {
                  if (!images || images.length === 0) return 0;
                  return prev === 0 ? images.length - 1 : prev - 1;
                })
              }
              className={`text-white p-3 rounded-full ${
                modalIndex === 0
                  ? "bg-gray-400 "
                  : "bg-[#3F51B5] hover:bg-blue-800"
              }`}
            >
              <IoIosArrowBack />
            </button>
            <button
              onClick={() =>
                setModalIndex((prev) => {
                  if (!images || images.length === 0) return 0;
                  return prev === images.length - 1 ? 0 : prev + 1;
                })
              }
              className={`text-white p-3 rounded-full ${
                images && modalIndex === images.length - 1
                  ? "bg-gray-400 "
                  : "bg-[#3F51B5] hover:bg-blue-800"
              }`}
            >
              <IoIosArrowForward />
            </button>
          </div>
        )}
        {/* Thumbnails row */}
        <div className="flex gap-2 mt-4 overflow-x-auto max-w-full px-4 pb-4">
          {images?.map((img, idx) => {
            const thumbSrc = resolvePostImageDisplaySrc(img);
            return thumbSrc ? (
              <img
                key={img.id ?? idx}
                src={thumbSrc}
                alt=""
                onClick={() => setModalIndex(idx)}
                className={`h-20 w-20 shrink-0 object-cover rounded-lg cursor-pointer border-2 ${
                  modalIndex === idx
                    ? "border-blue-500 opacity-100"
                    : "border-transparent opacity-70"
                }`}
              />
            ) : (
              <div
                key={img.id ?? idx}
                role="button"
                tabIndex={0}
                onClick={() => setModalIndex(idx)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setModalIndex(idx);
                  }
                }}
                className={`h-20 w-20 shrink-0 rounded-lg bg-gray-200 cursor-pointer border-2 ${
                  modalIndex === idx
                    ? "border-blue-500"
                    : "border-transparent opacity-70"
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
