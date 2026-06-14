import React, { useEffect } from "react";
import { useQuery } from "@apollo/client/react";
import { SINGLE_POST_QUERY } from "@/lib/graphql/apis";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

const ProcessingModal = ({
  onClose,
  postSlug,
}: {
  onClose: () => void;
  postSlug?: string;
}) => {
  const router = useRouter();
  const myUsername = useSelector(
    (s: RootState) => s.auth.user?.profile?.username,
  );

  const { data } = useQuery<any>(SINGLE_POST_QUERY, {
    variables: { slug: postSlug },
    pollInterval: 2000,
    skip: !postSlug,
    fetchPolicy: "network-only",
  });

  useEffect(() => {
    if (data?.post) {
      const isProcessing = data.post.images?.some(
        (img: any) => !img.mediumUrl && !img.largeUrl && !img.smallUrl,
      );
      if (!isProcessing) {
        onClose(); // Auto close when done
      }
    }
  }, [data, onClose]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[24px] bg-white px-6 pb-8 pt-10 shadow-2xl relative text-center flex flex-col items-center">
        {/* Icon */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#EEF0FB]">
          <div className="flex h-[52px] w-[52px] items-center justify-center">
            <svg
              className="h-8 w-8 animate-spin text-[#3F51B5]"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </div>
        </div>

        {/* Title */}
        <h2 className="mb-3 text-[22px] font-bold text-[#1C1C1C]">
          Processing your post
        </h2>

        {/* Description */}
        <p className="mb-8 text-[15px] leading-relaxed text-gray-500 max-w-[280px]">
          We are processing your content. Your post will be visible shortly.
          This usually takes just a few seconds.
        </p>

        {/* Check Status Button */}
        <button
          type="button"
          onClick={() => {
            onClose();
            if (myUsername) {
              router.push(`/profile/${myUsername}`);
            } else {
              router.push("/");
            }
          }}
          className="mb-3 w-full rounded-2xl bg-[#3F51B5] py-3.5 text-[15px] font-semibold text-white transition active:scale-[0.98]"
        >
          Check Status
        </button>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-2xl bg-[#F6F7F9] py-3.5 text-[15px] font-semibold text-[#1C1C1C] transition active:scale-[0.98]"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default ProcessingModal;
