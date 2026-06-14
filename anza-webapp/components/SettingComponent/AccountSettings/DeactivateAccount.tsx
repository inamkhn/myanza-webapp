"use client";

import { useState, useEffect, Suspense } from "react";
import { SettingHeader } from "../SettingHeader";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useMutation } from "@apollo/client/react";
import { HiOutlineEye } from "react-icons/hi";
import { HiOutlineEyeSlash } from "react-icons/hi2";
import { IoCheckmarkCircle } from "react-icons/io5";
import Button from "@/components/button";
import { DEACTIVATE_ACCOUNT_MUTATION } from "@/lib/graphql/apis";
import {
  DeactivateAccountResponse,
  DeactivateAccountVariables,
} from "@/utils/settingTypes";
import Modal from "@/components/common/Modal";
import { useSearchParams } from "next/navigation";
import { DeactivateModal } from "@/components/common/DeactivateModal";
import DeactivateAccountModal from "./DeactiviteAccountModal";
import TokenConfirmationModal from "./TokenConfirmationModal";
import DeleteConfirmation from "./DeleteConfirmation";

export const DeactivateAccountContent = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const deletePermanently = searchParams.get("deletePermanently");

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [showTokenConfirmationModal, setShowTokenConfirmationModal] =
    useState(false);
  const [showDeleteConfirmationModal, setShowDeleteConfirmationModal] =
    useState(false);
  const [deactivateAccount, { loading }] = useMutation<
    DeactivateAccountResponse,
    DeactivateAccountVariables
  >(DEACTIVATE_ACCOUNT_MUTATION);

  // Check if token exists in URL and show confirmation modal
  useEffect(() => {
    if (token) {
      // deletePermanently is a string from URL params, check if it equals "true"
      if (deletePermanently === "true") {
        setShowDeleteConfirmationModal(true);
        setShowTokenConfirmationModal(false);
      } else {
        setShowTokenConfirmationModal(true);
        setShowDeleteConfirmationModal(false);
      }
    } else {
      // No token, ensure both modals are closed
      setShowDeleteConfirmationModal(false);
      setShowTokenConfirmationModal(false);
    }
  }, [token, deletePermanently]);
  // TODO: Add DEACTIVATE_ACCOUNT mutation when available
  // const [deactivateAccount, { loading }] = useMutation(DEACTIVATE_ACCOUNT);

  const handleSubmit = async (deleteAccount: boolean) => {
    setError("");

    if (!password) {
      setError("Password is required");
      return;
    }
    try {
      const { data } = await deactivateAccount({
        variables: {
          password: password,
          deleteAccount: deleteAccount,
        },
      });
      // Handle success
      if (data?.deactivateAccount?.success) {
        setSuccessMessage(
          data.deactivateAccount.message ||
            "Account deactivation link sent to your email. Please check your email to confirm your account deactivation."
        );
        setShowSuccessModal(false);
        setShowConfirmModal(true); // Close confirmation modal
        setPassword(""); // Clear password on success
      } else {
        setError(
          data?.deactivateAccount?.message || "Failed to deactivate account"
        );
        setShowSuccessModal(false);
      }
    } catch (err: any) {
      setError(err.message || "This password is not valid");
      setShowSuccessModal(false);
    }
  };

  return (
    <div className="">
      {/* Header */}
      <SettingHeader headerName="Deactivate your account" />

      {/* Form */}
      <div className="mt-6 flex flex-col gap-4">
        {/* Email input */}
        <div className="relative">
          <input
            type="email"
            placeholder="Email"
            className="w-full border border-gray-300 rounded-full px-5 py-3 focus:outline-none text-gray-800 placeholder-[#C6C6C6] bg-gray-50"
            value={user?.profile?.email || ""}
            disabled
          />
          {user?.profile?.email && (
            <IoCheckmarkCircle
              size={20}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#319F43]"
            />
          )}
        </div>

        {/* Password input */}
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            className={`w-full border rounded-full px-5 py-3 focus:outline-none text-gray-800 placeholder-[#C6C6C6] ${
              error ? "border-red-400" : "border-gray-300"
            }`}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-3 text-gray-500 hover:text-gray-700"
          >
            {showPassword ? (
              <HiOutlineEyeSlash size={20} />
            ) : (
              <HiOutlineEye size={20} />
            )}
          </button>
        </div>

        {/* Error message */}
        {error && <p className="text-red-500 text-sm my-1">{error}</p>}
        {/* Submit button */}
        <Button
          onClick={() => setShowSuccessModal(true)}
          type="button"
          disabled={loading}
          className="w-full bg-[#3F51B5] text-white rounded-[40px] disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit"}
        </Button>
      </div>

      {/* Confirmation Modal - Show when token exists */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        style="bg-white rounded-lg px-6 py-2 w-full max-w-xl mx-auto relative"
      >
        <DeactivateModal successMessage={successMessage} />
      </Modal>

      {/* Success Modal - Show when no token or after successful deactivation */}
      <Modal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
      >
        <DeactivateAccountModal
          onCancel={() => setShowSuccessModal(false)}
          onContinue={(type) => {
            if (type === "deactivate") {
              // call deactivate API
              handleSubmit(false);
            } else {
              // call delete API
              handleSubmit(true);
            }
          }}
        />
      </Modal>
      <Modal
        isOpen={showTokenConfirmationModal}
        onClose={() => setShowTokenConfirmationModal(false)}
      >
        <TokenConfirmationModal
          onCancel={() => setShowTokenConfirmationModal(false)}
          token={token || ""}
        />
      </Modal>
      <Modal
        isOpen={showDeleteConfirmationModal}
        onClose={() => setShowDeleteConfirmationModal(false)}
      >
        <DeleteConfirmation
          onCancel={() => setShowDeleteConfirmationModal(false)}
          token={token || ""}
        />
      </Modal>
    </div>
  );
};

export default function DeactivateAccount() {
  return (
    <Suspense fallback={null}>
      <DeactivateAccountContent />
    </Suspense>
  );
}
