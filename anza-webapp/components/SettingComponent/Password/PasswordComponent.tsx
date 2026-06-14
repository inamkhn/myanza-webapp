"use client";

import { useState } from "react";
import { SettingHeader } from "../SettingHeader";
import { useMutation } from "@apollo/client/react";
import {
  ChangePasswordResponse,
  ChangePasswordVariables,
} from "@/utils/settingTypes";
import { CHANGE_PASSWORD } from "@/lib/graphql/apis";
import { HiOutlineEye } from "react-icons/hi";
import { HiOutlineEyeSlash } from "react-icons/hi2";

export const PasswordComponent = () => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // 👁️ visibility toggles
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [changePassword, { loading }] = useMutation<
    ChangePasswordResponse,
    ChangePasswordVariables
  >(CHANGE_PASSWORD);

  const handleSubmit = async () => {
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("All fields are required");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password and current password cannot be the same");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match");
      return;
    }

    try {
      const { data } = await changePassword({
        variables: {
          input: {
            oldPassword: currentPassword,
            newPassword: newPassword,
          },
        },
      });

      if (data?.changePassword?.success) {
        setSuccess(
          data.changePassword.message || "Password changed successfully!"
        );
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setError(data?.changePassword?.message || "Password change failed");
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    }
  };

  return (
    <div className="">
      {/* Header */}
      <SettingHeader
        headerName="Change your password"
        buttonName={loading ? "Changing..." : "Change"}
        onClick={handleSubmit}
      />

      {/* Form */}
      <div className="mt-6 flex flex-col gap-4">
        {/* Current password */}
        <div className="relative">
          <input
            type={showCurrent ? "text" : "password"}
            placeholder="Current password"
            className={`w-full border rounded-full px-5 py-3 focus:outline-none text-gray-800 placeholder-[#C6C6C6] ${
              error ? "border-red-400" : "border-gray-300"
            }`}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowCurrent(!showCurrent)}
            className="absolute right-4 top-3 text-gray-500 hover:text-gray-700"
          >
            {showCurrent ? (
              <HiOutlineEye size={20} />
            ) : (
              <HiOutlineEyeSlash size={20} />
            )}
          </button>
        </div>

        {/* New password */}
        <div className="relative">
          <input
            type={showNew ? "text" : "password"}
            placeholder="New password"
            className="w-full border border-gray-300 rounded-full px-5 py-3 focus:outline-none text-gray-800 placeholder-[#C6C6C6]"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowNew(!showNew)}
            className="absolute right-4 top-3 text-gray-500 hover:text-gray-700"
          >
            {showNew ? (
              <HiOutlineEye size={20} />
            ) : (
              <HiOutlineEyeSlash size={20} />
            )}
          </button>
        </div>

        {/* Confirm password */}
        <div className="relative">
          <input
            type={showConfirm ? "text" : "password"}
            placeholder="Confirm password"
            className="w-full border border-gray-300 rounded-full px-5 py-3 focus:outline-none text-gray-800 placeholder-[#C6C6C6]"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            className="absolute right-4 top-3 text-gray-500 hover:text-gray-700"
          >
            {showConfirm ? (
              <HiOutlineEye size={20} />
            ) : (
              <HiOutlineEyeSlash size={20} />
            )}
          </button>
        </div>
        {/* Status messages */}
        {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
        {success && <p className="text-green-600 text-sm mt-1">{success}</p>}
      </div>
    </div>
  );
};
