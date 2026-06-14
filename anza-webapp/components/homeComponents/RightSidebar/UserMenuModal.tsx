"use client";
import React from "react";

interface Props {
  username: string;
  onLogout: () => void;
  onClose: () => void;
}

const UserMenuModal: React.FC<Props> = ({ username, onLogout, onClose }) => {
  return (
    <>
      {/* Overlay (click to close) */}
      <div className="" onClick={onClose}></div>

      {/* Modal box */}
      <div className="  bg-white border border-gray-300 shadow-lg rounded-xl px-3 w-56">
        <button
          onClick={() => {
            onLogout();
            onClose();
          }}
          className="w-full text-left text-[#1D9BF0] font-medium px-3 py-2 rounded-md hover:bg-gray-100 transition"
        >
          {username.includes("@")
            ? `Log out ${username}`
            : `Log out @${username}`}
        </button>
      </div>
    </>
  );
};

export default UserMenuModal;
