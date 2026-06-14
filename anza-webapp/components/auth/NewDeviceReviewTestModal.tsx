"use client";

import Modal from "@/components/common/Modal";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function NewDeviceReviewTestModal({ open, onClose }: Props) {
  const details = {
    deviceName: "Chrome on Linux",
    location: "Kansas, United States",
    latitude: 37.751,
    longitude: -97.822,
    loginTime: "14:30",
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      style="bg-white rounded-2xl w-[92%] max-w-lg mx-auto relative p-5 md:p-6"
    >
      <div className="relative">
        <button
          onClick={onClose}
          className="absolute -top-4 -right-4 rounded-full p-2 text-gray-500 hover:bg-gray-100"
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
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-gray-900 truncate">
              {details.deviceName}
            </div>
            <div className="mt-0.5 text-xs text-gray-600 truncate">
              {details.location}
            </div>
          </div>
          <div className="shrink-0 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-semibold text-gray-700">
            New device
          </div>
        </div>

        <div className="h-px bg-gray-100" />

        <div className="px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gray-50 border border-gray-200">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 7v5l3 2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              Time
            </div>
            <div className="text-sm text-gray-600">
              {details.loginTime}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gray-50 border border-gray-200">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 21s7-4.35 7-11a7 7 0 1 0-14 0c0 6.65 7 11 7 11Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12 10a2 2 0 1 0 0.001 0Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              Location
            </div>
            <div className="text-sm text-gray-600 truncate max-w-[60%] text-right">
              {details.location}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        <button
          onClick={() => {
            // testing only
            onClose();
          }}
          className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50"
        >
          Not me
        </button>
        <button
          onClick={() => {
            // testing only
            onClose();
          }}
          className="flex-1 rounded-xl bg-btnColor px-4 py-3 text-sm font-semibold text-white hover:opacity-95"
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

