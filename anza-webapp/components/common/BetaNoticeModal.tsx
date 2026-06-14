"use client";

import { useState } from "react";
import FeedbackModal from "./FeedbackModal";

interface BetaNoticeModalProps {
  onClose: () => void;
}

export default function BetaNoticeModal({ onClose }: BetaNoticeModalProps) {
  const [openFeedbackModal, setOpenFeedbackModal] = useState(false);
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white px-4 py-6 shadow-xl">
        {/* Icon */}
        <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
          <svg
            className="h-5 w-5 text-btnColor"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M3 5h18M6 12h12M10 19h4" />
          </svg>
        </div>

        {/* Title */}
        <h2 className="text-center text-lg font-semibold text-btnColor">
          Beta Version Notice
        </h2>

        {/* Description */}
        <p className="mt-3 text-center text-sm text-gray-600">
          Welcome to MyAnza!
          <br />
          You are using an early beta version of this app. Things might change
          or may not work and we are constantly improving. If you spot a bug or
          have an idea, let us know.
          <br />
          <br />
          Your feedback helps us improve MyAnza and shape a better experience
          for everyone.
        </p>

        {/* Actions */}
        <div className="mt-6 flex gap-3">
          <button
            className="flex-1 rounded-full border border-btnColor px-4 py-2 text-sm font-medium text-btnColor hover:bg-indigo-50"
            onClick={() => {
              // optional: open feedback page
              setOpenFeedbackModal(true);
            }}
          >
            Share Feed Back
          </button>

          <button
            className="flex-1 rounded-full bg-btnColor px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            onClick={onClose}
          >
            Continue
          </button>
        </div>
      </div>
      <FeedbackModal
        open={openFeedbackModal}
        onClose={() => setOpenFeedbackModal(false)}
        onSuccess={() => {
          setOpenFeedbackModal(false);
          onClose();
        }}
      />
    </div>
  );
}
