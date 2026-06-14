"use client";
import client from "@/lib/apollo-client";
import {
  CONFIRM_ACCOUNT_DEACTIVATION_MUTATION,
  LOGOUT_USER,
} from "@/lib/graphql/apis";
import { clearUser } from "@/redux/store/slices/authSlices";
import {
  ConfirmAccountDeactivationResponse,
  ConfirmAccountDeactivationVariables,
} from "@/utils/settingTypes";
import { useMutation } from "@apollo/client/react";
import { useDispatch } from "react-redux";
import { useState } from "react";

export default function DeleteConfirmation({
  onCancel,
  token,
}: {
  onCancel: () => void;
  token: string;
}) {
  const dispatch = useDispatch();
  const [deactivateAccount, { loading }] = useMutation<
    ConfirmAccountDeactivationResponse,
    ConfirmAccountDeactivationVariables
  >(CONFIRM_ACCOUNT_DEACTIVATION_MUTATION);
  const [error, setError] = useState("");

  const [logoutUser, { loading: logoutLoading }] = useMutation(LOGOUT_USER, {
    onCompleted: async () => {
      localStorage.clear();
      sessionStorage.clear();
      await client.clearStore();
      dispatch(clearUser());
      // Use window.location.href to do a full navigation and clear query params
      window.location.href = "/";
    },
    onError: (err) => {
      console.error("Logout error:", err);
      // Even if logout fails, clear local data and redirect
      localStorage.clear();
      sessionStorage.clear();
      dispatch(clearUser());
      window.location.href = "/";
    },
  });

  const handleDeactivateAccount = async () => {
    setError(""); // Clear previous errors

    try {
      const { data } = await deactivateAccount({
        variables: {
          token: token,
        },
      });

      if (data?.confirmAccountDeactivation?.success) {
        // Await the logout mutation and handle errors
        try {
          await logoutUser();
        } catch (logoutErr) {
          console.error("Logout failed:", logoutErr);
          // Even if logout mutation fails, clear data and redirect
          localStorage.clear();
          sessionStorage.clear();
          await client.clearStore();
          dispatch(clearUser());
          window.location.href = "/";
        }
      } else {
        setError(
          data?.confirmAccountDeactivation?.message ||
            "Failed to deactivate account"
        );
      }
    } catch (err: any) {
      // Handle GraphQL errors
      const errorMessage =
        err?.graphQLErrors?.[0]?.message ||
        err?.message ||
        "Invalid or expired token";
      setError(errorMessage);
    }
  };
  return (
    <div className=" bg-white">
      {/* Title */}
      <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-4">
        Delete Account Permanently
      </h2>

      {/* Divider */}
      <div className="h-px bg-gray-200 mt-4 mb-2" />

      {/* Content */}
      <div className="space-y-3">
        <p className="text-[#8E8E8E] text-base ">
          This action will permanently delete your account and all associated
          data. This cannot be undone.
        </p>
      </div>

      {error && <div className="text-red-500 text-sm">{error}</div>}

      {/* Buttons */}
      <div className="flex items-center justify-center w-full gap-4 mt-4">
        <button
          onClick={onCancel}
          className="w-full py-3 rounded-full border  border-[#3F51B5] text-[#3F51B5] font-medium bg-white hover:bg-[#f5f7ff] transition"
        >
          Cancel
        </button>

        <button
          onClick={handleDeactivateAccount}
          disabled={loading}
          type="button"
          className="w-full py-3 rounded-full bg-[#3F51B5] text-white font-medium hover:bg-[#2e3eaa] transition disabled:opacity-50"
        >
          {"Delete  permanently"}
        </button>
      </div>
    </div>
  );
}
