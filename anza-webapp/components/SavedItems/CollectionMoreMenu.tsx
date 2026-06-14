"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BiEditAlt } from "react-icons/bi";
import { IoTrashBinOutline } from "react-icons/io5";

interface Props {
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  from?: string;
  /** When set, menu is rendered in a portal (e.g. for sidebar) so it's not clipped */
  anchorEl?: HTMLElement | null;
}

const CollectionMoreMenu: React.FC<Props> = ({
  onClose,
  onEdit,
  onDelete,
  from,
  anchorEl,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (anchorEl && typeof document !== "undefined") {
      const rect = anchorEl.getBoundingClientRect();
      const menuWidth = from === "saved" ? 208 : 176;
      setPosition({
        top: rect.bottom + 4,
        left: Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8),
      });
    } else if (!anchorEl) {
      setPosition(null);
    }
  }, [anchorEl, from]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  const menuContent = (
    <div
      ref={menuRef}
      className={`${
        from === "saved" ? "w-52" : "w-44"
      } bg-white rounded-xl shadow-lg border border-gray-200 p-2 min-w-[10rem]`}
      style={
        anchorEl && position
          ? {
              position: "fixed",
              top: position.top,
              left: Math.max(8, position.left),
              zIndex: 9999,
            }
          : undefined
      }
    >
      {from !== "saved" && (
        <button
          type="button"
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#1C1C1C] hover:bg-gray-100 rounded-lg text-left"
          onClick={onEdit}
        >
          <BiEditAlt size={20} /> Edit
        </button>
      )}
      {from !== "saved" && <div className="border-t my-1" />}
      <button
        type="button"
        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#1C1C1C] hover:bg-red-50 rounded-lg text-left"
        onClick={onDelete}
      >
        <IoTrashBinOutline size={20} />{" "}
        {from ? "Remove saved post" : "Delete Collection"}
      </button>
    </div>
  );

  if (anchorEl && typeof document !== "undefined" && position) {
    return createPortal(menuContent, document.body);
  }

  if (anchorEl && !position) {
    return null;
  }

  return (
    <div
      className={`absolute right-0 top-full mt-1 ${
        from === "saved" ? "w-52" : "w-44"
      } bg-white rounded-xl shadow-lg border border-gray-200 p-2 z-50 min-w-[10rem]`}
      ref={menuRef}
    >
      {from !== "saved" && (
        <button
          type="button"
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#1C1C1C] hover:bg-gray-100 rounded-lg"
          onClick={onEdit}
        >
          <BiEditAlt size={20} /> Edit
        </button>
      )}
      {from !== "saved" && <div className="border-t my-1" />}
      <button
        type="button"
        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#1C1C1C] hover:bg-red-50 rounded-lg"
        onClick={onDelete}
      >
        <IoTrashBinOutline size={20} />{" "}
        {from ? "Remove saved post" : "Delete Collection"}
      </button>
    </div>
  );
};

export default CollectionMoreMenu;
