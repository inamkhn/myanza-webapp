"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import Cropper from "react-easy-crop";
import { getCroppedImg } from "@/lib/cropImage";
import { FaceAngle, VeerificationDocumentType } from "@/utils/enum";
import { getImageUrl } from "@/utils/Helper";
import { RiDeleteBin5Line, RiCameraLine, RiImageLine } from "react-icons/ri";
import Toast from "../TostComponent";
import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import { useSubscription } from "@apollo/client/react";
import { VERIFY_VERIFICATION_SUBSCRIPTION } from "@/lib/graphql/apis";

// Payload returned to parent when a document is selected & cropped
export type VerificationUploadPayload = {
  file: File; // cropped file to send to API
  preview: string; // base64 preview for frontend
  type: VeerificationDocumentType; // which document (front / back / etc.)
  cropX?: number; // X coordinate of crop area
  cropY?: number; // Y coordinate of crop area
  cropWidth?: number; // Width of crop area
  cropHeight?: number; // Height of crop area
  faceAngle?: FaceAngle | null;
};

export type FileUploaderProps = {
  label: string;
  image: string | null; // preview image (base64 or URL)
  onSelect: (payload: VerificationUploadPayload) => void;
  /** Optional callback when image is cleared/removed */
  onClear?: () => void;
  /** Optional crop shape, defaults to rectangular */
  cropShape?: "rect" | "round";
  /** Optional aspect ratio, defaults to ID-card style (wide) */
  aspect?: number;
  type: VeerificationDocumentType;
  faceAngle?: FaceAngle | null;
  setVerificationStatus?: (status: string) => void;
  /** When true, show a loader overlay on the image (e.g. while upload API is in progress) */
  isLoading?: boolean;
};

export default function FileUploader({
  label,
  image,
  onSelect,
  onClear,
  cropShape = "rect",
  aspect = 1.585,
  type,
  faceAngle,
  setVerificationStatus,
  isLoading = false,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [copyToastVisible, setCopyToastVisible] = useState<boolean>(false);
  const [cameraToastVisible, setCameraToastVisible] = useState<string>("");
  // Local state for cropping
  const [showCropper, setShowCropper] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.9); // Start at 1x zoom to fit the card properly
  const [rotation, setRotation] = useState(0); // ✅ Rotation state (0-360 degrees)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [startSubscription, setStartSubscription] = useState(false);
  console.log("startSubscription", startSubscription);

  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // ✅ Hooks must be called at the top level of the component
  const user = useSelector((state: RootState) => state.auth.user);
  // ✅ Check if Redux is rehydrated
  const rehydrated =
    useSelector((state: RootState) => (state as any)._persist?.rehydrated) ??
    true;

  // ✅ Get userId from user profile
  const userId = user?.profile?.id;

  // ✅ Subscription at component level
  const { data: verificationStatus, error: subscriptionError } =
    useSubscription<any>(VERIFY_VERIFICATION_SUBSCRIPTION, {
      variables: { userId: userId ?? "" },
      skip: !startSubscription || !rehydrated || !userId,
    });

  console.log("verificationStatus", verificationStatus);
  console.log("startSubscription", startSubscription);
  console.log("userId", userId);

  // ✅ Log subscription data when it changes
  useEffect(() => {
    if (verificationStatus) {
      console.log("verificationStatus", verificationStatus);
      setVerificationStatus?.(
        verificationStatus?.identityValidityCheckingStatus?.message || ""
      );
    }
    if (subscriptionError) {
      console.error("subscriptionError", subscriptionError);
    }
  }, [verificationStatus, subscriptionError]);

  // Show menu when box is clicked
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Start the subscription
    setStartSubscription(true);
    // ✅ Now we can use the values from hooks that were called at the top leve
    if (isMobile) {
      setShowMenu(true);
    } else {
      inputRef.current?.click();
    }
  };

  // Handle gallery selection
  const handleGalleryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    // Small delay to ensure menu closes first
    setTimeout(() => {
      inputRef.current?.click();
    }, 100);
  };

  // Handle camera selection
  const handleCameraClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);

    if (!isMobile) {
      setCameraToastVisible(
        "Camera capture is only supported on mobile devices"
      );
      return;
    }

    cameraInputRef.current?.click();
  };

  // Add event listener for closing menu
  useEffect(() => {
    if (showMenu) {
      const handleMenuClose = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setShowMenu(false);
        }
      };
      document.addEventListener("mousedown", handleMenuClose);
      return () => {
        document.removeEventListener("mousedown", handleMenuClose);
      };
    }
  }, [showMenu]);

  // When crop completes, store pixel area
  const onCropComplete = useCallback(
    (_: any, area: { x: number; y: number; width: number; height: number }) => {
      // ✅ Ensure crop coordinates are never negative (clamp to 0 minimum)
      setCroppedAreaPixels({
        x: Math.max(0, area.x),
        y: Math.max(0, area.y),
        width: area.width,
        height: area.height,
      });
    },
    []
  );

  // Handle file selection and open cropper
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result) {
        setImageSrc(reader.result as string);
        setShowCropper(true);
      }
    };
    reader.readAsDataURL(file);
  };

  // Convert base64 data URL to File
  const dataUrlToFile = (dataUrl: string, fileName: string): File => {
    const arr = dataUrl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], fileName, { type: mime });
  };

  // Apply crop and send back to parent
  const handleCropSave = async () => {
    if (!imageSrc || !croppedAreaPixels || !selectedFile) return;
    try {
      // Get cropped base64 with rotation
      const croppedBase64 = await getCroppedImg(
        imageSrc,
        croppedAreaPixels,
        rotation
      );

      // Convert to File so backend receives only the cropped area
      const croppedFile = dataUrlToFile(croppedBase64, selectedFile.name);

      // ✅ Validate the file was created correctly
      if (!(croppedFile instanceof File)) {
        console.error("❌ Failed to create File object from cropped image");
        return;
      }

      // ✅ Ensure crop coordinates are never negative (clamp to 0 minimum)
      const safeCropX = Math.max(0, croppedAreaPixels.x);
      const safeCropY = Math.max(0, croppedAreaPixels.y);

      // Notify parent with file, preview, type, and crop coordinates
      onSelect({
        file: croppedFile,
        preview: croppedBase64,
        type,
        faceAngle,
      });

      // Reset state
      setShowCropper(false);
      setImageSrc(null);
      setSelectedFile(null);
      setZoom(0.55); // Reset to initial zoom
      setRotation(0); // ✅ Reset rotation
      setCrop({ x: 0, y: 0 });
      setCroppedAreaPixels(null);
      // ✅ Reset input value so user can upload again if needed
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      if (cameraInputRef.current) {
        cameraInputRef.current.value = "";
      }
    } catch (err) {
      console.error("Failed to crop image", err);
    }
  };

  // Reset and close cropper
  const handleCancel = () => {
    setShowCropper(false);
    setImageSrc(null);
    setSelectedFile(null);
    setCroppedAreaPixels(null);
    setZoom(0.55); // Reset to initial zoom
    setRotation(0); // ✅ Reset rotation
    setCrop({ x: 0, y: 0 });
    // ✅ Reset input value so user can upload the same file again
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
  };

  // Handle clearing image (when cross button is clicked)
  const handleClear = () => {
    // ✅ Reset input value so user can upload again
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
    // ✅ Reset all state
    setShowCropper(false);
    setImageSrc(null);
    setSelectedFile(null);
    setCroppedAreaPixels(null);
    setZoom(0.55);
    setRotation(0); // ✅ Reset rotation
    setCrop({ x: 0, y: 0 });
    // Call parent's onClear callback
    if (onClear) {
      onClear();
    }
  };

  return (
    <div className="w-full relative">
      {/* Gallery input - NO capture attribute */}
      <input
        type="file"
        ref={inputRef}
        onChange={handleChange}
        className="absolute opacity-0 pointer-events-none"
        accept="image/*"
        id="gallery-input"
      />
      {/* Camera input - WITH capture attribute */}
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleChange}
        accept="image/*"
        capture="environment"
        className="absolute opacity-0 pointer-events-none"
      />

      <div
        className={`border border-[#C6C6C6] rounded-2xl w-full  h-[150px] xl:h-[213px] flex flex-col items-center justify-center cursor-pointer overflow-hidden relative ${
          image ? "p-1 " : "px-4 py-2 text-[#AAAAAA]"
        }`}
      >
        {image ? (
          <>
            <div onClick={handleClick} className="w-full h-full relative">
              {/* ✅ Show image from response or preview */}
              {image.startsWith("data:") || image.startsWith("blob:") ? (
                <img
                  src={getImageUrl(image)}
                  alt={
                    label === "Front of ID card"
                      ? "Front of ID card"
                      : "Back of ID card"
                  }
                  className="object-fill w-full h-full rounded-lg"
                />
              ) : (
                <img
                  src={getImageUrl(image)}
                  alt={
                    label === "Front of ID card"
                      ? "Front of ID card"
                      : "Back of ID card"
                  }
                  className="object-fill w-full h-full rounded-lg"
                />
              )}
              {/* Loader overlay when upload API is in progress */}
              {isLoading && (
                <div
                  className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 z-[5]"
                  aria-hidden
                >
                  <div className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            {/* Cross button to remove image */}
            {onClear && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleClear();
                }}
                className="absolute top-2 right-2 bg-white   rounded-full w-7 h-7 flex items-center justify-center shadow-lg transition-colors z-10"
                type="button"
                aria-label="Remove image"
              >
                <RiDeleteBin5Line size={16} color="red" />
              </button>
            )}
          </>
        ) : (
          <div className="relative">
            <div
              onClick={handleClick}
              className="w-full h-full flex flex-col items-center justify-center"
            >
              <span className="bg-[#3F51B5] w-8 h-8  rounded-full flex items-center justify-center text-white text-xl font-semibold mb-1">
                +
              </span>
              <span className="text-lg font-medium">{label}</span>
              <span className="text-sm">upload or capture</span>
            </div>
            {/* Upload Menu */}
            {showMenu && (
              <div
                ref={menuRef}
                className="absolute  top-0 left-1/2 transform -translate-x-1/2 mb-2 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-999 min-w-[180px]"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={handleCameraClick}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-100 transition-colors text-left"
                  type="button"
                  aria-label="Open camera"
                >
                  <RiCameraLine size={20} className="text-[#3F51B5]" />
                  <span className="text-gray-700 font-medium">Camera</span>
                </button>
                <button
                  onClick={handleGalleryClick}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-100 transition-colors text-left"
                  type="button"
                  aria-label="Open gallery"
                >
                  <RiImageLine size={20} className="text-[#3F51B5]" />
                  <span className="text-gray-700 font-medium">Gallery</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Crop Modal (same UX style as profile image / cover image) */}
      {showCropper && imageSrc && (
        <div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.8)" }}
          // onClick={handleCancel}
        >
          <div
            className={`relative rounded-2xl overflow-hidden
              w-[90vw] h-[55vw]
              sm:w-[500px] sm:h-[315px]
              md:w-[550px] md:h-[350px]
              lg:w-[650px] lg:h-[410px]
              max-w-[95vw] max-h-[80vh]
            `}
            onClick={(e) => e.stopPropagation()}
          >
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={1.585} // ✅ CNIC ratio
              cropShape="rect"
              objectFit="contain" // ✅ FIXES HEIGHT ISSUE
              minZoom={0.1} // ✅ Allows vertical drag
              maxZoom={3}
              restrictPosition={false} // ✅ Important for freedom
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
              onCropComplete={onCropComplete}
            />
          </div>

          {/* Zoom and Rotation Controls */}
          <div className="flex gap-1 md:gap-6 mt-4 items-center">
            {/* Zoom Controls */}
            <div className="flex gap-1 md:gap-4 items-center">
              <span className="text-white text-xs md:text-sm font-medium">
                Zoom:
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => Math.max(0.5, z - 0.1));
                }}
                className="bg-gray-200 px-2 py-2 md:px-3 md:py-2 rounded-full md:text-lg text-sm"
              >
                ➖
              </button>
              <span className="text-white font-semibold">
                {zoom.toFixed(1)}x
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => Math.min(3, z + 0.1));
                }}
                className="bg-gray-200 px-2 py-2 md:px-3 md:py-2 rounded-full md:text-lg text-sm"
              >
                ➕
              </button>
            </div>

            {/* Rotation Controls */}
            <div className="flex gap-1 md:gap-4 items-center">
              <span className="text-white text-xs md:text-sm font-medium">
                Rotate:
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setRotation((r) => (r - 90 + 360) % 360); // Rotate left (counter-clockwise)
                }}
                className="bg-gray-200 px-2 py-2 md:px-3 md:py-2 rounded-full md:text-lg text-sm"
                title="Rotate left"
              >
                ↶
              </button>
              <span className="text-white text-xs md:text-sm font-semibold">
                {rotation}°
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setRotation((r) => (r + 90) % 360); // Rotate right (clockwise)
                }}
                className="bg-gray-200 px-2 py-2 md:px-3 md:py-2 rounded-full md:text-lg text-sm"
                title="Rotate right"
              >
                ↷
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-1 md:gap-4 mt-4">
            <button
              onClick={handleCancel}
              className="bg-gray-400 text-white px-4 py-2 rounded-full"
            >
              Cancel
            </button>
            <button
              onClick={handleCropSave}
              className="bg-[#3F51B5] text-white px-4 py-2 rounded-full"
            >
              Crop & Save
            </button>
          </div>
          {copyToastVisible && (
            <Toast
              message={cameraToastVisible}
              onClose={() => setCopyToastVisible(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
