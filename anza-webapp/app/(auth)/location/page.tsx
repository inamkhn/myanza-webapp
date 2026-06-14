"use client";

import { UPDATE_LOCATION_MUTATION } from "@/lib/graphql/apis";
import { useMutation } from "@apollo/client/react";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

export interface VerifiedLocationResponse {
  verifiedLocation: {
    success: boolean;
    message: string;
  };
}

export interface VerifiedLocationVariables {
  latitude: number;
  longitude: number;
}

export default function Location() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [verifiedLocation] = useMutation<
    VerifiedLocationResponse,
    VerifiedLocationVariables
  >(UPDATE_LOCATION_MUTATION);
  // Helper function to get user-friendly error message
  const getErrorMessage = (error: GeolocationPositionError): string => {
    switch (error.code) {
      case error.PERMISSION_DENIED:
        return "Location access denied. Please:\n1. Click the location icon in your browser's address bar\n2. Select 'Allow' for location access\n3. Refresh the page and try again";
      case error.POSITION_UNAVAILABLE:
        return "Location information is unavailable. Please try:\n1. Enable location services in your device settings\n2. Move to an area with better GPS signal (near a window or outdoors)\n3. Check if your device's location services are enabled\n4. Try again in a few moments";
      case error.TIMEOUT:
        return "Location request timed out. Please:\n1. Move to an area with better GPS signal\n2. Ensure you're not in airplane mode\n3. Check your internet connection\n4. Try again";
      default:
        // Handle kCLErrorLocationUnknown and other unknown errors
        if (
          error.message.includes("LocationUnknown") ||
          error.message.includes("kCLErrorLocationUnknown") ||
          error.message.includes("location unknown")
        ) {
          return "Unable to determine your location. Please:\n1. Ensure location services are enabled on your device\n2. Move to an area with better GPS signal\n3. Check browser location permissions\n4. Try again";
        }
        return (
          error.message ||
          "An unknown error occurred while getting your location. Please try again."
        );
    }
  };

  // Check permission status before attempting
  const checkPermissionStatus = async (): Promise<boolean> => {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const isIOS = /iPad|iPhone|iPod/i.test(ua);
    // iOS Safari has incomplete Permissions API support for geolocation; querying can fail/hang.
    if (isIOS) return true;

    if (!navigator.permissions) {
      return true; // Can't check, assume we can try
    }

    try {
      const result = await navigator.permissions.query({
        name: "geolocation" as PermissionName,
      });
      return result.state !== "denied";
    } catch {
      return true; // If query fails, assume we can try
    }
  };

  const handleAllowLocation = async () => {
    if (!navigator.geolocation) {
      setError(
        "Geolocation is not supported by your browser. Please use a modern browser that supports location services.",
      );
      return;
    }
    // iOS requires a secure context (HTTPS) for geolocation.
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError(
        "Location requires a secure connection (HTTPS). Please open My Anza on HTTPS and try again.",
      );
      return;
    }

    setLoading(true);
    setError(null);

    // Safety timeout to ensure loading stops after 30 seconds max
    let timeoutCleared = false;
    const safetyTimeout = setTimeout(() => {
      if (!timeoutCleared) {
        setLoading(false);
        setError(
          "Location request took too long. Please try again or check your device settings.",
        );
      }
    }, 30000);

    const clearSafetyTimeout = () => {
      if (!timeoutCleared) {
        clearTimeout(safetyTimeout);
        timeoutCleared = true;
      }
    };

    // Check permission status first
    const hasPermission = await checkPermissionStatus();
    if (!hasPermission) {
      clearSafetyTimeout();
      setError(
        "Location access is denied. Please enable location permissions in your browser settings and try again.",
      );
      setLoading(false);
      return;
    }

    // Try with less strict options first
    const tryGetLocation = (options: PositionOptions, attempt: number = 1) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;

          try {
            const { data } = await verifiedLocation({
              variables: {
                latitude,
                longitude,
              },
            });
            if (data?.verifiedLocation?.success) {
              clearSafetyTimeout();
              setError(null);
              setLoading(false);
              router.push(`/verify/id-upload`);
            } else {
              clearSafetyTimeout();
              setError(
                data?.verifiedLocation?.message ||
                  "Failed to verify location. Please try again.",
              );
              setLoading(false);
            }
          } catch (err: any) {
            // Handle different error types
            clearSafetyTimeout();
            let errorMessage = "Failed to verify location. Please try again.";

            if (err?.graphQLErrors && err.graphQLErrors.length > 0) {
              // GraphQL error
              errorMessage = err.graphQLErrors[0]?.message || errorMessage;
            } else if (err?.networkError) {
              // Network error
              errorMessage =
                "Network error. Please check your connection and try again.";
            } else if (err?.message) {
              // Standard error with message
              errorMessage = err.message;
            } else if (typeof err === "string") {
              // String error
              errorMessage = err;
            }

            setError(errorMessage);
            setLoading(false);
            console.error("Location verification error:", err);
          }
        },
        (err) => {
          // Check for kCLErrorLocationUnknown in error message
          const isLocationUnknown =
            err.message?.includes("LocationUnknown") ||
            err.message?.includes("kCLErrorLocationUnknown") ||
            err.message?.includes("location unknown");

          // If first attempt fails with POSITION_UNAVAILABLE or LocationUnknown, try with cached location
          if (
            (err.code === err.POSITION_UNAVAILABLE || isLocationUnknown) &&
            attempt === 1
          ) {
            console.log("First attempt failed, trying with cached location...");
            tryGetLocation(
              {
                enableHighAccuracy: false,
                timeout: 20000,
                maximumAge: 300000, // Allow up to 5 minutes old cached location
              },
              2,
            );
            return;
          }

          // Stop loading and show error for all other cases
          clearSafetyTimeout();
          const friendlyMessage = getErrorMessage(err);
          setError(friendlyMessage);
          setLoading(false);
          console.error("Geolocation error:", err);
        },
        options,
      );
    };

    // Start with iOS-friendly options (high accuracy first; then fallback handles cached).
    tryGetLocation(
      {
        enableHighAccuracy: true,
        timeout: 20000, // 20 seconds
        maximumAge: 0,
      },
      1,
    );
  };

  return (
    <div className="flex items-center justify-center ">
      <div className="w-full max-w-md bg-white rounded-2xl text-center">
        {/* Top Icon */}
        <div className="flex justify-center mb-4">
          <Image
            src="/images/location1.svg"
            alt="location"
            width={50}
            height={50}
            unoptimized
          />
        </div>

        {/* Title */}
        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          Verify Your Location
        </h2>

        {/* Description */}
        <p className="text-sm text-gray-500 mb-6">
          This one-time location verification helps us maintain security and
          comply with regional requirements.
        </p>

        {/* Map Illustration */}
        <div className="bg-gray-50 rounded-xl py-6 mb-6 flex justify-center">
          <div className="relative">
            <div className="w-40 h-20" />
            <Image
              src="/images/location.png"
              alt="location"
              width={200}
              height={200}
              unoptimized
            />
          </div>
        </div>

        {/* Button */}
        <button
          onClick={handleAllowLocation}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-btnColor hover:bg-btnColor disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 rounded-full transition"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Getting Location...</span>
            </>
          ) : (
            <>
              <Image
                src="/images/locationButton.png"
                alt="arrow-right"
                width={20}
                height={20}
                unoptimized
              />
              Allow Location Access
            </>
          )}
        </button>

        {/* Debug / Display (optional) */}
        {/* {location.latitude && location.longitude && (
          <div className="mt-4 text-sm text-gray-700">
            <p><strong>Latitude:</strong> {location.latitude}</p>
            <p><strong>Longitude:</strong> {location.longitude}</p>
          </div>
        )} */}

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-left">
            <p className="text-sm text-red-700 font-medium mb-2">
              Location Error
            </p>
            <div className="text-xs text-red-600 whitespace-pre-line space-y-1">
              {error.split("\n").map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={handleAllowLocation}
                disabled={loading}
                className="text-xs px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {loading ? "Trying..." : "Try Again"}
              </button>
              <button
                onClick={() => {
                  // Open browser settings help
                  if (navigator.userAgent.includes("Chrome")) {
                    window.open(
                      "https://support.google.com/chrome/answer/142065?hl=en",
                      "_blank",
                    );
                  } else if (navigator.userAgent.includes("Firefox")) {
                    window.open(
                      "https://support.mozilla.org/en-US/kb/how-manage-your-camera-and-microphone-permissions",
                      "_blank",
                    );
                  } else if (navigator.userAgent.includes("Safari")) {
                    window.open(
                      "https://support.apple.com/guide/safari/websites-ibrwe2159f50/mac",
                      "_blank",
                    );
                  }
                }}
                className="text-xs px-3 py-1.5 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition"
              >
                Help
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
