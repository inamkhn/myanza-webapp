"use client";
import {
  KYC_TOKEN_START_VERIFICATION_MUTATION,
  USER_VERIFICATION_STATUS,
} from "@/lib/graphql/apis";
import { useMutation, useSubscription } from "@apollo/client/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { VerificationBack } from "../icons";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

export const OpenFIleOrCameara = ({
  label,
  onFileSelect,
  frontSide,
  existingPreview,
}: {
  label: string;
  onFileSelect: (file: File, previewUrl: string) => void;
  frontSide?: string;
  existingPreview?: string | null;
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(
    existingPreview ?? null
  );

  const defaultIcon = (
    <svg
      width="27"
      height="28"
      viewBox="0 0 27 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M13.4998 0.416626C6.15317 0.416626 0.166504 6.40329 0.166504 13.75C0.166504 21.0966 6.15317 27.0833 13.4998 27.0833C20.8465 27.0833 26.8332 21.0966 26.8332 13.75C26.8332 6.40329 20.8465 0.416626 13.4998 0.416626ZM18.8332 14.75H14.4998V19.0833C14.4998 19.63 14.0465 20.0833 13.4998 20.0833C12.9532 20.0833 12.4998 19.63 12.4998 19.0833V14.75H8.1665C7.61984 14.75 7.1665 14.2966 7.1665 13.75C7.1665 13.2033 7.61984 12.75 8.1665 12.75H12.4998V8.41663C12.4998 7.86996 12.9532 7.41663 13.4998 7.41663C14.0465 7.41663 14.4998 7.86996 14.4998 8.41663V12.75H18.8332C19.3798 12.75 19.8332 13.2033 19.8332 13.75C19.8332 14.2966 19.3798 14.75 18.8332 14.75Z"
        fill="#3F51B5"
      />
    </svg>
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      onFileSelect(file, url);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div
        onClick={() => fileInputRef.current?.click()}
        className="w-full h-full flex items-center justify-center cursor-pointer"
      >
        {preview ? (
          <img
            src={preview}
            alt={label}
            className="w-full h-[180px] object-cover rounded-md px-5 py-1"
          />
        ) : (
          <div className="flex flex-col items-center justify-center">
            {defaultIcon}
            {frontSide === "FrontSide" ? (
              <>
                <h1 className="text-gray-400">Front of ID card</h1>
                <h1 className="text-gray-300 text-sm">Upload or capture</h1>
              </>
            ) : (
              <>
                <h1 className="text-gray-400">Back of ID card</h1>
                <h1 className="text-gray-300 text-sm">Upload or capture</h1>
              </>
            )}
          </div>
        )}
      </div>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={handleFileChange}
      />
    </div>
  );
};

export const VerificationWithCardId = () => {
  const params = useParams();
  const user = useSelector((state: RootState) => state.auth.user);
  const kyctoken = params?.session as string;
  const router = useRouter();
  const [isMobile, setIsMobile] = useState(false);
  console.log("Kyc Token Upload", kyctoken);
  console.log(user);
  const { data } = useSubscription(USER_VERIFICATION_STATUS, {
    variables: { userId: user?.profile?.id },
    skip: !user?.profile?.id, // Don't subscribe if user not loaded yet
  });

  console.log("user", data);

  useEffect(() => {
    const checkDevice = () => {
      const ua = navigator.userAgent.toLowerCase();
      const isMobileDevice =
        /iphone|ipad|ipod|android|blackberry|windows phone/.test(ua) ||
        window.innerWidth < 768;

      setIsMobile(isMobileDevice);
    };

    checkDevice();
    window.addEventListener("resize", checkDevice);

    return () => window.removeEventListener("resize", checkDevice);
  }, []);

  const [startVerification, { loading }] = useMutation(
    KYC_TOKEN_START_VERIFICATION_MUTATION
  );

  // Local state for both sides of ID
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState<string | null>(null);

  const [backImage, setBackImage] = useState<File | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);

  useEffect(() => {
    const kyycToken = localStorage.getItem("KYCToken");
    console.log("outsideIf", kyycToken);
    // if (kyycToken) {
    //   console.log("insideIf", kyycToken);
    //   startVerification({ variables: { token: kyycToken } });
    // }
  }, [kyctoken]);
  console.log("user", data);
  useEffect(() => {
    console.log("Datasss", data);
    // Handle cases where data may be undefined or userVerificationStatus doesn't exist
    // Protect against runtime and type errors
    if ((data as any)?.userVerificationStatus) {
      router.push(`/verify/waiting-verification`);
    }
  }, [data]);

  const handleUpload = async () => {
    const kyycToken = localStorage.getItem("KYCToken");
    if (kyycToken) {
      console.log("insideIf", kyycToken);
      startVerification({ variables: { token: kyycToken } });
    }
    // if (!frontImage || !backImage) {
    //   alert("Please upload both front and back images of your ID card.");
    //   return;
    // }

    // const formData = new FormData();
    // formData.append("front", frontImage);
    // formData.append("back", backImage);
    // formData.append("session", kyctoken);

    // try {
    //   const res = await fetch("/api/upload-kyc", {
    //     method: "POST",
    //     body: formData,
    //   });

    //   if (!res.ok) throw new Error("Upload failed");

    //   const data = await res.json();
    //   console.log("✅ Upload success:", data);

    // } catch (error) {
    //   console.error("❌ Upload error:", error);
    //   alert("Upload failed. Please try again.");
    // }

    router.push(`/verify/${kyctoken}/face-recognition`);
  };

  return (
    <div
      className={`relative w-full px-1  ${
        !isMobile ? "border border-gray-300 h-screen" : "h-[730px]"
      }`}
    >
      <div className="h-[50px] w-full"></div>

      {/* Header */}
      <div className="h-[50px] w-full flex justify-between items-center px-2 ">
        <div className="cursor-pointer" onClick={() => router.back()}>
          <VerificationBack />
        </div>
      </div>

      {/* Title */}
      <h1 className="text-lg font-bold px-5 text-black">Verify your account</h1>

      <div className="w-full py-5 px-2 flex flex-col gap-5">
        <div className="bg-pink-100 w-full rounded-2xl p-5 hidden gap-2">
          <div className="w-[10%] ">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 2C6.49 2 2 6.49 2 12C2 17.51 6.49 22 12 22C17.51 22 22 17.51 22 12C22 6.49 17.51 2 12 2ZM15.36 14.3C15.65 14.59 15.65 15.07 15.36 15.36C15.21 15.51 15.02 15.58 14.83 15.58C14.64 15.58 14.45 15.51 14.3 15.36L12 13.06L9.7 15.36C9.55 15.51 9.36 15.58 9.17 15.58C8.98 15.58 8.79 15.51 8.64 15.36C8.35 15.07 8.35 14.59 8.64 14.3L10.94 12L8.64 9.7C8.35 9.41 8.35 8.93 8.64 8.64C8.93 8.35 9.41 8.35 9.7 8.64L12 10.94L14.3 8.64C14.59 8.35 15.07 8.35 15.36 8.64C15.65 8.93 15.65 9.41 15.36 9.7L13.06 12L15.36 14.3Z"
                fill="#EA6262"
              />
            </svg>
          </div>
          <p className="text-xs text-gray-400">
            We couldn’t verify your ID. Make sure the images are well-lit, not
            blurry, and show both sides of the card.
          </p>
        </div>

        {/* Front */}
        <div
          className={`border border-gray-300 flex flex-col justify-center items-center rounded-2xl w-full h-[200px] ${
            frontPreview ? "px-2 py-2" : "px-10 py-16"
          }  cursor-pointer`}
        >
          <OpenFIleOrCameara
            label="Front of ID card"
            onFileSelect={(file, previewUrl) => {
              setFrontImage(file);
              setFrontPreview(previewUrl);
            }}
            frontSide={"FrontSide"}
            existingPreview={frontPreview}
          />
        </div>

        {/* Back */}
        <div
          className={`border border-gray-300 flex flex-col justify-center items-center rounded-2xl w-full ${
            backPreview ? "px-2 py-2" : "px-10 py-16"
          } cursor-pointer`}
        >
          <OpenFIleOrCameara
            label="Back of ID card"
            onFileSelect={(file, previewUrl) => {
              setBackImage(file);
              setBackPreview(previewUrl);
            }}
            frontSide={"BackSide"}
            existingPreview={backPreview}
          />
        </div>

        <button
          disabled={loading}
          onClick={handleUpload}
          className={`text-white text-sm bg-[#3F51B5] rounded-full p-3 focus:outline-none disabled:bg-gray-400 absolute ${
            isMobile ? "bottom-5" : "bottom-2"
          } left-0 w-full max-w-sm`}
        >
          {loading ? "Uploading..." : "Next"}
        </button>
      </div>
    </div>
  );
};
