"use client";
import Button from "@/components/button";
import Input from "@/components/common/input";
import { RESET_PASSWORD_RESPONSE_MUTATION } from "@/lib/graphql/apis";
import {
  ResetPasswordResponse,
  ResetPasswordVariables,
} from "@/utils/authTypes";
import { useMutation } from "@apollo/client/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";

function NewPasswordForm() {
  const navigate = useRouter();
  const searchParams = useSearchParams();
  const resetToken = searchParams.get("resetToken");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const [resetPassword, { loading }] = useMutation<
    ResetPasswordResponse,
    ResetPasswordVariables
  >(RESET_PASSWORD_RESPONSE_MUTATION);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (!resetToken) {
      setError("Reset token is required");
      return;
    }
    try {
      setError("");
      const { data } = await resetPassword({
        variables: { token: resetToken, newPassword: newPassword },
      });
      if (data?.resetPassword?.success) {
        navigate.push("/login");
      } else {
        setError(data?.resetPassword?.message || "Failed to reset password");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  return (
    <>
      <h1 className="text-4xl font-bold w-full text-left">
        Create new password
      </h1>
      <p className="text-[#AAAAAA] font-medium">
        {/* Enter the email or username associated with your account to change your
        password. */}
      </p>
      <form onSubmit={handleSubmit}>
        <div className="w-full flex flex-col gap-6 mb-6">
          <Input
            type="password"
            name="newPassword"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password"
            className="text-gray-800"
          />
          <Input
            type="password"
            name="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm Password"
            className="text-gray-800"
          />
        </div>
        {error && <p className="text-red-500">{error}</p>}
        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-[#3F51B5] text-white font-bold py-2 px-4 rounded"
        >
          {loading ? "Resetting..." : "Next"}
        </Button>
      </form>
    </>
  );
}

export default function NewPassword() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-[#3F51B5] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-500">Loading...</p>
          </div>
        </div>
      }
    >
      <NewPasswordForm />
    </Suspense>
  );
}
