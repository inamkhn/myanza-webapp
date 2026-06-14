"use client";

import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { VerifiedBadge } from "@/components/icons";
import Heading from "@/components/ProfilePlan/Heading";
import BlockedAccountsEmpty from "./BlockedAccountsEmpty";
import { getImageUrl } from "@/utils/Helper";
import {
  BLOCK_USER_OR_COMPANY_MUTATION,
  UNBLOCK_USER_OR_COMPANY_MUTATION,
} from "@/lib/graphql/apis";
import { BlockedEntity } from "@/utils/settingTypes";
import {
  BlockEntityResponse,
  BlockEntityVars,
  UnblockEntityResponse,
  UnblockEntityVars,
  TargetType,
} from "@/utils/types";
import { useMutation } from "@apollo/client/react";
import { useState } from "react";
import { IoSearchOutline } from "react-icons/io5";
import { useRouter } from "next/navigation";

/** Format blocked date as "Feb 28, 2018   06:42" */
function formatBlockedDate(dateStr: string): string {
  if (!dateStr) return "—";
  try {
    // API may return Unix timestamp (ms) as number or string
    const d = /^\d+$/.test(String(dateStr).trim())
      ? new Date(Number(dateStr))
      : new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "—";
    const datePart = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timePart = d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${datePart}   ${timePart}`;
  } catch {
    return "—";
  }
}

interface User {
  id: number;
  name: string;
  username: string;
  following: number;
  followers: number;
  date: string;
  avatar: string;
  verified?: boolean;
}

export default function BlockedAccounts({
  blockedEntities,
  hasMore,
  nextCursor,
  count,
}: {
  blockedEntities: BlockedEntity[];
  hasMore: boolean;
  nextCursor: string | null;
  count: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  /** Entity ids we've unblocked this session – show "Blocked" and on hover "Block" like profile */
  const [unblockedIds, setUnblockedIds] = useState<Set<string>>(new Set());
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const [unblockEntity] = useMutation<UnblockEntityResponse, UnblockEntityVars>(
    UNBLOCK_USER_OR_COMPANY_MUTATION,
  );
  const [blockEntity] = useMutation<BlockEntityResponse, BlockEntityVars>(
    BLOCK_USER_OR_COMPANY_MUTATION,
  );

  const getTargetType = (entity: BlockedEntity): TargetType =>
    entity.__typename === "BlockedUser" ? "USER" : "COMPANY";

  const handleUnblock = async (entity: BlockedEntity) => {
    setLoadingId(entity.id);
    try {
      await unblockEntity({
        variables: { targetId: entity.id, targetType: getTargetType(entity) },
      });
      setUnblockedIds((prev) => new Set([...prev, entity.id]));
      // Keep row so we can show "Blocked" / hover "Block" like profile; refresh on Block
    } catch (err) {
      console.error("Unblock failed:", err);
      alert("Failed to unblock. Please try again.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleBlock = async (entity: BlockedEntity) => {
    setLoadingId(entity.id);
    try {
      await blockEntity({
        variables: { targetId: entity.id, targetType: getTargetType(entity) },
      });
      setUnblockedIds((prev) => {
        const next = new Set(prev);
        next.delete(entity.id);
        return next;
      });
      router.refresh();
    } catch (err) {
      console.error("Block failed:", err);
      alert("Failed to block. Please try again.");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div>
      <Heading text="Blocked Accounts" />
      <div className="min-h-screen bg-white p-1 lg:p-2">
        <div className="max-w-5xl mx-auto space-y-2">
          {/* Search Bar */}
          <div className="relative hidden">
            <IoSearchOutline className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 h-5 w-5" />
            <input
              type="text"
              placeholder="Search blocked accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-gray-300 bg-white py-3 pl-14 pr-6 text-sm outline-none focus:ring-2 focus:ring-gray-200"
            />
          </div>

          {/* Empty state */}
          {!blockedEntities?.length ? (
            <BlockedAccountsEmpty />
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-end">
                <span className="rounded-lg bg-gray-100 px-2 lg:px-4 py-1 lg:py-2 text-xs lg:text-sm font-medium text-gray-700">
                  {count} Accounts
                </span>
              </div>

              {/* List Card */}
              <div className="rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-200">
                {blockedEntities.map((entity) => (
                  <div
                    key={entity.id}
                    className="flex items-center justify-between px-2 lg:px-3 py-2 hover:bg-gray-50 transition"
                  >
                    {/* Left Section */}
                    <div className="flex items-center gap-2  w-[45%]">
                      {entity.__typename === "BlockedUser" &&
                      entity.profileImage ? (
                        <img
                          src={getImageUrl(entity.profileImage)}
                          alt={entity.name}
                          className="h-10 w-10 lg:h-14 lg:w-14 rounded-full object-cover"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            router.push(`/profile/${entity.username}`);
                          }}
                        />
                      ) : (
                        <div
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            router.push(
                              `/profile/${entity.__typename === "BlockedUser" ? entity.username : entity.name}`,
                            );
                          }}
                        >
                          <TextShowOnProfile
                            firstLetter={entity.name?.charAt(0).toUpperCase()}
                            width={10}
                            height={10}
                          />
                        </div>
                      )}

                      <div className="">
                        <div
                          className="flex items-center gap-2 "
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            router.push(
                              `/profile/${entity.__typename === "BlockedUser" ? entity.username : entity.name}`,
                            );
                          }}
                        >
                          <h1 className="font-semibold text-gray-900 text-sm ">
                            {entity.name}
                          </h1>
                          {entity.verifiedBadge && <VerifiedBadge />}
                        </div>
                        <p className="text-xs  text-gray-500 ">
                          {entity.__typename === "BlockedUser"
                            ? `@${entity.username}`
                            : entity.name}
                        </p>
                        <div className=" text-xs lg:text-sm text-gray-600 space-x-2 lg:space-x-3  w-full flex justify-between">
                          <span className="flex items-center gap-1 text-xs ">
                            <span className="font-semibold text-gray-900 text-xs ">
                              {entity.following}
                            </span>{" "}
                            Following
                          </span>
                          <span className="flex items-center gap-1 text-xs ">
                            <span className="font-semibold text-gray-900 ">
                              {entity.followers}
                            </span>{" "}
                            Followers
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Date */}
                    <div className=" text-[10px] lg:text-xs text-gray-400 w-[25%] text-center">
                      {formatBlockedDate(
                        entity.blockedAt ??
                          (entity as { BlockedAt?: string }).BlockedAt ??
                          "",
                      )}
                    </div>

                    {/* Button – like profile: Unblock by default; after unblock show Blocked, on hover Block */}
                    <div className="w-[20%] flex justify-end">
                      <button
                        type="button"
                        disabled={loadingId === entity.id}
                        onClick={() =>
                          unblockedIds.has(entity.id)
                            ? handleBlock(entity)
                            : handleUnblock(entity)
                        }
                        onMouseEnter={() => setHoveredId(entity.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        className={`rounded-full border px-2 lg:px-6 py-1 text-xs lg:text-sm font-medium transition disabled:opacity-50 ${
                          unblockedIds.has(entity.id)
                            ? hoveredId === entity.id
                              ? "border-red-500 bg-red-500 text-white hover:bg-red-600"
                              : "border-red-500  text-red-500"
                            : "border-red-500 bg-red-500 text-white hover:bg-red-600"
                        }`}
                      >
                        {loadingId === entity.id
                          ? "..."
                          : unblockedIds.has(entity.id)
                            ? hoveredId === entity.id
                              ? "Block"
                              : "Block"
                            : "Unblock"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
