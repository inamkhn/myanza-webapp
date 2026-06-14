"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@apollo/client/react";
import Image from "next/image";
import { PiTrashLight } from "react-icons/pi";
import { RiArrowGoBackFill } from "react-icons/ri";
import { MoreThreeDotIcon } from "@/components/icons";
import Heading from "@/components/ProfilePlan/Heading";
import {
  DeletePostData,
  RestorePostsData,
  RestorePostsVars,
  TrashedPostsResponse,
} from "@/utils/settingTypes";
import {
  DELETE_PERMANENTLY_MUTATION,
  RESTORED_POSTS_MUTATION,
} from "@/lib/graphql/apis";
import { formatPostTime, getImageUrl } from "@/utils/Helper";
import { useRouter } from "next/navigation";
import { AiFillClockCircle } from "react-icons/ai";

export function getDaysLeftUntilPermanentDeletion(
  deletedAt: string | number,
): string {
  if (!deletedAt) return "";
  const deletedTime = new Date(Number(deletedAt)).getTime();
  if (isNaN(deletedTime)) return "";
  const now = Date.now();
  const msInDay = 1000 * 60 * 60 * 24;
  const elapsedDays = Math.floor((now - deletedTime) / msInDay);
  const daysLeft = Math.max(0, 30 - elapsedDays);
  if (daysLeft <= 0) return "Deleting soon";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}

type Props = {
  trashedPosts: TrashedPostsResponse["trashedPosts"];
};

type SelectablePost = TrashedPostsResponse["trashedPosts"]["posts"][number] & {
  selected: boolean;
};

function groupPostsByDeletedDate(posts: SelectablePost[]) {
  const grouped: Record<string, SelectablePost[]> = {};
  posts.forEach((post) => {
    const date = new Date(Number(post.deletedAt));
    const formatted = date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    if (!grouped[formatted]) grouped[formatted] = [];
    grouped[formatted].push(post);
  });
  return grouped;
}

export default function RecycleBinComponent({ trashedPosts }: Props) {
  const router = useRouter();
  const [posts, setPosts] = useState<SelectablePost[]>(
    trashedPosts?.posts?.map((p) => ({ ...p, selected: false })) || [],
  );
  const [selectAll, setSelectAll] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmActionType, setConfirmActionType] = useState<
    "RESTORE" | "DELETE" | null
  >(null);
  const [targetPostId, setTargetPostId] = useState<string | null>(null);

  const [restorePosts, { loading }] = useMutation<
    RestorePostsData,
    RestorePostsVars
  >(RESTORED_POSTS_MUTATION);

  const [deletePostsPermanently, { loading: deletePermanently }] = useMutation<
    DeletePostData,
    RestorePostsVars
  >(DELETE_PERMANENTLY_MUTATION);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpenDropdownId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleSelectAll = () => {
    const newVal = !selectAll;
    setSelectAll(newVal);
    setPosts((prev) => prev.map((item) => ({ ...item, selected: newVal })));
  };

  const toggleItem = (id: string) => {
    setPosts((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item,
      ),
    );
  };

  const handleRestoreSelected = async (singleId?: string) => {
    const selectedIds = singleId
      ? [singleId]
      : posts.filter((p) => p.selected).map((p) => p.id);
    if (selectedIds.length === 0) return alert("No posts selected.");
    try {
      const { data } = await restorePosts({
        variables: { postIds: selectedIds },
      });
      if (data?.restorePosts?.success) {
        setPosts((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
        setSelectAll(false);
      }
    } catch (error: any) {
      console.error("Restore failed:", error);
    }
  };

  const handleDeletePostPermanently = async (singleId?: string) => {
    const selectedIds = singleId
      ? [singleId]
      : posts.filter((p) => p.selected).map((p) => p.id);
    if (selectedIds.length === 0) return alert("No posts selected.");
    try {
      const { data } = await deletePostsPermanently({
        variables: { postIds: selectedIds },
      });
      if (data?.deletePostsPermanently?.success) {
        setPosts((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
        setSelectAll(false);
      }
    } catch (error: any) {
      console.error("Delete failed:", error);
    }
  };

  const groupedPosts = groupPostsByDeletedDate(posts);
  const anySelected = posts.some((p) => p.selected);

  const confirmAction = async () => {
    if (confirmActionType === "DELETE") {
      await handleDeletePostPermanently(targetPostId ?? undefined);
    } else if (confirmActionType === "RESTORE") {
      await handleRestoreSelected(targetPostId ?? undefined);
    }
    setShowConfirm(false);
    setTargetPostId(null);
    setConfirmActionType(null);
  };

  return (
    <div className="p-6 text-customTextColor relative">
      <Heading text="Recycle bin" buttonText="Go Back" button={true} />

      <div className="flex items-center justify-between my-8">
        <button
          onClick={toggleSelectAll}
          className="flex items-center gap-2 border border-[#3F51B5]  text-[#3F51B5] font-medium px-4 py-0.5 rounded-full"
        >
          {selectAll ? "Unselect all" : "Select all"}
        </button>
        {!openDropdownId && (
          <>
            {anySelected && (
              <div className="flex justify-end gap-4">
                <button
                  onClick={() => {
                    setConfirmActionType("DELETE");
                    setShowConfirm(true);
                  }}
                  className="flex items-center gap-2 border border-[#3F51B5] text-[#32408F] font-medium px-5 py-0.5 rounded-full cursor-pointer"
                >
                  <PiTrashLight />
                  Delete permanently
                </button>
                <button
                  onClick={() => {
                    setConfirmActionType("RESTORE");
                    setShowConfirm(true);
                  }}
                  className="flex items-center gap-2 border border-[#3F51B5] text-[#32408F] font-medium px-5 py-0.5 rounded-full cursor-pointer"
                >
                  <RiArrowGoBackFill />
                  {loading ? "Restoring..." : "Restore"}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="space-y-6 border-t border-gray-300 pt-2">
        {Object.entries(groupedPosts).map(([date, postsForDate]) => (
          <div key={date}>
            <h2 className="text-lg font-semibold text-gray-700 my-1">{date}</h2>

            {postsForDate.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between py-4 border-b border-gray-200"
              >
                <div className="flex items-start gap-3 w-full  rounded-lg  hover:bg-gray-50 transition">
                  {/* Checkbox */}
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={() => toggleItem(item.id)}
                    className="mt-2 w-5 h-5 accent-[#3F51B5] cursor-pointer shrink-0"
                  />

                  {/* Image */}
                  {item?.images?.length > 0 && (
                    <div className="relative shrink-0">
                      <Image
                        src={getImageUrl(item?.images?.[0]?.thumbnailUrl)}
                        alt={item?.author?.name}
                        width={80}
                        height={80}
                        className="w-16 h-16 rounded-md object-cover"
                        unoptimized
                      />
                      {item?.images?.length > 1 && (
                        <div
                          className="absolute inset-0 bg-black bg-opacity-30 rounded-md flex items-center justify-center"
                          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
                        >
                          <span className="text-white text-sm font-medium">
                            +{item?.images.length - 1}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {/* Text Content */}
                  <div className="flex-1">
                    <p className="text-xs text-gray-400 mb-0.5">
                      Posted on {formatPostTime(item?.createdAt)}
                    </p>
                    <p className="text-sm text-gray-800 font-medium leading-snug line-clamp-2">
                      {item?.content?.split(/(@\w+)/g).map((part, index) =>
                        part.startsWith("@") ? (
                          <span
                            key={index}
                            className="text-blue-500 font-medium cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              const username = part.slice(1);
                              router.push(`/profile/${username}`);
                            }}
                          >
                            {part}
                          </span>
                        ) : (
                          part
                        ),
                      )}
                    </p>

                    <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                      <AiFillClockCircle color="#3F51B5" size={20} />
                      <span>
                        {getDaysLeftUntilPermanentDeletion(item?.deletedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative" ref={dropdownRef}>
                  <button
                    className="p-2 text-gray-500 hover:text-gray-700 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdownId(
                        openDropdownId === item.id ? null : item.id,
                      );
                    }}
                  >
                    <MoreThreeDotIcon color="#3F51B5" />
                  </button>

                  {openDropdownId === item.id && (
                    <div className="absolute top-full right-0 mt-2 w-52 py-3 bg-white shadow-md rounded-lg flex flex-col items-start border border-gray-200 z-50">
                      <button
                        onClick={() => {
                          setConfirmActionType("DELETE");
                          setTargetPostId(item.id);
                          setShowConfirm(true);
                        }}
                        className="flex items-center gap-2 text-customTextColor font-medium px-5 py-0.5 cursor-pointer"
                      >
                        <PiTrashLight />
                        Delete permanently
                      </button>
                      <div className="border-b border-b-gray-200 w-48 self-center mt-1" />
                      <button
                        onClick={() => {
                          setConfirmActionType("RESTORE");
                          setTargetPostId(item.id);
                          setShowConfirm(true);
                        }}
                        className="flex items-center gap-2 mt-1 text-customTextColor font-medium px-5 py-0.5 cursor-pointer"
                      >
                        <RiArrowGoBackFill />
                        {loading ? "Restoring..." : "Restore"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}

        {posts.length === 0 && (
          <p className="text-center text-gray-500 py-6">
            No posts in recycle bin.
          </p>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirm && (
        <div
          className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        >
          <div className="bg-white rounded-xl shadow-lg p-6 w-[90%] max-w-sm">
            <h2 className="text-lg font-semibold mb-3">
              {confirmActionType === "DELETE"
                ? "Delete Permanently"
                : "Restore Post(s)?"}
            </h2>
            <p className="text-sm text-gray-500 mb-5">
              {confirmActionType === "DELETE"
                ? "This action cannot be undone, and the item will be lost forever"
                : "This will restore your selected post(s)."}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded-md bg-gray-200 hover:bg-gray-300 text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmAction}
                className={`px-4 py-2 rounded-md text-white ${
                  confirmActionType === "DELETE"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-green-600 hover:bg-green-700"
                }`}
              >
                {confirmActionType === "DELETE" ? "Delete" : "Restore"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
