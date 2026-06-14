"use client";

import { IoCloseCircle } from "react-icons/io5";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  name: string;
  setName: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  from?: string;
  error?: string | null;
}

export default function CollectionModal({
  isOpen,
  onClose,
  onSubmit,
  name,
  setName,
  description,
  setDescription,
  from,
  error,
}: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="box-border w-full min-w-0 max-w-full overflow-hidden px-5 py-6 sm:px-7 sm:py-8">
      <div className="flex items-start justify-between gap-4">
        <h2 className="min-w-0 flex-1 text-balance text-md text-[#222222] md:text-xl">
          {from ? "Edit collection" : "Create new collection"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-full p-1.5 text-[#3F51B5] transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F51B5] focus-visible:ring-offset-2"
          aria-label="Close"
        >
          <IoCloseCircle size={24} className="cursor-pointer" />
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {error && (
          <p className="text-sm font-medium text-red-600" role="alert">
            {error}
          </p>
        )}
        <input
          type="text"
          value={name}
          placeholder="Name"
          onChange={(e) => setName(e.target.value)}
          className="box-border w-full min-w-0 rounded-xl border border-[#C6C6C6] px-4 py-3 text-[#1C1C1C] placeholder:text-[#8E8E8E] focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <textarea
          value={description}
          placeholder="Description"
          onChange={(e) => setDescription(e.target.value)}
          className="box-border h-28 w-full min-w-0 resize-none rounded-xl border border-[#C6C6C6] px-4 py-3 text-[#1C1C1C] placeholder:text-[#8E8E8E] focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="button"
          onClick={onSubmit}
          className="box-border w-full min-w-0 rounded-full bg-[#3F51B5] py-3 text-lg font-medium text-white transition hover:bg-[#35429c] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          {from ? "Update" : "Create"}
        </button>
      </div>
    </div>
  );
}
