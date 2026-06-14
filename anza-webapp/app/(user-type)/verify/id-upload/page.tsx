"use client";

import Button from "@/components/button";
import FileUploader, {
  VerificationUploadPayload,
} from "@/components/common/FileUploader/page";
import { UPLOAD_VERIFICATION_DOCUMENTS_MUTATION } from "@/lib/graphql/apis";
import {
  updateOrAddVerificationDocument,
  removeVerificationDocument,
} from "@/redux/store/slices/postsSlice";
import {
  VeerificationDocumentType,
  VerificationAttemptType,
} from "@/utils/enum";
import {
  UploadVerificationDocumentResponse,
  UploadVerificationDocumentVariables,
} from "@/utils/types";
import { useMutation } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { IoIosInformationCircle } from "react-icons/io";
import { IoCloseCircleSharp } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";

export default function Step1() {
  const dispatch = useDispatch();
  const router = useRouter();

  // useEffect(() => {
  //   if (verificationStatus?.identityValidityCheckingStatus?.message) {
  //     setIsPassed(verificationStatus.identityValidityCheckingStatus.message);
  //   }
  // }, [verificationStatus]);
  // Get verification documents from Redux
  const verificationDocuments = useSelector(
    (state: RootState) => state.posts.verificationDocuments
  );

  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [backImage, setBackImage] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isPassed, setIsPassed] = useState<boolean>(false);
  const [frontImageError, setFrontImageError] = useState<string | null>(null);
  const [backImageError, setBackImageError] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(
    null
  );
  const [attemptType, setAttemptType] =
    useState<VerificationAttemptType | null>(null);
  const [uploadLoader, setUploadLoader] = useState<boolean>(false);
  /** Which image is currently uploading (show loader on that card only) */
  const [loadingImageType, setLoadingImageType] =
    useState<VeerificationDocumentType | null>(null);
  const [isTokenExpired, setIsTokenExpired] = useState<boolean>(false);
  const [requestId, setRequestId] = useState<string | null>(null);

  const [uploadDocument, { error }] = useMutation<
    UploadVerificationDocumentResponse,
    UploadVerificationDocumentVariables
  >(UPLOAD_VERIFICATION_DOCUMENTS_MUTATION);

  // Track which image was last uploaded to show error on the correct one
  const [lastUploadedType, setLastUploadedType] =
    useState<VeerificationDocumentType | null>(null);

  // ✅ Load images from Redux when component mounts
  useEffect(() => {
    const frontDoc = verificationDocuments.find(
      (doc) => doc.type === VeerificationDocumentType.CNIC_FRONT
    );
    const backDoc = verificationDocuments.find(
      (doc) => doc.type === VeerificationDocumentType.CNIC_BACK
    );

    // Set images from Redux if they exist
    if (frontDoc?.temporaryUrl) {
      setFrontImage(frontDoc.temporaryUrl);
    }
    if (backDoc?.temporaryUrl) {
      setBackImage(backDoc.temporaryUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount

  // Handle general mutation errors
  useEffect(() => {
    if (error) {
      // Extract a user-friendly error message
      let errorMessage = "An error occurred while uploading the document";
      let tokenExpired = false;

      // Check GraphQL errors first (more specific)
      // Type assertion for Apollo Client error structure
      const apolloError = error as any;
      if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
        const gqlError = apolloError.graphQLErrors[0];
        errorMessage = gqlError.message;
        if (
          gqlError.message.includes("Invalid or expired verification token") ||
          gqlError.message.includes("Please start a new verification process")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      } else if (error.message) {
        // Check for token expiration error in general error message
        if (
          error.message.includes("Invalid or expired verification token") ||
          error.message.includes("Please start a new verification process")
        ) {
          errorMessage = error.message;
          tokenExpired = true;
          setIsTokenExpired(true);
        } else if (
          error.message.includes("bad extract area") ||
          error.message.includes("extract_area")
        ) {
          errorMessage =
            "We couldn't verify your ID. Please make sure the image is clear, well-lit, and fully visible.";
        } else if (error.message.includes("Failed to upload")) {
          errorMessage = error.message;
        } else {
          errorMessage = error.message;
        }
      }

      if (lastUploadedType === VeerificationDocumentType.CNIC_FRONT) {
        setFrontImageError(errorMessage);
      } else if (lastUploadedType === VeerificationDocumentType.CNIC_BACK) {
        setBackImageError(errorMessage);
      }
    }
  }, [error, lastUploadedType]);

  // Clear error messages when clicking anywhere
  useEffect(() => {
    if (frontImageError || backImageError) {
      const handleClick = () => {
        setFrontImageError(null);
        setBackImageError(null);
      };

      // Add click listener to document
      document.addEventListener("click", handleClick);

      return () => {
        document.removeEventListener("click", handleClick);
      };
    }
  }, [frontImageError, backImageError]);

  // Handle upload for both front and back side
  const handleUpload = async ({
    file,
    preview,
    type,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
  }: VerificationUploadPayload) => {
    // Track which image is being uploaded and show loader on that card
    setLastUploadedType(type);
    setLoadingImageType(type);

    // ✅ Validate file exists and is a File object
    if (!file || !(file instanceof File)) {
      const errorMessage = "Invalid file. Please select an image again.";
      if (type === VeerificationDocumentType.CNIC_FRONT) {
        setFrontImageError(errorMessage);
      } else if (type === VeerificationDocumentType.CNIC_BACK) {
        setBackImageError(errorMessage);
      }
      return;
    }

    // Clear previous errors
    if (type === VeerificationDocumentType.CNIC_FRONT) {
      setFrontImageError(null);
    } else if (type === VeerificationDocumentType.CNIC_BACK) {
      setBackImageError(null);
    }

    // Update local preview so the card shows the cropped image
    if (type === VeerificationDocumentType.CNIC_FRONT) {
      setFrontImage(preview);
    } else if (type === VeerificationDocumentType.CNIC_BACK) {
      setBackImage(preview);
    }

    try {
      setUploadLoader(true);
      // ✅ Ensure we have a valid File object
      // Create a new File object to ensure it's properly formatted
      const fileToUpload =
        file instanceof File
          ? file
          : new File([], "image.png", { type: "image/png" });

      if (!(fileToUpload instanceof File) || fileToUpload.size === 0) {
        throw new Error("Invalid file object. Please try uploading again.");
      }

      // ✅ Call API with correct enum name and crop coordinates
      // With apollo-upload-client, the File object should be passed directly
      // The UploadHttpLink will automatically handle File objects in variables
      const result = await uploadDocument({
        variables: {
          input: {
            file: fileToUpload, // ✅ Pass the File object directly
            name: type, // GraphQL expects VerificationDocumentType enum here
            cropX: cropX ?? null,
            cropY: cropY ?? null,
            cropWidth: cropWidth ?? null,
            cropHeight: cropHeight ?? null,
            requestId: requestId ?? null,
          },
        },
      });
      setAttemptType(
        result.data?.uploadVerificationDocument.attemptType ?? null
      );
      // ✅ Save to Redux - update if exists, add if new
      const temporaryUrl =
        result.data?.uploadVerificationDocument.documents[0]?.temporaryUrl ??
        "";
      setRequestId(result.data?.uploadVerificationDocument.requestId ?? null);
      if (temporaryUrl) {
        setUploadLoader(false);
        dispatch(
          updateOrAddVerificationDocument({
            temporaryUrl,
            type: type,
          })
        );

        // ✅ Also update local image state with the temporaryUrl from server
        // This ensures we show the server URL, not just the local preview
        if (type === VeerificationDocumentType.CNIC_FRONT) {
          setFrontImage(temporaryUrl);
        } else if (type === VeerificationDocumentType.CNIC_BACK) {
          setBackImage(temporaryUrl);
        }
      }
      // If successful, errors will be cleared by the useEffect hook
    } catch (err: any) {
      // Handle upload errors
      let errorMessage = "An error occurred while uploading the document";
      let tokenExpired = false;

      // Check for Apollo Client error with GraphQL errors
      if (err?.graphQLErrors && err.graphQLErrors.length > 0) {
        const gqlError = err.graphQLErrors[0];
        errorMessage = gqlError.message;
        if (
          gqlError.message.includes("Invalid or expired verification token") ||
          gqlError.message.includes("Please start a new verification process")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      } else if (err instanceof Error) {
        // Check for token expiration error
        if (
          err.message.includes("Invalid or expired verification token") ||
          err.message.includes("Please start a new verification process")
        ) {
          errorMessage = err.message;
          tokenExpired = true;
          setIsTokenExpired(true);
        } else if (
          err.message.includes("bad extract area") ||
          err.message.includes("extract_area")
        ) {
          errorMessage =
            "We couldn't verify your ID. Please make sure the image is clear, well-lit, and fully visible.";
        } else if (err.message.includes("Failed to upload")) {
          errorMessage = err.message;
        } else {
          errorMessage = err.message;
        }
      } else if (err?.message) {
        // Handle other error formats
        errorMessage = err.message;
        if (
          err.message.includes("Invalid or expired verification token") ||
          err.message.includes("Please start a new verification process")
        ) {
          tokenExpired = true;
          setIsTokenExpired(true);
        }
      }

      if (type === VeerificationDocumentType.CNIC_FRONT) {
        setFrontImageError(errorMessage);
      } else if (type === VeerificationDocumentType.CNIC_BACK) {
        setBackImageError(errorMessage);
      }
    } finally {
      setUploadLoader(false);
      setLoadingImageType(null); // Remove loader on error or completion
    }
  };

  // Handle clearing front image
  const handleClearFront = () => {
    setFrontImage(null);
    setFrontImageError(null);
    // ✅ Remove from Redux when clearing
    dispatch(removeVerificationDocument(VeerificationDocumentType.CNIC_FRONT));
  };

  // Handle clearing back image
  const handleClearBack = () => {
    setBackImage(null);
    setBackImageError(null);
    // ✅ Remove from Redux when clearing
    dispatch(removeVerificationDocument(VeerificationDocumentType.CNIC_BACK));
  };

  return (
    <div className="w-full">
      <h1 className="text:md md:text-4xl font-bold 2xl:pb-4 text-left w-full">
        Verify your account
      </h1>
      <p
        className={`bg-[#F6F7FF] ${
          isPassed ? "mb-0" : "mb-4"
        } rounded-2xl p-2 md:p-4 text-[#717171] text-sm flex items-start gap-1`}
      >
        <span className="mt-0.2">
          <IoIosInformationCircle size={20} color="#3F51B5" />
        </span>
        <span className="text-xs md:text-base">
          To complete your verification, please upload a clear photo of your ID
          (front and back). We&apos;ll only use it temporarily to confirm your
          identity and match your face — nothing is stored or shared.
        </span>
      </p>
      {/* Error message above images */}
      {(frontImageError || backImageError) && (
        <p className="bg-[#FFEFEF] mb-4 rounded-2xl p-2 md:p-4 text-[#717171] text-sm flex items-start gap-1">
          <span className="mt-0.2">
            <IoCloseCircleSharp size={20} color="#EA6262" />
          </span>
          <span className="text-xs md:text-base">
            {frontImageError ? frontImageError : backImageError}
          </span>
        </p>
      )}
      {verificationStatus && uploadLoader && (
        <p className="bg-[#F6F7FF] mb-4 rounded-2xl p-2 md:p-4 text-[#717171] text-sm flex items-start gap-1">
          <span className="mt-0.2">
            <IoIosInformationCircle size={20} color="#3F51B5" />
          </span>
          <span className="text-xs md:text-base">{verificationStatus}</span>
        </p>
      )}
      <div className="flex flex-col md:flex-row items-center gap-2">
        <div className="w-full ">
          <FileUploader
            label="Front of ID card"
            image={frontImage}
            onSelect={handleUpload}
            onClear={handleClearFront}
            type={VeerificationDocumentType.CNIC_FRONT}
            setVerificationStatus={setVerificationStatus}
            isLoading={
              loadingImageType === VeerificationDocumentType.CNIC_FRONT
            }
          />
        </div>
        <div className="w-full ">
          <FileUploader
            label="Back of ID card"
            image={backImage}
            onSelect={handleUpload}
            onClear={handleClearBack}
            type={VeerificationDocumentType.CNIC_BACK}
            setVerificationStatus={setVerificationStatus}
            isLoading={loadingImageType === VeerificationDocumentType.CNIC_BACK}
          />
        </div>
      </div>
      <div className="w-full xl:w-auto">
        {/* Error message below front ID card */}
      </div>
      <div className="mt-4 2xl:mt-6 flex items-center gap-4">
        <Button
          onClick={() => router.back()}
          type="button"
          className="w-full bg-white text-[#3F51B5] border border-[#3F51B5] rounded-[40px]"
        >
          Back
        </Button>
        <Button
          onClick={() => {
            if (isTokenExpired) {
              // Navigate back to user-type page to restart verification
              router.push("/user-type");
            } else {
              router.push(
                `/verify/face-match?requestId=${requestId}&attemptType=${attemptType}`
              );
            }
          }}
          type="button"
          disabled={
            isTokenExpired
              ? false // Enable button when token is expired so user can restart
              : verificationDocuments.length !== 2 ||
                !frontImage ||
                !backImage ||
                frontImageError !== null ||
                backImageError !== null
          }
          className="w-full bg-[#3F51B5] text-white rounded-[40px] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isTokenExpired ? "Restart" : "Next"}
        </Button>
      </div>
    </div>
  );
}
