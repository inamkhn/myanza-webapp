"use client";

import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { Author, PostedFor } from "@/utils/types";
import { formatPostTime, getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import Link from "next/link";
import { FC, useState } from "react";
import {
  MoreThreeDotIcon,
  VerifiedBadge,
  SpinningIcon,
} from "@/components/icons";
import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import LoginModal from "@/components/common/LoginModal";

interface PostCardHeaderProps {
  author: Author;
  isNested?: boolean;
  location?: string;
  postedFor?: PostedFor | null;
}

interface PostCardHeaderRightProps {
  author: Author;
  isNested?: boolean;
  postedFor?: PostedFor | null;
  createdAt: string;
  location?: string;
  setMenuOpen?: () => void;
  readOnly?: boolean;
  /** e.g. "PROCESSING" or "2 of 4 PROCESSED" when post media is still processing */
  processingBadge?: string | null;
}

/* ===========================
   LEFT HEADER (Avatar Section)
   =========================== */

export const PostCardHeader: FC<PostCardHeaderProps> = ({
  author,
  isNested = false,
  postedFor,
}) => {
  return (
    <div>
      {postedFor ? (
        <>
          {postedFor?.logo ? (
            <div className="relative">
              <Link
                href={`/profile/${postedFor?.displayName ?? ""}`}
                scroll={false}
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className="block"
              >
                <Image
                  src={getImageUrl(postedFor?.logo)}
                  alt={postedFor?.name ?? "User Avatar"}
                  width={40}
                  height={40}
                  unoptimized
                  className={`${
                    isNested
                      ? "md:w-8 md:h-8 w-6 h-6"
                      : "md:w-10 md:h-10 w-6 h-6"
                  } rounded-md cursor-pointer`}
                />
              </Link>

              {author?.profileImage ? (
                <Link
                  href={`/profile/${author?.username ?? ""}`}
                  scroll={false}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  className="absolute bottom-0 right-0 z-50 block"
                >
                  <Image
                    src={getImageUrl(author.profileImage)}
                    alt={author.name ?? "User Avatar"}
                    width={20}
                    height={20}
                    unoptimized
                    className="rounded-full md:w-10 md:h-10 w-6 h-6 cursor-pointer"
                  />
                </Link>
              ) : (
                <Link
                  href={`/profile/${author?.username ?? ""}`}
                  scroll={false}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  className="absolute bottom-0 -right-1 z-50 block rounded-full md:w-8 md:h-8 w-6 h-6 cursor-pointer"
                >
                  <TextShowOnProfile
                    firstLetter={author?.name?.charAt(0).toUpperCase() ?? "A"}
                    width={10}
                    height={10}
                  />
                </Link>
              )}
            </div>
          ) : (
            <Link
              href={`/profile/${postedFor?.displayName ?? ""}`}
              scroll={false}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="cursor-pointer block"
            >
              <TextShowOnProfile
                firstLetter={postedFor?.name?.charAt(0).toUpperCase() ?? "A"}
                className={`${
                  isNested ? "w-8 h-8" : "w-10 h-10"
                } rounded-md bg-[#F6A6FF4D] flex items-center justify-center`}
                textColor="text-[#3F51B5]"
                textSize="text-md"
              />
            </Link>
          )}
        </>
      ) : (
        <>
          {author?.profileImage ? (
            <Link
              href={`/profile/${author?.username ?? ""}`}
              scroll={false}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="block"
            >
              <Image
                src={getImageUrl(author?.profileImage)}
                alt={author.name ?? "User Avatar"}
                width={40}
                height={40}
                unoptimized
                className={`${
                  isNested ? "md:w-8 md:h-8 w-8 h-8" : "md:w-10 md:h-10 w-8 h-8"
                } rounded-full cursor-pointer`}
              />
            </Link>
          ) : (
            <Link
              href={`/profile/${author?.username ?? ""}`}
              scroll={false}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="cursor-pointer block"
            >
              <TextShowOnProfile
                firstLetter={author?.name?.charAt(0).toUpperCase() ?? "A"}
                width={isNested ? 8 : 10}
                height={isNested ? 8 : 10}
              />
            </Link>
          )}
        </>
      )}
    </div>
  );
};

/* ===========================
   RIGHT HEADER (Name + Menu)
   =========================== */

export const PostCardHeaderRight: FC<PostCardHeaderRightProps> = ({
  author,
  postedFor,
  createdAt,
  location,
  setMenuOpen,
  readOnly = false,
  processingBadge,
}) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState(false);

  return (
    <>
      {postedFor ? (
        <div className="ml-1 flex w-full min-w-0 items-center">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <Link
              href={`/profile/${postedFor?.displayName ?? ""}`}
              scroll={false}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="cursor-pointer block"
            >
              <p className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1">
                {postedFor?.name}
              </p>
              <p className="text-xs text-gray-500">
                <span>{author?.name}</span> • {formatPostTime(createdAt)}
              </p>
            </Link>
            {processingBadge && (
              <span className="rounded-full bg-amber-100 border border-gray-200 px-2 py-0.5 text-xs font-medium text-amber-800">
                {processingBadge}
              </span>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              className="ml-auto shrink-0 cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!user?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                setMenuOpen?.();
              }}
            >
              <MoreThreeDotIcon color="#3F51B5" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex w-full min-w-0 items-center">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <Link
              href={`/profile/${author?.username ?? ""}`}
              scroll={false}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="cursor-pointer block"
            >
              <p className="font-semibold text-sm text-[#1C1C1C] flex items-center gap-1">
                {author?.name}
                {author?.verifiedBadge && <VerifiedBadge />}
                {/* <p className="ml-2 text-xs text-gray-500">
                  {formatPostTime(createdAt)}
                </p> */}
              </p>
            </Link>
          </div>

          {!readOnly && (
            <button
              type="button"
              className="ml-auto shrink-0 cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!user?.profile) {
                  setShowLoginModal(true);
                  return;
                }
                setMenuOpen?.();
              }}
            >
              <MoreThreeDotIcon color="#3F51B5" />
            </button>
          )}
        </div>
      )}

      <div className="flex gap-1 w-full justify-start items-center -mt-1.5">
        <p className=" flex text-xs text-gray-400">
          {/* London, UK */}
          {location || "Berlin, GER"}
        </p>
        <p>
          <span className="text-gray-400">•</span>
        </p>
        <p className=" text-xs text-gray-400">{formatPostTime(createdAt)}</p>
        {processingBadge && (
          <span className="rounded-full flex items-center gap-1 bg-amber-100 border border-gray-200 px-2 py-0.5 text-xs font-medium text-amber-800">
            <SpinningIcon className="w-4 h-4" />
            {processingBadge}
          </span>
        )}
      </div>

      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(false)}
        />
      )}
    </>
  );
};
