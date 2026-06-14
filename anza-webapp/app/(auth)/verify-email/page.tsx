"use client";

import { useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { gql } from "@apollo/client";
import client from "@/lib/apollo-client";
import { RootState } from "@/redux/store";
import { clearUser } from "@/redux/store/slices/authSlices";
import {
  FORGOT_PASSWORD_MUTATION,
  RESEND_VERIFICATION_CODE,
  VERIFY_EMAIL_MUTATION_FOR_FIND_ACCOUNT,
  LOGOUT_USER,
} from "@/lib/graphql/apis";
import { useMutation } from "@apollo/client/react";
import {
  ForgotPasswordResponse,
  ForgotPasswordVariables,
  VerifyEmailMutationResponse,
  VerifyEmailMutationVars,
} from "@/utils/authTypes";
import { setEmail, setEmailFrom } from "@/redux/store/slices/authSlices";

const VERIFY_EMAIL = gql`
  mutation VerifyEmail($token: String!) {
    verifyEmail(token: $token) {
      message
    }
  }
`;

interface ResendVerificationOtpResponse {
  resendVerificationOtp: {
    message: string;
  };
}

export default function VerifyPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const userEmail = useSelector((state: RootState) => state.auth.email);
  const emailFrom = useSelector((state: RootState) => state.auth.emailFrom);

  const [otp, setOtp] = useState<string[]>(["", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const [verifyEmail] = useMutation<
    VerifyEmailMutationResponse,
    VerifyEmailMutationVars
  >(VERIFY_EMAIL_MUTATION_FOR_FIND_ACCOUNT);

  const [forgotPassword] = useMutation<
    ForgotPasswordResponse,
    ForgotPasswordVariables
  >(FORGOT_PASSWORD_MUTATION);


  const [logoutUser, { loading:logoutLoader }] = useMutation(LOGOUT_USER, {
    onCompleted: async () => {
      localStorage.clear();
      sessionStorage.clear();
      await client.clearStore();
      dispatch(clearUser());
      router.push("/");
    },
  });

  const inputRefs = useRef<HTMLInputElement[]>([]);

  const handleChange = (index: number, value: string) => {
    if (/^[0-9]?$/.test(value)) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setError(null);
      setOtp(newOtp);

      if (value && index < 3) {
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = otp.join("");
    if (!token) {
      setError("Please enter the verification code");
      return;
    }
    if (emailFrom === "find-account") {
      try {
        const response = await verifyEmail({
          variables: {
            email: userEmail,
            otp: token,
          },
        });

        if (response.data?.verifyPasswordResetOtp?.success) {
          router.push(
            `/new-password?resetToken=${response.data?.verifyPasswordResetOtp?.resetToken}`
          );
          dispatch(setEmailFrom(""));
        } else {
          setError(
            response.data?.verifyPasswordResetOtp?.message ||
              "An error occurred"
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      }
    } else {
      try {
        setLoading(true);
        setError(null);
        await client.mutate({
          mutation: VERIFY_EMAIL,
          variables: { token },
        });
        router.push("/user-type");
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === "Backspace" && otp[index] === "") {
      if (index > 0) {
        inputRefs.current[index - 1].focus(); // Move to previous input
        const newOtp = [...otp];
        newOtp[index - 1] = ""; // Clear previous value
        setOtp(newOtp);
      }
    }
  };

  const handleResendCode = async () => {
    if (emailFrom === "find-account") {
      try {
        const { data } = await forgotPassword({
          variables: { email: userEmail },
        });

        if (data?.forgotPassword?.message) {
          dispatch(setEmail(userEmail));
          dispatch(setEmailFrom("find-account"));
          // Optional: toast success message here
          router.push("/verify-email");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      }
    } else {
      try {
        setResendLoading(true);
        setResendMessage(null);
        setError(null);

        const { data } = await client.mutate<ResendVerificationOtpResponse>({
          mutation: RESEND_VERIFICATION_CODE,
        });

        setResendMessage(
          data?.resendVerificationOtp?.message ||
            "Verification code sent successfully!"
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to resend verification code"
        );
      } finally {
        setResendLoading(false);
      }
    }
  };

  return (
    <div className="max-w-md mx-auto mt-16  rounded-2xl p-8 text-center">
      <h1 className="text-2xl font-bold mb-2">We sent you a code</h1>
      <p className="text-gray-500 mb-6">
        Enter it below to verify{" "}
        <span className="font-semibold">{userEmail}</span>
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex justify-center gap-3">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el!;
              }}
              type="text"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value.toString())}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className="w-12 h-12 border border-gray-300 rounded-lg text-center text-xl focus:outline-none focus:none"
              inputMode="numeric"
            />
          ))}
        </div>
        <p
          className="text-blue-600 cursor-pointer text-sm hover:underline"
          onClick={handleResendCode}
        >
          {resendLoading ? "Sending..." : "Didn't receive an email?"}
        </p>

        {resendMessage && (
          <p className="text-green-600 text-sm">{resendMessage}</p>
        )}
        {error && <p className="text-red-500">{error}</p>}

        <button
          type="submit"
          className="w-full bg-[#3F51B5] cursor-pointer text-white font-semibold py-3 rounded-full text-lg hover:bg-blue-700"
        >
          {loading ? "Verifying..." : "Next"}
        </button>
      </form>
      <button className="mt-4 mx-auto text-sm md:text-base lg:text-md flex items-center justify-center text-center hover:underline text-btnColor cursor-pointer"
      onClick= {(e) =>{
        e.stopPropagation()
        logoutUser()}
        }>
        Logout
      </button>
    </div>
  );
}
