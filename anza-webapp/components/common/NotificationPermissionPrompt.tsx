"use client";

import { useState, useEffect } from "react";
import { useMutation } from "@apollo/client/react";
import { SUBSCRIBE_TO_PUSH_NOTIFICATIONS_MUTATION } from "@/lib/graphql/apis";
import { subscribeToPushNotifications } from "@/utils/pushNotifications";
import { RxCross2 } from "react-icons/rx";

const STORAGE_KEY = "notification_permission_asked";
const STORAGE_KEY_NEVER = "notification_permission_never";

interface NotificationPermissionPromptProps {
  isLoggedIn: boolean;
}

export default function NotificationPermissionPrompt({
  isLoggedIn,
}: NotificationPermissionPromptProps) {
  const [showPrompt, setShowPrompt] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscribeToPushNotificationsMutation] = useMutation(
    SUBSCRIBE_TO_PUSH_NOTIFICATIONS_MUTATION
  );

  useEffect(() => {
    // Only show if user is logged in
    if (!isLoggedIn) {
      return;
    }

    // Check if user has already been asked or said "never"
    const hasBeenAsked = localStorage.getItem(STORAGE_KEY);
    const neverAsk = localStorage.getItem(STORAGE_KEY_NEVER);

    if (hasBeenAsked || neverAsk) {
      return;
    }

    // Check if notifications are supported
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      return;
    }

    // Check if permission is already granted or denied
    const permission = Notification.permission;
    if (permission === "granted" || permission === "denied") {
      return;
    }

    // Wait 2-3 seconds after page load before showing prompt
    const timer = setTimeout(() => {
      setShowPrompt(true);
    }, 2500);

    return () => clearTimeout(timer);
  }, [isLoggedIn]);

  const handleAllow = async () => {
    try {
      setIsSubscribing(true);

      // Subscribe to push notifications
      const subscriptionData = await subscribeToPushNotifications();

      if (subscriptionData) {
        // Call API to save subscription
        try {
          await subscribeToPushNotificationsMutation({
            variables: {
              subscription: JSON.stringify(subscriptionData),
            },
          });

          // Save to localStorage that permission was granted
          localStorage.setItem(STORAGE_KEY, "granted");
          setShowPrompt(false);
        } catch (error) {
          console.error("Error saving push subscription:", error);
          // Still close the prompt even if API call fails
          localStorage.setItem(STORAGE_KEY, "granted");
          setShowPrompt(false);
        }
      } else {
        // Permission was denied or subscription failed
        localStorage.setItem(STORAGE_KEY, "denied");
        setShowPrompt(false);
      }
    } catch (error) {
      console.error("Error enabling push notifications:", error);
      localStorage.setItem(STORAGE_KEY, "error");
      setShowPrompt(false);
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleNotNow = () => {
    localStorage.setItem(STORAGE_KEY, "dismissed");
    setShowPrompt(false);
  };

  const handleNever = () => {
    localStorage.setItem(STORAGE_KEY_NEVER, "true");
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={handleNotNow}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="Close"
        >
          <RxCross2 size={20} />
        </button>

        {/* Icon */}
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-[#3F51B5] rounded-full flex items-center justify-center">
            <svg
              className="w-8 h-8 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
          </div>
        </div>

        {/* Content */}
        <div className="text-center mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            Stay Updated!
          </h2>
          <p className="text-sm text-gray-600">
            Enable notifications to get instant alerts for important activity,
            messages, and updates.
          </p>
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-2">
          <button
            onClick={handleAllow}
            disabled={isSubscribing}
            className="w-full bg-[#3F51B5] text-white rounded-full py-3 px-4 font-medium hover:bg-[#3243A5] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubscribing ? "Enabling..." : "Allow Notifications"}
          </button>
          <button
            onClick={handleNotNow}
            disabled={isSubscribing}
            className="w-full bg-gray-100 text-gray-700 rounded-full py-3 px-4 font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            Not Now
          </button>
          <button
            onClick={handleNever}
            disabled={isSubscribing}
            className="w-full text-gray-500 text-sm py-2 hover:text-gray-700 transition-colors disabled:opacity-50"
          >
            Don&apos;t ask again
          </button>
        </div>
      </div>
    </div>
  );
}
