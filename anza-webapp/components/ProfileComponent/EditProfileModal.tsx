"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { CameraProfileIcon, CloseIcon } from "@/components/icons";
import { MenuDeleteIcon } from "@/components/MenuIcon";
import Image from "next/image";
import Cropper from "react-easy-crop";
import { getCroppedImg } from "@/lib/cropImage"; // we'll create helper
import {
  UPDATE_PROFILE,
  UPDATE_COVER_IMAGE,
  UPDATE_LOCATION_MUTATION,
  REMOVE_PROFILE_IMAGE_MUTATION,
  UPDATE_COVER_IMAGE_MUTATION,
} from "@/lib/graphql/apis";
import { useMutation } from "@apollo/client/react";
import { useDispatch, useSelector } from "react-redux";
import { setUser, UserProfile } from "@/redux/store/slices/authSlices";
import { RootState } from "@/redux/store";
import { getSafeImageUrl } from "@/utils/Helper";
import { RxCross2 } from "react-icons/rx";

interface EditProfileModalProps {
  onClose: () => void;
}

type UpdateCoverImageResponse = {
  updateCoverImage: {
    coverImage: string;
  };
};

type UpdateCoverImageVars = {
  coverImage: File;
  coverCropX: number;
  coverCropY: number;
  coverCropWidth: number;
  coverCropHeight: number;
};

const EditProfileModal: React.FC<EditProfileModalProps> = ({ onClose }) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const BIO_MAX = 160;
  const [showCropper, setShowCropper] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [avatar, setAvatar] = useState(user?.profile?.profileImage || "");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.2);
  const [name, setName] = useState(user?.profile?.name || "");
  const [bio, setBio] = useState((user?.profile?.bio || "").slice(0, BIO_MAX));
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [location, setLocation] = useState<string>(
    user?.profile?.location || "",
  );
  const [website, setWebsite] = useState<string>(user?.profile?.website || "");
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [avatarCropPixels, setAvatarCropPixels] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [imageDisplaySize, setImageDisplaySize] = useState<{
    width: number;
    height: number;
  }>();
  const [loading, setLoading] = useState<boolean>(false);
  const [isCoverCrop, setIsCoverCrop] = useState<boolean>(false);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [locationError, setLocationError] = useState<string>("");
  const [coverRemoved, setCoverRemoved] = useState<boolean>(false);
  const [showCoverActionsMobile, setShowCoverActionsMobile] =
    useState<boolean>(false);
  const [showAvatarActionsMobile, setShowAvatarActionsMobile] =
    useState<boolean>(false);
  const coverActionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const avatarActionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const coverRevealedAtRef = useRef<number>(0);
  const avatarRevealedAtRef = useRef<number>(0);

  const dispatch = useDispatch();
  const currentUser = useSelector((state: any) => state.auth.user);

  useEffect(() => {
    return () => {
      if (coverActionsTimerRef.current) {
        clearTimeout(coverActionsTimerRef.current);
      }
      if (avatarActionsTimerRef.current) {
        clearTimeout(avatarActionsTimerRef.current);
      }
    };
  }, []);

  const revealCoverActionsMobile = () => {
    setShowCoverActionsMobile((prev) => {
      // Only set "revealed at" when opening for first time
      if (!prev) coverRevealedAtRef.current = Date.now();
      return true;
    });

    // Always refresh timer so it stays visible briefly
    if (coverActionsTimerRef.current) clearTimeout(coverActionsTimerRef.current);
    coverActionsTimerRef.current = setTimeout(() => {
      setShowCoverActionsMobile(false);
    }, 1500);
  };

  const revealAvatarActionsMobile = () => {
    setShowAvatarActionsMobile((prev) => {
      if (!prev) avatarRevealedAtRef.current = Date.now();
      return true;
    });
    if (avatarActionsTimerRef.current)
      clearTimeout(avatarActionsTimerRef.current);
    avatarActionsTimerRef.current = setTimeout(() => {
      setShowAvatarActionsMobile(false);
    }, 1500);
  };

  // Update Profile Mutation
  const [updateProfile, { loading: saving }] = useMutation(UPDATE_PROFILE);
  // Remove Profile Image Mutation
  const [
    removeProfileImage,
    { loading: removingProfileImage, error: removeProfileImageError },
  ] = useMutation<{ removeProfile: boolean }>(REMOVE_PROFILE_IMAGE_MUTATION);

  // Update Cover Image Mutation
  const [
    removeCoverImage,
    { loading: removingCoverImage, error: removeCoverImageError },
  ] = useMutation<{ removeCoverImage: boolean }>(UPDATE_COVER_IMAGE_MUTATION);

  // Update Cover Image Mutation
  const [updateCoverImage] = useMutation<
    UpdateCoverImageResponse,
    UpdateCoverImageVars
  >(UPDATE_COVER_IMAGE);
  const [updateLocation, { loading: locationLoading }] = useMutation<{
    verifiedLocation: {
      success: boolean;
      location?: string;
      message?: string;
    };
  }>(UPDATE_LOCATION_MUTATION);

  const onFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "avatar" | "cover",
  ) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (type === "cover") {
        setPendingCoverFile(file);
      } else {
        setPendingAvatarFile(file);
      }
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        if (type === "avatar") {
          setImageSrc(reader.result as string);
          setShowCropper(true);
          setIsCoverCrop(false);
        } else {
          setImageSrc(reader.result as string);
          setShowCropper(true);
          setIsCoverCrop(true);
        }
      };
    }
  };

  const onCropComplete = useCallback((_: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleCropSave = async () => {
    try {
      if (!imageSrc || !croppedAreaPixels) return;

      const image: HTMLImageElement = new window.Image();
      image.src = imageSrc;

      image.onload = async () => {
        const { naturalWidth, naturalHeight } = image;

        const correctedCrop = {
          x: Math.floor(croppedAreaPixels.x),
          y: Math.floor(croppedAreaPixels.y),
          width: Math.floor(croppedAreaPixels.width),
          height: Math.floor(croppedAreaPixels.height),
        };

        // Clamp inside image bounds
        correctedCrop.width = Math.min(
          correctedCrop.width,
          naturalWidth - correctedCrop.x,
        );
        correctedCrop.height = Math.min(
          correctedCrop.height,
          naturalHeight - correctedCrop.y,
        );


        // ✅ If it's cover → upload ORIGINAL file + crop coordinates (avoid double-crop mismatch)

        if (isCoverCrop) {
          try {
            setLoading(true); // ✅ show loader
            const file = pendingCoverFile;
            if (!file) {
              console.error("No pending cover file found for upload.");
              return;
            }

            const { data } = await updateCoverImage({
              variables: {
                coverImage: file,
                coverCropX: correctedCrop.x,
                coverCropY: correctedCrop.y,
                coverCropWidth: correctedCrop.width,
                coverCropHeight: correctedCrop.height,
              },
            });

            // if (data?.updateCoverImage?.coverImage) {
            //   setCoverSrc(data.updateCoverImage.coverImage); // ✅ show image from API response
            // }
            if (data?.updateCoverImage?.coverImage) {
              const nextUser = {
                ...currentUser,
                profile: {
                  ...currentUser?.profile,
                  coverImage: data.updateCoverImage.coverImage, // 👈 Correct field
                },
              };

              dispatch(setUser(nextUser));
              setCoverRemoved(false);
            }

            setShowCropper(false);
            setPendingCoverFile(null);
          } catch (err) {
            console.error("Failed to update cover:", err);
          } finally {
            setLoading(false); // ✅ hide loader
          }
        } else {
          // Avatar: keep cropped base64 only for preview; upload ORIGINAL file + crop coords on Save
          const croppedImage = await getCroppedImg(imageSrc, correctedCrop);
          setAvatar(croppedImage);
          setAvatarCropPixels(correctedCrop);
          setShowCropper(false);
        }
      };
    } catch (e) {
      console.error(e);
    }
  };

  const dataUrlToFile = (dataUrl: string, filename: string): File => {
    // more robust conversion to avoid empty object uploads
    const arr = dataUrl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  };

  // Handle Save Profile
  const handleSave = async () => {
    try {
      setErrorMsg("");

      let file: File | undefined;
      let scaledCrop:
        | { x: number; y: number; width: number; height: number }
        | undefined;

      // Avatar upload: use ORIGINAL picked file + crop coords (avoid double-crop mismatch)
      if (pendingAvatarFile && avatarCropPixels) {
        file = pendingAvatarFile;
        scaledCrop = avatarCropPixels;
      } else if (avatar && avatar.startsWith("data:")) {
        // Fallback/legacy: if we only have base64 (no original file), upload base64 as file (no crop coords)
        file = dataUrlToFile(avatar, "avatar.png");
        scaledCrop = undefined;
      }

      const variables: any = {
        name: name || undefined,
        bio: bio || undefined,
        location: location || undefined,
        website: website || undefined,
        profileCropX: scaledCrop?.x,
        profileCropY: scaledCrop?.y,
        profileCropWidth: scaledCrop?.width,
        profileCropHeight: scaledCrop?.height,
      };

      if (file) variables.profileImage = file;

      const { data } = await updateProfile({ variables });

      const updated = (data as any)?.updateUserProfile;
      if (updated) {
        const currentProfile = currentUser?.profile;

        const nextUserProfile: UserProfile = {
          ...currentProfile,
          id: updated.id,
          bio: updated.bio,
          name: updated.name,
          username: updated.username,
          verified: updated.verified,
          email: currentProfile?.email ?? "",
          location: updated.location ?? currentProfile?.location ?? null,
          profileImage:
            updated.profileImage ?? currentProfile?.profileImage ?? null,

          // keep existing values if not returned by mutation
          coverImage: currentProfile?.coverImage ?? null,
          website: currentProfile?.website ?? null,
          followers: currentProfile?.followers ?? 0,
          following: currentProfile?.following ?? 0,
          roles: currentProfile?.roles ?? [],
          companies: currentProfile?.companies ?? [],
          createdAt: currentProfile?.createdAt ?? "",
        };

        dispatch(setUser({ profile: nextUserProfile }));
      }

      setPendingAvatarFile(null);
      setAvatarCropPixels(null);
      onClose();
    } catch (e) {
      console.error(e);
      setErrorMsg(
        (e as any)?.message || "Failed to update profile. Please try again.",
      );
    }
  };

  // Handle Remove Profile Image
  const handleRemoveProfileImage = async () => {
    try {
      setLoading(true);
      const { data } = await removeProfileImage();
      if (data?.removeProfile) {
        dispatch(
          setUser({
            ...currentUser,
            profile: { ...currentUser?.profile, profileImage: undefined },
          }),
        );
        setAvatar("");
        setShowCropper(false);
      }
    } catch (e) {
      console.error(e);
      setErrorMsg(
        (e as any)?.message ||
        "Failed to remove profile image. Please try again.",
      );
    }
  };

  // Handle Remove Cover Image
  const handleRemoveCoverImage = async () => {
    try {
      setCoverRemoved(true);
      const { data } = await removeCoverImage();
      if (data?.removeCoverImage) {
        setCoverRemoved(false);
        dispatch(
          setUser({
            ...currentUser,
            profile: { ...currentUser?.profile, coverImage: undefined },
          }),
        );
      }
    } catch (e) {
      console.error(e);
      setErrorMsg(
        (e as any)?.message ||
        "Failed to remove cover image. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50  bg-opacity-50 flex items-center justify-center">
      {/* Background overlay to close main modal */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Main Profile Modal */}
      <div
        className="relative bg-white rounded-2xl w-full max-w-xl overflow-hidden z-10"
        onClick={(e) => e.stopPropagation()} // prevent clicks inside from closing
      >
        {/* Header */}


        {/* Error Banner */}
        {errorMsg && (
          <div className="px-4">
            <p className="text-sm text-red-600">{errorMsg}</p>
          </div>
        )}

        {/* Cover + Avatar */}
        <div className="relative">
          <div
            className="relative group"
            onPointerDown={revealCoverActionsMobile}
            onTouchStart={revealCoverActionsMobile}
            onClick={revealCoverActionsMobile}
          >
            {currentUser?.profile?.coverImage && !coverRemoved ? (
              <Image
                src={getSafeImageUrl(currentUser.profile.coverImage)}
                width={1000}
                height={1000}
                alt=""
                className="w-full h-50 object-cover"
                unoptimized
              />
            ) : (
              <div className="w-full h-50 bg-[#CDCDCD]"></div>
            )}
            {/* Cover actions: desktop hover + mobile tap-to-show */}
            {currentUser?.profile?.coverImage && !coverRemoved && (
              <div
                className={
                  showCoverActionsMobile
                    ? "absolute inset-0 bg-black/40 flex md:hidden opacity-100 items-center justify-center gap-3 z-40"
                    : "absolute inset-0 bg-black/40 hidden md:flex md:opacity-0 md:group-hover:opacity-100 transition-opacity items-center justify-center gap-3 z-40"
                }
              >
                <label className=" rounded-full cursor-pointer p-2 flex items-center justify-center ">
                  <CameraProfileIcon />
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => onFileChange(e, "cover")}
                  />
                </label>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    // Prevent same tap from both revealing and deleting on mobile
                    if (Date.now() - coverRevealedAtRef.current < 350) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setCoverRemoved(true);
                    handleRemoveCoverImage();
                  }}
                  className="bg-white rounded-full p-2 flex items-center justify-center shadow   opacity-80 "
                  aria-label="Remove cover"
                >
                  <RxCross2 className="w-4 h-4 text-btnColor" />
                </button>
              </div>
            )}
            {/* Camera only when no cover (no hover overlay) */}
            {(!currentUser?.profile?.coverImage || coverRemoved) && (
              <label className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 rounded-full cursor-pointer p-2">
                <CameraProfileIcon />
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => onFileChange(e, "cover")}
                />
              </label>
            )}
          </div>

          {/* Avatar */}
          <div className="absolute -bottom-12 left-6">
            <div
              className="relative group"
              onPointerDown={revealAvatarActionsMobile}
              onTouchStart={revealAvatarActionsMobile}
              onClick={revealAvatarActionsMobile}
            >
              {avatar ? (
                <Image
                  src={getSafeImageUrl(avatar)}
                  alt="Avatar"
                  className="w-24 h-24 rounded-full border-1 border-white object-cover"
                  width={100}
                  height={100}
                  unoptimized
                />
              ) : (
                <div className="w-24 h-24 rounded-full border-1 border-white object-cover bg-[#CDCDCD]"></div>
              )}
              {avatar && (
                <div
                  className={
                    showAvatarActionsMobile
                      ? "absolute inset-0 rounded-full bg-black/10 flex md:hidden opacity-100 items-center justify-center z-40"
                      : "absolute inset-0 rounded-full bg-black/10 hidden md:flex md:opacity-0 md:group-hover:opacity-100 transition-opacity items-center justify-center z-40"
                  }
                  aria-hidden
                >
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      // Prevent same tap from both revealing and deleting on mobile
                      if (Date.now() - avatarRevealedAtRef.current < 350) return;
                      e.preventDefault();
                      e.stopPropagation();
                      handleRemoveProfileImage();
                    }}
                    className="w-6 h-6 bg-white rounded-full p-1.5 flex items-center justify-center shadow   opacity-80 "
                    aria-label="Remove avatar"
                  >
                    <RxCross2 className="w-4 h-4 text-btnColor" />
                  </button>
                </div>
              )}
              <label className="absolute bottom-0 -right-3 z-50 rounded-full cursor-pointer p-1 ">
                <CameraProfileIcon />
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => onFileChange(e, "avatar")}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="pt-16 px-4 pb-6">
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              type="text"
              placeholder="Name"
              className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 text-[#1C1C1C] outline-none focus:outline-none focus:ring-0 focus:border-[#AAAAAA]"
            />
            <textarea
              value={bio}
              maxLength={BIO_MAX}
              onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
              placeholder="Bio"
              className="w-full border border-[#AAAAAA] rounded-md px-4 py-2 text-[#1C1C1C] resize-none outline-none focus:outline-none focus:ring-0 focus:border-[#AAAAAA]"
              rows={3}
            />
            <div className="text-xs text-gray-500 text-right">
              {bio.length}/{BIO_MAX}
            </div>
            <div>
              {/* Wrapper so pin button stays centered on input when error appears below */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Location"
                  className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 pr-20 text-[#1C1C1C] outline-none focus:outline-none focus:ring-0 focus:border-[#AAAAAA]"
                  value={location}
                  readOnly
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!navigator.geolocation) {
                      setLocationError(
                        "Geolocation is not supported by your browser.",
                      );
                      return;
                    }
                    if (typeof window !== "undefined" && !window.isSecureContext) {
                      setLocationError(
                        "Location requires a secure connection (HTTPS). Please open My Anza on HTTPS and try again.",
                      );
                      return;
                    }

                    setLocationError("");

                    try {
                      // Directly get location with cached data allowed
                      const position = await new Promise<GeolocationPosition>(
                        (resolve, reject) => {
                          navigator.geolocation.getCurrentPosition(
                            resolve,
                            reject,
                            {
                              enableHighAccuracy: true,
                              timeout: 15000, // 15 seconds
                              maximumAge: 0,
                            },
                          );
                        },
                      );

                      const { latitude, longitude } = position.coords;

                      // Send directly to API
                      const { data } = await updateLocation({
                        variables: { latitude, longitude },
                      });

                      if (data?.verifiedLocation?.success) {
                        // Update location field with location string from API response
                        if (data.verifiedLocation.location) {
                          setLocation(data.verifiedLocation.location);
                        } else {
                          // Fallback to coordinates if location string not provided
                          setLocation(
                            `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
                          );
                        }
                        setLocationError("");
                      } else {
                        setLocationError(
                          data?.verifiedLocation?.message ||
                          "Failed to verify location.",
                        );
                      }
                    } catch (err: any) {
                      console.error("Location error:", err);
                      let errorMessage =
                        "Failed to get location. Please try again.";

                      if (err?.code === err.PERMISSION_DENIED) {
                        errorMessage =
                          "Location access denied. Please enable location permissions in your browser settings.";
                      } else if (err?.code === err.POSITION_UNAVAILABLE) {
                        errorMessage =
                          "Location information unavailable. Please try again.";
                      } else if (err?.code === err.TIMEOUT) {
                        errorMessage =
                          "Location request timed out. Please try again.";
                      } else if (err?.message) {
                        errorMessage = err.message;
                      }

                      setLocationError(errorMessage);
                    }
                  }}
                  disabled={locationLoading}
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-btnColor text-white text-xs px-3 py-1 rounded-full hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {locationLoading ? "..." : "📍"}
                </button>
              </div>
              {locationError && (
                <div className="text-xs text-red-600 mt-1 px-4 whitespace-pre-line">
                  {locationError.split("\n").map((line, index) => (
                    <p key={index}>{line}</p>
                  ))}
                </div>
              )}
            </div>
            <input
              type="text"
              placeholder="Website"
              className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 text-[#1C1C1C] outline-none focus:outline-none focus:ring-0 focus:border-[#AAAAAA]"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="bg-white border border-[#C6C6C6] text-[#1C1C1C] px-4 py-1.5 rounded-full text-sm font-medium hover:bg-gray-50"
              >
                Close
              </button>
              <button
                className="text-white bg-btnColor px-4 py-1.5 rounded-full text-sm disabled:opacity-50"
                type="button"
                disabled={saving}
                onClick={handleSave}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Crop Modal */}
      {showCropper && (
        <div
          className="fixed inset-0 bg-opacity-50 z-50 flex flex-col items-center justify-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        >
          <div
            className="relative rounded-2xl overflow-hidden"
            style={{
              width: isCoverCrop ? "min(90vw, 750px)" : "350px",
              height: isCoverCrop ? "280px" : "350px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Cropper
              image={imageSrc!}
              crop={crop}
              zoom={zoom}
              minZoom={0.9}
              maxZoom={3}
              cropShape={isCoverCrop ? "rect" : "round"}
              aspect={isCoverCrop ? 3 / 1 : 1}
              objectFit={isCoverCrop ? "horizontal-cover" : "cover"}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              onMediaLoaded={(mediaSize) => {
                setImageDisplaySize({
                  width: mediaSize.naturalWidth,
                  height: mediaSize.naturalHeight,
                });

                if (isCoverCrop) {
                  const containerW = Math.min(window.innerWidth * 0.9, 600);
                  const containerH = 240;
                  const renderedH = (mediaSize.naturalHeight / mediaSize.naturalWidth) * containerW;
                  const computed = containerH / renderedH;
                  setZoom(Math.min(computed, 1));
                } else {
                  setZoom(1);
                }
              }}
            />
          </div>

          {/* Zoom Controls */}
          <div className="flex gap-4 mt-4 items-center">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setZoom((z) => Math.max(0.9, +(z - 0.1).toFixed(1)));
              }}
              className="bg-gray-200 px-3 py-2 rounded-full text-lg"
            >
              ➖
            </button>
            <span className="text-white font-semibold">{zoom.toFixed(1)}x</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setZoom((z) => Math.min(3, +(z + 0.1).toFixed(1)));
              }}
              className="bg-gray-200 px-3 py-2 rounded-full text-lg"
            >
              ➕
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 mt-4">
            <button
              onClick={() => setShowCropper(false)}
              className="bg-gray-400 text-white px-4 py-2 rounded-full"
            >
              Cancel
            </button>
            <button
              onClick={handleCropSave}
              className="bg-btnColor text-white px-4 py-2 rounded-full"
            >
              Crop & Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EditProfileModal;
