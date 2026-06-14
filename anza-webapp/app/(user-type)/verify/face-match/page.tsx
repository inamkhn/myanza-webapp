"use client";

import Button from "@/components/button";
import CameraCapture from "./CameraCapture";
import {
  START_KYC_RECOVERY_SESSION_QUERY,
  START_VERIFICATION_TOKEN_QUERY,
  SUBMIT_IDENTITY_VERIFICATION_REQUEST_MUTATION,
  SUBMIT_VERIFICATION_MUTATION,
  UPLOAD_VERIFICATION_DOCUMENTS_MUTATION,
} from "@/lib/graphql/apis";
import {
  SubmitVerificationResponse,
  UploadVerificationDocumentResponse,
  UploadVerificationDocumentVariables,
} from "@/utils/types";
import {
  VeerificationDocumentType,
  FaceAngle,
  VerificationAttemptType,
} from "@/utils/enum";
import type { VerificationUploadPayload } from "@/components/common/FileUploader/page";
import { useMutation } from "@apollo/client/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { IoIosInformationCircle } from "react-icons/io";
import { IoCloseCircleSharp, IoRefresh } from "react-icons/io5";
import { StartVerificationTokenData } from "@/utils/authTypes";
import client from "@/lib/apollo-client";
import { DangerIcon2 } from "@/components/icons";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

interface GenerateForceKYCTokenResponse {
  startKycRecoverySession: string;
}

interface ConfirmSubmitResponse {
  submitIdentityVerificationRequest: {
    success: boolean;
    message: string;
    username: string;
  };
}

interface ConfirmSubmitVariables {
  requestId: string;
}

function FaceMatchContent() {
  const user = useSelector((state: RootState) => state.auth.user);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isPassed, setIsPassed] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [captureData, setCaptureData] =
    useState<VerificationUploadPayload | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  // ✅ Track which angles have been uploaded successfully
  const [uploadedAngles, setUploadedAngles] = useState<Set<FaceAngle>>(
    new Set(),
  );
  const [currentUploadAngle, setCurrentUploadAngle] =
    useState<FaceAngle | null>(null);
  const [isTokenExpired, setIsTokenExpired] = useState<boolean>(false);
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [recoveryModal, setRecoveryModal] = useState<boolean>(false);
  const [errorHasExtensionCode, setErrorHasExtensionCode] =
    useState<boolean>(false);
  // Key to remount CameraCapture so face detection starts again from step 1
  const [cameraCaptureKey, setCameraCaptureKey] = useState(0);
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestIdParam = searchParams.get("requestId");
  const attemptTypeParam = searchParams.get("attemptType");
  const [requestId, setRequestId] = useState<string | null>(
    requestIdParam ?? null,
  );
  const [uploadDocument, { error: uploadErrorMutation }] = useMutation<
    UploadVerificationDocumentResponse,
    UploadVerificationDocumentVariables
  >(UPLOAD_VERIFICATION_DOCUMENTS_MUTATION);

  const [submitForVerification, { error: submitError }] =
    useMutation<SubmitVerificationResponse>(SUBMIT_VERIFICATION_MUTATION);

  // ✅ Handle mutation errors from Apollo Client
  useEffect(() => {
    if (uploadErrorMutation) {
      const apolloError = uploadErrorMutation as any;
      let errorMessage = uploadErrorMutation.message;
      let tokenExpired = false;
      let hasExtCode = false;

      if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
        const gqlError = apolloError.graphQLErrors[0];
        errorMessage = gqlError.message;
        hasExtCode = !!(gqlError.extensions && gqlError.extensions.code);
        if (
          gqlError.message.includes("Invalid or expired verification token") ||
          gqlError.message.includes(
            "Please start a new verification process",
          ) ||
          gqlError.message.includes("Verification session expired")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      } else if (
        errorMessage.includes("Invalid or expired verification token") ||
        errorMessage.includes("Please start a new verification process") ||
        errorMessage.includes("Verification session expired")
      ) {
        tokenExpired = true;
        setIsTokenExpired(true);
        if (errorMessage.includes("Verification session expired"))
          hasExtCode = true;
      }

      setErrorHasExtensionCode(hasExtCode);
      setUploadError(errorMessage);
    }
  }, [uploadErrorMutation]);

  useEffect(() => {
    if (submitError) {
      const apolloError = submitError as any;
      let errorMessage = submitError.message;
      let tokenExpired = false;
      let hasExtCode = false;

      if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
        const gqlError = apolloError.graphQLErrors[0];
        errorMessage = gqlError.message;
        hasExtCode = !!(gqlError.extensions && gqlError.extensions.code);
        if (
          gqlError.message.includes("Invalid or expired verification token") ||
          gqlError.message.includes(
            "Please start a new verification process",
          ) ||
          gqlError.message.includes("Verification session expired")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      } else if (
        errorMessage.includes("Invalid or expired verification token") ||
        errorMessage.includes("Please start a new verification process") ||
        errorMessage.includes("Verification session expired")
      ) {
        tokenExpired = true;
        setIsTokenExpired(true);
        if (errorMessage.includes("Verification session expired"))
          hasExtCode = true;
      }

      setErrorHasExtensionCode(hasExtCode);
      setUploadError(errorMessage);
    }
  }, [submitError]);

  // ✅ Store capture data when capture is complete (don't upload yet)
  const handleFaceCapture = async (payload: VerificationUploadPayload) => {
    setCaptureData(payload);
    setUploadError(null); // Clear any previous errors
  };

  // ✅ Handle API call when each face angle detection completes
  const handleAngleDetected = async (
    file: File,
    preview: string,
    faceAngle: FaceAngle,
  ) => {
    setCurrentUploadAngle(faceAngle);
    // Don't clear error here — another angle detection can fire and hide the Restart button.
    // We only clear on success (below) or when user clicks Restart.

    try {
      const result = await uploadDocument({
        variables: {
          input: {
            file: file,
            name: VeerificationDocumentType.FACE_IMAGE,
            faceAngle: faceAngle,
            requestId: requestIdParam ?? null,
          },
        },
      });

      // ✅ Handle when server returns { data: null, errors: [...] } (Apollo may resolve, not reject)
      const responseErrors =
        (result as any).errors ??
        (result as any).data?.errors ??
        (result as any).graphQLErrors;
      if (responseErrors?.length > 0) {
        const first = responseErrors[0];
        const extCode = first?.extensions?.code;
        if (extCode) console.log("responseErrors", extCode);
        const message =
          typeof first.message === "string"
            ? first.message
            : "Verification failed";
        setErrorHasExtensionCode(!!extCode);
        setUploadError(message);
        if (
          message.includes("Verification session expired") ||
          message.includes("Invalid or expired verification token") ||
          message.includes("Please start a new verification process")
        ) {
          setIsTokenExpired(true);
        }
        return;
      }

      // ✅ Check if upload was successful
      if (!result.data?.uploadVerificationDocument) {
        // Debug: see if errors were on result (e.g. from Apollo resolving with errors)
        if ((result as any).errors) {
          const first = (result as any).errors[0];
          const extCode = first?.extensions?.code;
          if (extCode) console.log("result.errors", extCode);
          setErrorHasExtensionCode(!!extCode);
          setUploadError(
            typeof first?.message === "string"
              ? first.message
              : "Verification failed",
          );
          if (
            first?.message?.includes("Verification session expired") ||
            first?.message?.includes("Invalid or expired verification token")
          ) {
            setIsTokenExpired(true);
          }
          return;
        }
        throw new Error(`Failed to upload face image for ${faceAngle} angle`);
      }

      if (
        result.data?.uploadVerificationDocument.attemptType ===
        VerificationAttemptType.RECOVERY_VERIFICATION
      ) {
        setRecoveryModal(true);
      }

      // ✅ Mark this angle as uploaded — clear error only on success
      setUploadError(null);
      setErrorHasExtensionCode(false);
      setUploadedAngles((prev) => new Set([...prev, faceAngle]));
    } catch (err: any) {
      let errorMessage =
        err instanceof Error
          ? err.message
          : `An error occurred while uploading ${faceAngle} angle`;
      let tokenExpired = false;

      // Apollo can put GraphQL errors in different places depending on link/version
      const gqlErrors =
        err?.graphQLErrors ??
        err?.networkError?.result?.errors ??
        err?.networkError?.result?.data?.errors ??
        err?.result?.errors ??
        err?.response?.errors ??
        err?.errors;
      const gqlError =
        Array.isArray(gqlErrors) && gqlErrors.length > 0 ? gqlErrors[0] : null;
      const extCode = gqlError?.extensions?.code;
      if (extCode) setErrorHasExtensionCode(true);
      // If you still see gqlError undefined, check console for where errors actually are:
      if (!gqlError && err) {
        console.log("err keys:", Object.keys(err));
        console.log(
          "err.networkError?.result:",
          (err as any).networkError?.result,
        );
      }

      if (gqlError) {
        errorMessage =
          typeof gqlError.message === "string"
            ? gqlError.message
            : errorMessage;
        setErrorHasExtensionCode(!!extCode);
        if (
          errorMessage.includes("Invalid or expired verification token") ||
          errorMessage.includes("Please start a new verification process") ||
          errorMessage.includes("Verification session expired")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      } else if (
        errorMessage.includes("Invalid or expired verification token") ||
        errorMessage.includes("Please start a new verification process") ||
        errorMessage.includes("Verification session expired")
      ) {
        tokenExpired = true;
        setIsTokenExpired(true);
        // Ensure Restart button shows when message indicates session expired
        if (errorMessage.includes("Verification session expired")) {
          setErrorHasExtensionCode(true);
        }
      }

      setUploadError(errorMessage);
      if (!tokenExpired) {
        throw err; // Re-throw so CameraCapture can handle it (only if not token expired)
      }
    } finally {
      setCurrentUploadAngle(null);
    }
  };

  const [confirmSubmit, { loading: confirmSubmitLoading }] = useMutation<
    ConfirmSubmitResponse,
    ConfirmSubmitVariables
  >(SUBMIT_IDENTITY_VERIFICATION_REQUEST_MUTATION);

  // ✅ Submit button - only submits for verification (no API call)
  const handleNext = async () => {
    // Check if all three angles are uploaded
    const requiredAngles = [FaceAngle.CENTER, FaceAngle.LEFT, FaceAngle.RIGHT];
    const allUploaded = requiredAngles.every((angle) =>
      uploadedAngles.has(angle),
    );

    if (!allUploaded) {
      setUploadError("Please complete all face detection steps");
      return;
    }

    const result = await confirmSubmit({
      variables: {
        requestId: requestIdParam ?? "",
      },
    });
    if (result.data?.submitIdentityVerificationRequest) {
      router.push(`/verification/status`);
    } else {
      setUploadError(
        result.data?.submitIdentityVerificationRequest?.message ??
          "An error occurred while submitting identity verification request",
      );
    }
    // setIsUploading(true);
    // setUploadError(null);

    // try {
    //   // ✅ Only submit for verification (API calls already done)
    //   const result = await submitForVerification({
    //     fetchPolicy: "network-only", // Bypass cache to ensure fresh data
    //   });

    //   // ✅ Pass verification data to success page via URL params
    //   if (result.data?.submitForVerification) {
    //     const verificationData = result.data.submitForVerification;
    //     const params = new URLSearchParams({
    //       phrase: verificationData.phrase || "",
    //       profileImage: verificationData.profileImage || "",
    //       username: verificationData.username || "",
    //       verifiedBadge: String(verificationData.verifiedBadge || false),
    //     });
    //     router.push(`/verify/success?${params.toString()}`);
    //   } else {
    //     // Fallback if no data
    //     router.push("/verify/success");
    //   }
    // } catch (err: any) {
    //   console.log(err);
    //   let errorMessage =
    //     err instanceof Error
    //       ? err.message
    //       : "An error occurred during verification";
    //   let tokenExpired = false;

    //   // Check for Apollo Client error with GraphQL errors
    //   if (err?.graphQLErrors && err.graphQLErrors.length > 0) {
    //     const gqlError = err.graphQLErrors[0];
    //     errorMessage = gqlError.message;
    //     if (
    //       gqlError.message.includes("Invalid or expired verification token") ||
    //       gqlError.message.includes("Please start a new verification process")
    //     ) {
    //       tokenExpired = true;
    //       setIsTokenExpired(true);
    //     }
    //   } else if (
    //     errorMessage.includes("Invalid or expired verification token") ||
    //     errorMessage.includes("Please start a new verification process")
    //   ) {
    //     tokenExpired = true;
    //     setIsTokenExpired(true);
    //   }

    //   setUploadError(errorMessage);
    // } finally {
    //   setIsUploading(false);
    // }
  };

  const handleRestart = async () => {
    if (attemptTypeParam === VerificationAttemptType.NEW_VERIFICATION) {
      try {
        const { data } = await client.query<StartVerificationTokenData>({
          query: START_VERIFICATION_TOKEN_QUERY,
          fetchPolicy: "network-only",
        });
        // ✅ On 200/success: stay on face-match and start face detection again from step 1
        if (data?.startKYCVerification) {
          setUploadError(null);
          setErrorHasExtensionCode(false);
          setIsTokenExpired(false);
          setUploadedAngles(new Set());
          setCaptureData(null);
          setCameraCaptureKey((k) => k + 1);
          return;
        }
        setUploadError("No verification token received. Please try again.");
      } catch (err: any) {
        console.error("❌ Error fetching token:", err);
        let errorMessage =
          "An error occurred while fetching verification token";
        if (err?.graphQLErrors?.length > 0) {
          errorMessage = err.graphQLErrors[0].message;
        } else if (err?.message) {
          errorMessage = err.message;
        } else if (typeof err === "string") {
          errorMessage = err;
        }
        setUploadError(errorMessage);
      }
    } else if (
      attemptTypeParam === VerificationAttemptType.RECOVERY_VERIFICATION
    ) {
      try {
        const { data } = await client.query<GenerateForceKYCTokenResponse>({
          query: START_KYC_RECOVERY_SESSION_QUERY,
          fetchPolicy: "network-only",
        });
        const token = data?.startKycRecoverySession;
        // ✅ On 200/success: stay on face-match with new token, start face detection again from step 1
        if (token) {
          setUploadError(null);
          setErrorHasExtensionCode(false);
          setIsTokenExpired(false);
          setRequestId(token);
          setUploadedAngles(new Set());
          setCaptureData(null);
          setCameraCaptureKey((k) => k + 1);
          return;
        }
        setUploadError("No verification token received. Please try again.");
      } catch (err: any) {
        console.error("❌ Error starting recovery session:", err);
        let errorMessage =
          "An error occurred while starting verification recovery";
        if (err?.graphQLErrors?.length > 0) {
          errorMessage = err.graphQLErrors[0].message;
        } else if (err?.message) {
          errorMessage = err.message;
        } else if (typeof err === "string") {
          errorMessage = err;
        }
        setUploadError(errorMessage);
      }
    }
  };

  return (
    <>
      <h1 className="text:md md:text-4xl font-bold bg-white 2xl:pb-4 text-left w-full">
        Verify your account
      </h1>
      <p
        className={`bg-[#F6F7FF] ${
          isPassed ? "mb-0" : "mb-4"
        } rounded-2xl p-4 text-[#717171] text-sm flex items-start gap-1`}
      >
        <span className="mt-0.2">
          <IoIosInformationCircle size={20} color="#3F51B5" />
        </span>
        <span className="text-xs md:text-base">
          We’ll use facial recognition to match your face with your ID — for
          secure, one-time verification only.
        </span>
      </p>
      {isPassed ? (
        <p className="bg-[#FFEFEF] 2xl:mb-4 rounded-2xl p-4 text-[#717171] text-sm flex items-start gap-1">
          <span className="mt-0.2">
            <IoCloseCircleSharp size={20} color="#EA6262" />
          </span>
          <span className="text-xs md:text-base">
            Facial match unsuccessful. Ensure your face is clearly visible and
            matches the ID provided. Please try again.
          </span>
        </p>
      ) : (
        ""
      )}
      <CameraCapture
        key={cameraCaptureKey}
        onCaptureComplete={handleFaceCapture}
        onAngleDetected={handleAngleDetected}
      />

      {/* ✅ Error box: show when we have an error; show Restart (with icon) when session expired or extension code */}
      {(uploadError || errorHasExtensionCode) && (
        <div className="mt-4 mb-2">
          <div className="text-red-500 text-sm text-center bg-red-50 border border-red-200 rounded-lg p-3 flex  items-center gap-3">
            <p className="w-full">
              {uploadError ||
                "Verification session expired. Please start again."}
            </p>
            {(errorHasExtensionCode ||
              uploadError?.includes("Verification session expired") ||
              isTokenExpired) && (
              <Button
                type="button"
                onClick={() => {
                  handleRestart();
                }}
                className=" text-red-600 rounded-full px-5 py-2 text-sm  inline-flex items-center justify-center gap-2"
              >
                <IoRefresh className="w-4 h-4 shrink-0" aria-hidden />
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="2xl:mt-6 flex items-center gap-4">
        <Button
          onClick={() => router.back()}
          type="button"
          className="text-xs md:text-base lg:text-lg w-full bg-white text-[#3F51B5] border border-[#3F51B5] rounded-[40px]"
        >
          Back
        </Button>
        <Button
          onClick={() => {
            if (isTokenExpired) {
              router.push("/user-type");
            } else {
              if (recoveryModal) {
                setShowSubmitModal(true);
              } else {
                handleNext();
              }
            }
          }}
          type="button"
          disabled={
            !uploadedAngles.has(FaceAngle.CENTER) ||
            !uploadedAngles.has(FaceAngle.LEFT) ||
            !uploadedAngles.has(FaceAngle.RIGHT) ||
            isUploading
          }
          className="text-xs md:text-base lg:text-lg w-full bg-[#3F51B5] text-white rounded-[40px] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploading
            ? "Submitting..."
            : currentUploadAngle
              ? `Uploading ${currentUploadAngle}...`
              : uploadedAngles.size === 3
                ? "Submit"
                : "Waiting for face detection..."}
        </Button>
      </div>

      {/* Submit confirmation modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 flex flex-col items-center text-left">
            <div className="flex items-center justify-center w-16 h-16 mb-4 shrink-0">
              <DangerIcon2 />
            </div>
            <p className="text-gray-800 text-sm md:text-base leading-relaxed mb-6 w-full">
              You are about to submit a new identity verification. For security
              purposes, any previously issued verification token will be revoked
              once you submit. Please confirm to proceed.
            </p>
            <div className="flex gap-3 w-full">
              <Button
                type="button"
                onClick={() => {
                  router.push(`/profile/${user?.profile?.username}`);
                }}
                className="flex-1 bg-white text-[#3F51B5] border-2 border-[#3F51B5] rounded-full py-2.5 text-sm md:text-base"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setShowSubmitModal(false);
                  setRecoveryModal(false);
                  handleNext();
                }}
                className="flex-1 bg-[#3F51B5] text-white rounded-full py-2.5 text-sm md:text-base"
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function Step2() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[40vh] text-[#717171]">
          Loading...
        </div>
      }
    >
      <FaceMatchContent />
    </Suspense>
  );
}
