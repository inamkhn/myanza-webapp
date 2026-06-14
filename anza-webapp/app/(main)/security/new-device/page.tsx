"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client/react";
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

export default function NewDeviceReviewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") ?? "";

  const [open, setOpen] = useState(true);

  const { data, loading, error } = useQuery<
    TrustNewDeviceDetailsQueryData,
    TrustNewDeviceDetailsQueryVars
  >(TRUST_NEW_DEVICE_DETAILS_QUERY, {
    variables: { token },
    skip: !token,
    fetchPolicy: "no-cache",
  });

  const [review, { loading: reviewing }] = useMutation<
    ReviewNewDeviceMutationData,
    ReviewNewDeviceMutationVars
  >(REVIEW_NEW_DEVICE_MUTATION);

  const details = useMemo(() => {
    return data?.trustNewDeviceDetails ?? null;
  }, [data]);

  const close = () => {
    setOpen(false);
    router.push("/");
  };

  const onAction = async (trust: boolean) => {
    try {
      await review({ variables: { token, trust } });
      close();
    } catch {
      // leave modal open; GraphQL error will be shown below
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={close}
      style="bg-white rounded-2xl w-[92%] max-w-lg mx-auto relative p-5 md:p-6"
    >
      <div className="relative">
        <button
          onClick={close}
          className="absolute -top-2 -right-2 rounded-full p-2 text-gray-500 hover:bg-gray-100"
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
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F1FF] text-[#5A3DF0]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 17v2M8 21h8M7 7V6a5 5 0 0 1 10 0v1M6 7h12v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-base md:text-lg font-semibold text-[#111827]">
              New login detected
            </div>
            <div className="mt-1 text-sm text-gray-600">
              Confirm whether this sign-in was you.
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-gray-200 bg-white">
        <div className="px-4 py-3">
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
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">
                    {details.deviceName}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-600 truncate">
                    {(details.country || "Unknown") +
                      (details.city ? `, ${details.city}` : "")}
                  </div>
                </div>
                <div className="shrink-0 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-semibold text-gray-700">
                  Review
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-gray-600">Time</div>
                  <div className="text-sm font-semibold text-gray-900">
                    {details.loginTime}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-gray-600">Approx. location</div>
                  <div className="text-sm font-semibold text-gray-900 truncate max-w-[60%] text-right">
                    {(details.country || "Unknown") +
                      (details.city ? `, ${details.city}` : "")}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        <button
          onClick={() => onAction(false)}
          disabled={reviewing || !token}
          className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-60"
        >
          Not me
        </button>
        <button
          onClick={() => onAction(true)}
          disabled={reviewing || !token}
          className="flex-1 rounded-xl bg-[#5A3DF0] px-4 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
        >
          It’s me
        </button>
      </div>

      <div className="mt-3 text-[11px] text-gray-500">
        If you don’t recognize this login, tap “Not me” to revoke access.
      </div>
    </Modal>
  );
}

