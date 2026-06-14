"use client";

import {
  AccountIcons,
  ButtonIcon,
  EnabledTickIcon,
  MessageSquareIcon,
  PrivacyIcon,
  StatusIcon1,
  StatusIcon2,
  TickCircleIcon,
  TickIcon,
} from "./icons";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

export default function VerifiedDashboard() {
  const user = useSelector((state: RootState) => state.auth.user);
  return (
    <div className="max-w-6xl mx-auto p-2 md:p-6  space-y-6">
      {/* STATUS HEADER */}
      <div className="flex items-center gap-4 bg-white border rounded-xl p-6 shadow-sm">
        <div className="h-14 w-14 flex items-center justify-center rounded-xl bg-purple-100">
          <StatusIcon1 />
        </div>

        <div className="flex-1 ">
          <div className="flex items-center gap-3">
            <h2 className="text-sm md:text-xl font-semibold text-black">
              Status: Active
            </h2>
            <span className="hidden md:block">
              <StatusIcon2 />
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            You have successfully met all identity requirements
          </p>
        </div>
      </div>

      {/* GRID */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* ACCOUNT TRUST */}
        <div className="bg-white border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#555555] font-semibold text-sm">
            <AccountIcons />
            Account Trust & Identity
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-btnColor font-medium">Verified Name</p>
            <p className="font-semibold text-[#717171]">
              {user?.profile?.name}
            </p>
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-btnColor font-medium">Verified Handle</p>
            <p className="font-semibold text-[#717171]">
              @{user?.profile?.username}
            </p>
          </div>

          <p className="text-xs text-gray-400">
            Identity fields are read-only while verification is active
          </p>
        </div>

        {/* PRIVACY & SECURITY */}
        <div className="bg-white border rounded-xl p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-[#555555] font-semibold text-sm">
            <PrivacyIcon />
            Privacy & Security
          </div>

          {[
            "Advanced Encryption",
            "2FA Protection",
            "Impersonation Shield",
          ].map((item) => (
            <div
              key={item}
              className="flex justify-between items-start text-xs text-gray-500"
            >
              <span>{item}</span>
              <div className="flex items-center gap-2">
                <EnabledTickIcon /> enabled
              </div>
            </div>
          ))}
        </div>

        {/* DIRECT MESSAGING */}
        <div className="bg-white border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#555555] font-semibold text-sm">
            <MessageSquareIcon />
            Direct Messaging Access
          </div>

          <p className="text-sm text-[#555555] leading-relaxed">
            As a verified user, your direct messages are routed with priority
            and appear in recipients' Primary or Requests inbox. All messages
            are secured with end-to-end encryption.
          </p>

          <button className="flex items-center gap-2 bg-btnColor hover:bg-indigo-700 text-white px-4 py-2 rounded-full text-sm">
            <ButtonIcon />
            Priority Routing Active
          </button>
        </div>

        {/* CONTENT PERMISSIONS */}
        <div className="bg-white border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#555555] font-semibold text-sm">
            <TickCircleIcon />
            Content Permission
          </div>

          <ul className="space-y-2 text-sm">
            {[
              "Can Create a post",
              "Can Comment",
              "End-to-End Encryption",
              "Priority Privacy Protection",
              "Account Trust Badge",
              "Full Access",
              "Direct Message to a User",
              "Can Write Caption on Sharing a Post",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-[#555555]">
                <TickIcon />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
