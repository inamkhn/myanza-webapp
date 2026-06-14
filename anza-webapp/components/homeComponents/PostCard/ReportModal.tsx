"use client";
import React, { useState } from "react";
import { RxCrossCircled } from "react-icons/rx";
import { IoChevronForward } from "react-icons/io5";
import { RiArrowGoBackLine } from "react-icons/ri";
import { GetReportData, ReportPostResponse } from "@/utils/reportTypes";
import { MdCheck } from "react-icons/md";
import { RxCross2 } from "react-icons/rx";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reasonId: string) => void;
  reportData?: GetReportData;
  repostPostData?: ReportPostResponse | null | undefined;
  reportPosterror?: string;
  entityType?: "POST" | "USER" | "COMPANY" | "COMMENT"; // ✅ Add entityType prop for dynamic title
}

const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  reportData,
  repostPostData,
  reportPosterror,
  entityType = "POST", // ✅ Default to POST for backward compatibility
}) => {
  const [selectedMain, setSelectedMain] = useState<string | null>(null);
  const [selectedSub, setSelectedSub] = useState<string>("");
  const [selectedId, setSeletedId] = useState<string>("");

  if (!isOpen) return null;

  const currentCategory = reportData?.getReportCategory.find(
    (cat) => cat.name === selectedMain
  );

  const handleMainClick = (cat: any) => {
    if (cat?.subcategories?.length > 0) {
      // Navigate to subcategories
      setSelectedMain(cat?.name);
    } else {
      // Select main directly (no subcategories)
      setSelectedMain(cat.name);
      setSelectedSub(cat.name);
      setSeletedId(cat?.id);
    }
  };

  const handleSubmit = () => {
    if (selectedSub) {
      onSubmit(selectedId);
      setSelectedMain(null);
      setSelectedSub("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-white w-[420px] rounded-2xl p-5 shadow-lg max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between mb-4 ${
            repostPostData?.reportPost?.message
              ? "border-b border-b-gray-200 pb-2"
              : ""
          }`}
        >
          {repostPostData?.reportPost?.message ? (
            <h2 className="text-lg font-semibold text-gray-800">Report</h2>
          ) : selectedMain && currentCategory?.subcategories?.length ? (
            <button
              onClick={() => setSelectedMain(null)}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-800"
            >
              <RiArrowGoBackLine size={20} className="text-[#3F51B5]" />
              <span className="font-medium">{selectedMain}</span>
            </button>
          ) : (
            <h2 className="text-lg font-semibold text-gray-800">
              {entityType === "POST"
                ? "Why are you reporting this post?"
                : entityType === "USER"
                ? "Why are you reporting this user?"
                : entityType === "COMPANY"
                ? "Why are you reporting this company?"
                : "Why are you reporting this comment?"}
            </h2>
          )}
          <RxCrossCircled
            className="text-[#3F51B5] cursor-pointer"
            size={24}
            onClick={onClose}
          />
        </div>

        {/* If RepostPostData success message then show it, otherwise show Category List */}
        {repostPostData?.reportPost?.message ? (
          <p className="text-customTextColor flex items-center gap-2">
            <div className="rounded-full bg-[#66C354] p-1">
              <MdCheck className="text-white" />
            </div>
            {repostPostData?.reportPost?.message}
          </p>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-1">
            {/* Main categories */}
            {!selectedMain || !currentCategory?.subcategories?.length
              ? reportData?.getReportCategory.map((cat) => (
                  <div
                    key={cat.id}
                    className={`flex items-center justify-between px-2 py-3 border-b border-gray-200 cursor-pointer ${
                      selectedSub === cat.name
                        ? "bg-[#EEF0FF]"
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => handleMainClick(cat)}
                  >
                    <span
                      className={`text-sm font-medium ${
                        selectedSub === cat.name
                          ? "text-[#3F51B5]"
                          : "text-gray-800"
                      }`}
                    >
                      {cat.name}
                    </span>
                    {cat?.subcategories?.length > 0 && (
                      <IoChevronForward className="text-gray-400" size={18} />
                    )}
                  </div>
                ))
              : // Subcategories
                currentCategory?.subcategories.map((sub) => (
                  <label
                    key={sub?.id}
                    className={`flex items-center justify-between px-2 py-3 border-b border-gray-200 cursor-pointer ${
                      selectedSub === sub?.name
                        ? "bg-[#EEF0FF]"
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => {
                      setSeletedId(sub?.id);
                      setSelectedSub(sub?.name);
                    }}
                  >
                    <span
                      className={`text-sm ${
                        selectedSub === sub?.name
                          ? "text-[#3F51B5]"
                          : "text-gray-800"
                      }`}
                    >
                      {sub?.name}
                    </span>
                  </label>
                ))}
          </div>
        )}

        {/* Error message above action button */}
        {reportPosterror && (
          <div className="mt-4 mb-2 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
            <div className="rounded-full bg-red-500 p-1 flex-shrink-0">
              <RxCross2 className="text-white" size={16} />
            </div>
            <p className="text-sm text-red-700 flex-1">{reportPosterror}</p>
          </div>
        )}

        {/* Footer */}
        {!repostPostData?.reportPost?.message && (
          <button
            disabled={!selectedSub}
            onClick={handleSubmit}
            className={`mt-4 w-full rounded-full py-2 text-white font-medium transition ${
              selectedSub
                ? "bg-[#3F51B5] hover:bg-[#3243A5]"
                : "bg-gray-300 cursor-not-allowed"
            }`}
          >
            Submit report
          </button>
        )}
      </div>
    </div>
  );
};

export default ReportModal;
