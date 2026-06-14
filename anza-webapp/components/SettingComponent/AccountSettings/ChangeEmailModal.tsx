"use client";
import { useState } from "react";
import Input from "@/components/common/input";
import Button from "@/components/button";
import { CHANGE_EMAIL_MUTATION } from "@/lib/graphql/apis";
import {
  ChangeEmailResponse,
  ChangeEmailVariables,
} from "@/utils/settingTypes";
import { useMutation } from "@apollo/client/react";

interface ChangeEmailModalProps {
  setChangeEmailModal: (value: boolean) => void;
  setChangeEmailCodeModal: (value: boolean) => void;
  newEmail: string;
  setNewEmail: (value: string) => void;
}

export const ChangeEmailModal = ({
  setChangeEmailModal,
  setChangeEmailCodeModal,
  newEmail,
  setNewEmail,
}: ChangeEmailModalProps) => {
  // State for password visibility
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");

  const [changeEmail, { loading }] = useMutation<
    ChangeEmailResponse,
    ChangeEmailVariables
  >(CHANGE_EMAIL_MUTATION);

  const handleSubmit = async () => {
    setErrorMsg("");

    if (!newEmail.trim()) {
      setErrorMsg("Email is required.");
      return;
    }
    if (!password.trim()) {
      setErrorMsg("Password is required.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    try {
      const { data } = await changeEmail({
        variables: {
          email: newEmail,
          password,
        },
      });

      if (!data?.changeEmail.success) {
        setErrorMsg(data?.changeEmail.message || "Failed to update email.");
        return;
      }

      // Success → Close this modal & open verification modal
      setChangeEmailModal(false);
      setChangeEmailCodeModal(true);
    } catch (error: any) {
      setErrorMsg(error.message || "Something went wrong.");
    }
  };

  return (
    <div className="flex flex-col p-4">
      <h1 className="text-2xl font-bold text-[#1C1C1C]">Change Email</h1>
      <p className="text-sm text-[#AAAAAA] mt-2">
        You can update your primary email address here. We&apos;ll send a
        verification link to your new email to confirm the change.
      </p>
      <div className="flex flex-col gap-4 mt-6">
        <Input
          type="email"
          name="newEmail"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="New email address"
          className="text-gray-800 w-full border border-gray-300 rounded-full px-4 py-2 placeholder:text-[#AAAAAA]"
        />
        <Input
          type="password"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="text-gray-800 w-full border border-gray-300 rounded-full px-4 py-2 placeholder:text-[#AAAAAA]"
        />
        <Input
          type="password"
          name="confirmPassword"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm Password"
          className="text-gray-800 w-full border border-gray-300 rounded-full px-4 py-2 placeholder:text-[#AAAAAA]"
        />
      </div>
      {errorMsg && <p className="text-sm text-red-500 mt-2">{errorMsg}</p>}
      <div className="mt-6 flex items-center gap-4">
        <Button
          onClick={() => setChangeEmailModal(false)}
          type="button"
          className="w-full bg-white text-[#3F51B5] border border-[#3F51B5] rounded-[40px]"
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={loading}
          type="button"
          className="w-full bg-[#3F51B5] text-white rounded-[40px]"
        >
          {loading ? "Please wait..." : "Continue"}
        </Button>
      </div>
    </div>
  );
};
