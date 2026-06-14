import Button from "@/components/button";
import Input from "@/components/common/input";
import {
  RESEND_NEW_EMAIL_CODE_MUTATION,
  VERIFY_EMAIL_MUTATION,
} from "@/lib/graphql/apis";
import { RootState } from "@/redux/store";
import { setUser } from "@/redux/store/slices/authSlices";
import { VerifyEmailResponse, VerifyEmailVars } from "@/utils/settingTypes";
import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

interface ChangeEmailCodeModalProps {
  setChangeEmailCodeModal: (value: boolean) => void;
  newEmail: string;
}
export const ChangeEmailCodeModal = ({
  setChangeEmailCodeModal,
  newEmail,
}: ChangeEmailCodeModalProps) => {
  const [otp, setOtp] = useState<string[]>(["", "", "", ""]);
  const inputRefs = useRef<HTMLInputElement[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [resendTime, setResendTime] = useState<boolean>(false);
  const [timer, setTimer] = useState<number>(0);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [timer]);

  const [verifyEmail, { loading }] = useMutation<
    VerifyEmailResponse,
    VerifyEmailVars
  >(VERIFY_EMAIL_MUTATION);
  const [resendEmailChange, { loading: resendLoading }] = useMutation(
    RESEND_NEW_EMAIL_CODE_MUTATION
  );

  // HANDLE OTP INPUT
  const handleChange = (index: number, value: string) => {
    setErrorMsg("");
    if (/^[0-9]?$/.test(value)) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);

      // Focus next input
      if (value && index < 3) {
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === "Backspace" && otp[index] === "") {
      if (index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  // SUBMIT OTP
  const handleVerify = async () => {
    const code = otp.join("");

    if (code.length !== 4) {
      setErrorMsg("Please enter the full 4-digit code.");
      return;
    }

    try {
      setErrorMsg("");

      const res = await verifyEmail({ variables: { otp: code } });
      const data = res.data?.verifyEmailChange;

      if (!data) {
        setErrorMsg("Something went wrong. Try again.");
        return;
      }

      if (!data.success) {
        setErrorMsg(data.message);
        return;
      }

      // SUCCESS CASE
      //   setSuccessMsg("Email verified successfully!");
      dispatch(
        setUser({
          ...user,
          profile: { ...user?.profile, email: data.newEmail },
        })
      );

      setTimeout(() => {
        setChangeEmailCodeModal(false);
      }, 1200);
    } catch (error: any) {
      setErrorMsg(error.message || "Verification failed.");
    }
  };

  const handleResendCode = async () => {
    try {
      setErrorMsg("");
      setSuccessMsg("");

      const res = await resendEmailChange({ variables: { email: newEmail } });

      setSuccessMsg(
        (res.data as any)?.resendEmailChangeOtp?.message ||
          "Code resent successfully!"
      );

      // Start 60 sec timer
      setTimer(60);
    } catch (error: any) {
      setErrorMsg(error.message || "Failed to resend code.");
    }
  };

  return (
    <div className="flex flex-col p-4 text-center">
      <h1 className="text-2xl font-bold text-[#1C1C1C]">We sent you a code</h1>
      <p className="text-sm text-[#AAAAAA] mt-2">
        Enter it below to verify{" "}
        <span className="font-semibold">{newEmail}</span>.
      </p>
      <div className="flex flex-col gap-4 mt-6">
        <div className="flex justify-center gap-5">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el!;
              }}
              type="text"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className="w-12 h-12 border text-gray-800 border-gray-300 rounded-lg text-center text-xl focus:outline-none focus:none"
            />
          ))}
        </div>
        {resendTime && (
          <p className="text-sm text-[#AAAAAA] mt-1">
            {timer} seconds remaining to resend the code
          </p>
        )}
        {/* ERROR MESSAGE */}
        {errorMsg && <p className="text-red-500 text-sm mt-1">{errorMsg}</p>}
        {successMsg && (
          <p className="text-green-500 text-sm mt-1">{successMsg}</p>
        )}

        {/* TIMER TEXT */}
        {timer > 0 && (
          <p className="text-sm text-[#AAAAAA] mt-1">
            {timer} seconds remaining to resend the code
          </p>
        )}

        {/* RESEND BUTTON (only when timer finished) */}
        {timer === 0 && (
          <Button
            className="text-[#3F51B5] cursor-pointer text-sm hover:underline"
            onClick={handleResendCode}
            disabled={resendLoading}
          >
            {resendLoading ? "Sending..." : "Didn't receive an email?"}
          </Button>
        )}
        <div className="mt-4 flex items-center gap-4">
          <Button
            onClick={handleVerify}
            disabled={loading}
            className="w-full bg-[#3F51B5] text-white rounded-[40px]"
          >
            {loading ? "Verifying..." : "Verify"}
          </Button>
        </div>
      </div>
    </div>
  );
};
