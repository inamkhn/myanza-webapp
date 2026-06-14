"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button from "@/components/button";
import Input from "@/components/common/input";
import { useMutation } from "@apollo/client/react";
import {
  ForgotPasswordResponse,
  ForgotPasswordVariables,
} from "@/utils/authTypes";
import { FORGOT_PASSWORD_MUTATION } from "@/lib/graphql/apis";
import { useDispatch } from "react-redux";
import {
  setEmail as setEmailAction,
  setEmailFrom,
} from "@/redux/store/slices/authSlices";

export default function FindAccount() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [email, setEmail] = useState("");

  const [forgotPassword, { loading, error }] = useMutation<
    ForgotPasswordResponse,
    ForgotPasswordVariables
  >(FORGOT_PASSWORD_MUTATION);

  const handleSubmit = async () => {
    if (!email) return;

    try {
      const { data } = await forgotPassword({
        variables: { email },
      });

      if (data?.forgotPassword?.message) {
        dispatch(setEmailAction(email));
        dispatch(setEmailFrom("find-account"));
        // Optional: toast success message here
        router.push("/verify-email");
      }
    } catch (err) {
      console.error("Forgot password error:", err);
    }
  };

  return (
    <>
      <h1 className="text-4xl font-bold pb-6 text-left w-full">
        Find your account
      </h1>

      <p className="text-[#3F51B5] font-medium mb-4">
        Enter the email associated with your account to change your password.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <div className="w-full flex flex-col gap-6 mb-6">
          <Input
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="text-gray-700"
            required={true}
          />
        </div>

        {error && <p className="text-red-500 text-sm mb-4">{error.message}</p>}

        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-[#3F51B5] hover:scale-105 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
        >
          {loading ? "Sending..." : "Next"}
        </Button>
      </form>
    </>
  );
}
