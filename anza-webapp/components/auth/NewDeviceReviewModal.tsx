"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import Modal from "@/components/common/Modal";
import {
  REVIEW_NEW_DEVICE_MUTATION,
  TRUST_NEW_DEVICE_DETAILS_QUERY,
} from "@/lib/graphql/apis";

type TrustNewDeviceDetails = {
  deviceName: string;
  country: string;
  city: string;
  latitude: number;
  longitude: number;
  loginTime: string;
};

type TrustNewDeviceDetailsQueryData = {
  trustNewDeviceDetails: TrustNewDeviceDetails;
};

type TrustNewDeviceDetailsQueryVars = {
  token: string;
};

type ReviewNewDeviceMutationData = {
  reviewNewDevice: boolean;
};

type ReviewNewDeviceMutationVars = {
  token: string;
  trust: boolean;
};

function formatPreventedAt(d: Date) {
  // Format: "8 May, 2026 11:17 PM"
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(d);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${day} ${month}, ${year} ${time}`.trim();
}

export default function NewDeviceReviewModal(props: {
  open: boolean;
  token: string;
  username: string;
  onClose: () => void;
}) {
  const { open, token, username, onClose } = props;
  const router = useRouter();
  const [view, setView] = useState<"review" | "prevented">("review");
  const [preventedAt, setPreventedAt] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    // Reset modal state on every open/new token.
    setView("review");
    setPreventedAt("");
  }, [open, token]);

  const { data, loading, error } = useQuery<
    TrustNewDeviceDetailsQueryData,
    TrustNewDeviceDetailsQueryVars
  >(TRUST_NEW_DEVICE_DETAILS_QUERY, {
    variables: { token },
    skip: !open || !token,
    fetchPolicy: "no-cache",
  });

  const [review, { loading: reviewing }] = useMutation<
    ReviewNewDeviceMutationData,
    ReviewNewDeviceMutationVars
  >(REVIEW_NEW_DEVICE_MUTATION);

  const details = useMemo(() => {
    return data?.trustNewDeviceDetails ?? null;
  }, [data]);

  const onAction = async (trust: boolean) => {
    try {
      await review({ variables: { token, trust } });
      if (!trust) {
        setPreventedAt(formatPreventedAt(new Date()));
        setView("prevented");
        return;
      }
      onClose();
    } catch {
      // leave modal open; GraphQL error will be shown below
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      style="bg-white rounded-2xl w-[94%] sm:w-[92%] max-w-[560px] mx-auto relative p-4 sm:p-6 shadow-xl"
    >
      <div className="relative">
        <button
          onClick={onClose}
          className="absolute -top-2 -right-2 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-btnColor/30"
          aria-label="Close"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M18 6L6 18M6 6l12 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <div className="flex items-start gap-3 min-w-0 pr-10">
          {/* <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F1FF] text-[#5A3DF0]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 17v2M8 21h8M7 7V6a5 5 0 0 1 10 0v1M6 7h12v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div> */}
          <div className="min-w-0">
            {view === "prevented" ? (
              <>
                <div className="text-[15px] sm:text-lg font-semibold text-[#111827] leading-snug">
                  Sign-in prevented
                </div>
                <div className="mt-1 text-sm sm:text-base text-gray-600">
                  Prevented at {preventedAt || "now"}. Change your password now.
                  Someone has access to your login details and may try to login again.
                </div>
              </>
            ) : (
              <>
                <div className="text-[15px] sm:text-lg font-semibold text-[#111827] leading-snug">
                  {username || "Account"}, is this you trying to login?
                </div>
                <div className="mt-1 text-sm sm:text-base text-gray-600">
                  Check the information carefully and confirm if this is you.
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-gray-200 bg-white">
        <div className="px-4 sm:px-5 py-3.5">
          {loading ? (
            <div className="text-sm text-gray-600">Loading details…</div>
          ) : error ? (
            <div className="text-sm text-red-600">
              {error.message || "Unable to load device details."}
            </div>
          ) : !details ? (
            <div className="text-sm text-gray-600">No details found.</div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                    {details.deviceName}
                  </div>
                  <div className="mt-0.5 text-xs sm:text-sm text-gray-600 truncate">
                    {(details.country || "Unknown") +
                      (details.city ? `, ${details.city}` : "")}
                  </div>
                </div>
                <div className="shrink-0 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-semibold text-gray-700">
                  Review
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#FAFAFF] border border-gray-100 px-3 py-2.5 text-left">
                  <div className="text-[11px] sm:text-xs text-gray-600">Time</div>
                  <div className="mt-0.5 text-sm sm:text-base font-semibold text-gray-900">
                    {details.loginTime}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAFAFF] border border-gray-100 px-3 py-2.5 text-left">
                  <div className="text-[11px] sm:text-xs text-gray-600">
                    Approx. location
                  </div>
                  <div className="mt-0.5 text-sm sm:text-base font-semibold text-gray-900 truncate">
                    {(details.country || "Unknown") +
                      (details.city ? `, ${details.city}` : "")}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {view === "prevented" ? (
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => {
              onClose();
              router.push("/settings/password");
            }}
            className="flex-1 rounded-xl bg-btnColor cursor-pointer px-4 py-3 text-sm font-semibold text-white hover:opacity-95"
          >
            Change password now
          </button>
          <button
            onClick={onClose}
            className="flex-1 cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => onAction(false)}
            disabled={reviewing || !token}
            className="flex-1 cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-60"
          >
            Not me
          </button>
          <button
            onClick={() => onAction(true)}
            disabled={reviewing || !token}
            className="flex-1 cursor-pointer rounded-xl bg-btnColor px-4 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            It’s me
          </button>
        </div>
      )}

      <div className="mt-3 text-[11px] sm:text-xs text-gray-500">
        {view === "prevented"
          ? "We blocked this sign-in attempt to protect your account."
          : "If you don’t recognize this login, tap “Not me” to revoke access."}
      </div>
    </Modal>
  );
}

