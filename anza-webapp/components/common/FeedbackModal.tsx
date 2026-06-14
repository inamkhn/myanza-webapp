"use client";

import { useState, useRef, useEffect } from "react";
import { AiOutlineClose } from "react-icons/ai";
import { RiDeleteBin5Line } from "react-icons/ri";
import { FeedbackCategory } from "@/utils/enum";
import { useMutation } from "@apollo/client/react";
import { SUBMIT_FEEDBACK_MUTATION } from "@/lib/graphql/apis";
import { SubmitFeedbackResponse, SubmitFeedbackVariables } from "@/utils/types";

export default function FeedbackModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [category, setCategory] = useState<FeedbackCategory>(
    FeedbackCategory.SUGGESTION
  );
  const [feedback, setFeedback] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleFiles = (newFiles: File[]) => {
    setFiles((prev) => {
      const map = new Map<string, File>();
      [...prev, ...newFiles].forEach((file) =>
        map.set(`${file.name}-${file.size}`, file)
      );
      return Array.from(map.values());
    });
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    handleFiles(droppedFiles);
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Auto scroll to end when new file is added
  useEffect(() => {
    if (!scrollRef.current || files.length === 0) return;
    scrollRef.current.scrollTo({
      left: scrollRef.current.scrollWidth,
      behavior: "smooth",
    });
  }, [files.length]);

  const [submitFeedback, { loading }] = useMutation<
    SubmitFeedbackResponse,
    SubmitFeedbackVariables
  >(SUBMIT_FEEDBACK_MUTATION, {
    onCompleted: (data) => {
      if (data.addFeedback.success) {
        onClose();
        setFeedback("");
        setFiles([]);
        if (onSuccess) {
          onSuccess();
        }
      }
    },
  });

  if (!open) return null;

  const handleSubmit = async () => {
    // if (!feedback.trim()) return;

    await submitFeedback({
      variables: {
        category,
        feedback,
        files,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.8)" }}
    >
      <div className="w-full max-w-md rounded-xl bg-white px-6 py-4 shadow-xl relative">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Share Your Feedback
            </h2>
            <p className="text-sm text-gray-500">
              Help us improve Anza for everyone
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 absolute top-2 right-2"
          >
            <AiOutlineClose size={18} color="#3F51B5" />
          </button>
        </div>

        {/* Categories */}
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium text-gray-700">Categories</p>
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: FeedbackCategory.SUGGESTION,
                label: "Suggestion / Feature Request",
              },
              {
                id: FeedbackCategory.BUG,
                label: "Bug Report",
              },
              {
                id: FeedbackCategory.PERFORMANCE,
                label: "Performance / Speed",
              },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setCategory(item.id)}
                className={`rounded-full border px-4 py-1.5 text-sm transition
                  ${
                    category === item.id
                      ? "border-[#3F51B5] bg-[#3F51B51A] text-[#3F51B5]"
                      : "border-gray-300 text-gray-600 hover:bg-gray-50"
                  }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium text-gray-700">
            Issue / suggestion
          </p>
          <textarea
            rows={4}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Describe the issue you encountered or your suggestion for improvement..."
            className="text-gray-700 w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-[#3F51B5] focus:outline-none focus:ring-1 focus:ring-[#3F51B5] placeholder:text-[#8E8E8E]"
          />
        </div>

        {/* Screenshot Upload */}
        <div className="mt-1">
          <p className="text-sm font-medium text-gray-700">Attach Screenshot</p>

          <div
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`mt-1 rounded-lg relative transition-colors cursor-pointer ${
              isDragging ? "bg-blue-50 border-2 border-blue-400" : ""
            }`}
          >
            {files.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center border border-gray-300 rounded-xl hover:bg-gray-50">
                <span className="text-blue-600 text-3xl">＋</span>
                <p className="text-sm text-gray-500 mt-2 text-center">
                  Add photos <br />
                  <span className="text-xs">or drag and drop</span>
                </p>
              </div>
            ) : (
              <div
                className="max-w-full h-[120px] sm:h-[150px]"
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  ref={scrollRef}
                  className="flex gap-2 overflow-x-auto no-scrollbar scroll-smooth rounded-lg border p-1"
                >
                  {files.map((file, index) => {
                    const isImage = file.type.startsWith("image/");
                    const url = isImage ? URL.createObjectURL(file) : null;

                    return (
                      <div
                        key={index}
                        className="relative flex-shrink-0
                            w-[140px] h-[140px]
                            sm:w-[180px] sm:h-[180px]
                            
                            rounded-lg overflow-hidden"
                      >
                        {isImage && url ? (
                          <img
                            src={url}
                            alt={`Uploaded ${index + 1}`}
                            className="object-cover w-full h-full"
                          />
                        ) : (
                          <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-500">
                            <p className="text-sm truncate px-2">{file.name}</p>
                          </div>
                        )}

                        {/* Remove button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(index)}
                          className="absolute top-0 right-1 text-white bg-white rounded-full p-1 transition"
                        >
                          <RiDeleteBin5Line size={18} color="red" />
                        </button>
                      </div>
                    );
                  })}

                  {/* Add more slot */}
                  {files.length < 5 && (
                    <label
                      className="flex-shrink-0
                        w-[140px] h-[140px]
                        sm:w-[180px] sm:h-[180px]
                        
                        border-2 border-dashed border-gray-400
                        flex flex-col items-center justify-center
                        rounded-lg cursor-pointer hover:bg-gray-50"
                    >
                      <span className="text-blue-600 text-3xl">＋</span>
                      <p className="text-sm text-gray-500 mt-2 text-center">
                        Add photo <br />
                        <span className="text-xs">or drag and drop</span>
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        ref={fileInputRef}
                        onChange={(e) =>
                          handleFiles(
                            e.target.files ? Array.from(e.target.files) : []
                          )
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Hidden File Input */}
          <input
            type="file"
            accept="image/*"
            multiple
            ref={fileInputRef}
            className="hidden"
            onChange={(e) =>
              handleFiles(e.target.files ? Array.from(e.target.files) : [])
            }
          />
        </div>

        {/* Footer */}
        <div className="mt-10 md:mt-14 flex items-center justify-between">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-1 text-sm font-medium text-gray-400 disabled:opacity-60"
          >
            Back
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-lg bg-[#3F51B5] px-4 py-1 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Submit "}
          </button>
        </div>
      </div>
    </div>
  );
}
