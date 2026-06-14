"use client";

import Heading from "@/components/ProfilePlan/Heading";
import {
  GET_ENTITY_PUSH_SUBSCRIPTION_QUERY,
  SUBSCRIBE_TO_PUSH_NOTIFICATIONS_MUTATION,
  UNSUBSCRIBE_FROM_PUSH_NOTIFICATIONS_MUTATION,
} from "@/lib/graphql/apis";
import { SubscribeToPushNotificationsResponse } from "@/utils/settingTypes";
import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

function arrayBufferToBase64(buffer: ArrayBuffer | null) {
  if (!buffer) return null;
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

export default function PushNotifications() {
  const [isChecked, setIsChecked] = useState<boolean>(false);
  const [blocked, setBlocked] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [supportMessage, setSupportMessage] = useState<string>("");

  /** 🔍 Check existing subscription */
  async function checkExistingSubscription() {
    if (!("serviceWorker" in navigator)) return;

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    setIsChecked(!!subscription);
  }

  const [subscribeToPushNotifications] = useMutation(
    SUBSCRIBE_TO_PUSH_NOTIFICATIONS_MUTATION
  );

  const { data: getEntityPushSubscriptionData } =
    useQuery<SubscribeToPushNotificationsResponse>(
      GET_ENTITY_PUSH_SUBSCRIPTION_QUERY
    );

  const [unsubscribeFromPushNotifications] = useMutation(
    UNSUBSCRIBE_FROM_PUSH_NOTIFICATIONS_MUTATION
  );

  useEffect(() => {
    if (getEntityPushSubscriptionData) {
      if (getEntityPushSubscriptionData?.getEntityPushSubscription?.status) {
        setIsChecked(true);
      } else {
        setIsChecked(false);
      }
    }
  }, [getEntityPushSubscriptionData]);

  /** 🔔 Subscribe */
  async function enablePush() {
    try {
      setLoading(true);
      setSupportMessage("");

      const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
      const isIOS = /iPad|iPhone|iPod/i.test(ua);
      const isStandalone =
        typeof window !== "undefined" &&
        ((window.navigator as any).standalone === true ||
          window.matchMedia?.("(display-mode: standalone)")?.matches === true);

      if (!("Notification" in window)) {
        setBlocked(true);
        setSupportMessage("Notifications are not supported in this browser.");
        return;
      }

      // iOS supports Web Push only for installed web apps (Add to Home Screen) on newer versions.
      if (isIOS && !isStandalone) {
        setBlocked(true);
        setSupportMessage(
          "On iPhone/iPad, push notifications require adding My Anza to your Home Screen (installed web app). Open Share → “Add to Home Screen”, then try again.",
        );
        return;
      }

      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setBlocked(true);
        setSupportMessage("Push notifications are not supported in this browser.");
        return;
      }

      const permission = await Notification.requestPermission();

      if (permission === "denied") {
        setBlocked(true);
        setSupportMessage("Notifications are blocked in browser settings.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        // iOS Safari is picky here; use ArrayBuffer.
        // @ts-ignore
        applicationServerKey: urlBase64ToUint8Array(
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        ).buffer,
      });

      const subscriptionData = {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(subscription.getKey("p256dh")),
          auth: arrayBufferToBase64(subscription.getKey("auth")),
        },
      };

      const subscriptionVariable = JSON.stringify(subscriptionData);

      try {
        const result = await subscribeToPushNotifications({
          variables: {
            subscription: subscriptionVariable,
          },
        });
        console.log("result", result);
      } catch (error) {
        console.error("❌ Error subscribing to push notifications:", error);
        console.error("❌ Error details:", JSON.stringify(error, null, 2));
        setBlocked(true);
        setSupportMessage("Unable to enable push notifications. Please try again.");
      }

      setIsChecked(true);
    } catch (err) {
      console.error("Push enable failed:", err);
      setBlocked(true);
      setSupportMessage(
        (err as any)?.message ||
          "Unable to enable push notifications on this device/browser.",
      );
    } finally {
      setLoading(false);
    }
  }

  /** 🔕 Unsubscribe */
  async function disablePush() {
    try {
      setLoading(true);

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await subscription.unsubscribe();

        await unsubscribeFromPushNotifications();
      }

      setIsChecked(false);
    } catch (err) {
      console.error("Push disable failed:", err);
    } finally {
      setLoading(false);
    }
  }

  /** 🔁 Initial load */
  useEffect(() => {
    if (!("Notification" in window)) return;

    if (Notification.permission === "denied") {
      setBlocked(true);
      setIsChecked(false);
      setSupportMessage("Notifications are blocked in browser settings.");
    } else {
      checkExistingSubscription();
    }
  }, []);

  return (
    <div className="pt-10 px-[4%] text-customTextColor">
      <Heading text="Preferences" />
      <p className="text-[#8E8E8E] text-sm pl-6">
        Select your preferences by notification type.
      </p>
      <div className=" w-full h-full">
        {/* Top right checkbox */}
        <div className="flex items-center justify-between p-6">
          <div className="max-w-sm text-xs md:text-base text-gray-500">
            <p className="font-medium text-gray-700">Push Notifications</p>
            <p className="text-xs md:text-sm text-gray-500">
              Instant alerts for what matters most — with the freedom to turn
              them off anytime.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isChecked}
            disabled={blocked || loading}
            onChange={() => (isChecked ? disablePush() : enablePush())}
            className="h-5 w-5 accent-btnColor cursor-default"
          />
        </div>

        {/* Main content */}
        <div className="flex flex-1 items-center justify-center px-4 md:mt-16 mt-8">
          <div className="max-w-md w-full text-center space-y-1">
            <h1 className="text-xl font-semibold text-btnColor">
              Turn on notifications
            </h1>
            <p className="text-sm text-gray-600">
              Stay updated with important activity and alerts.
            </p>
            <button
              onClick={isChecked ? disablePush : enablePush}
              disabled={blocked || loading}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-btnColor px-6 py-2 text-sm font-medium text-white shadow-sm hover:bg-btnColor/80 transition disabled:opacity-50"
            >
              {loading ? "Processing..." : isChecked ? "Turn off" : "Turn on"}
            </button>

            {blocked && (
              <p className="text-xs text-red-500 mt-2">
                {supportMessage || "Notifications are blocked in browser settings."}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
