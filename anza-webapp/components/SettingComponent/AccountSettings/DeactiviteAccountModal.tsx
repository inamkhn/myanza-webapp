import { useState } from "react";
import { FiClock, FiTrash2 } from "react-icons/fi";
import Button from "@/components/button";
export default function DeactivateAccountModal({
  onCancel,
  onContinue,
}: {
  onCancel: () => void;
  onContinue: (type: "deactivate" | "delete") => void;
}) {
  const [selected, setSelected] = useState<"deactivate" | "delete">(
    "deactivate"
  );

  return (
    <div className="w-full   bg-white px-6 ">
      {/* Title */}
      <h2 className="text-lg font-semibold text-gray-900 mb-2">
        Deactivate/Delete your account
      </h2>
      <div className="h-px bg-gray-200 mt-2 mb-6" />
      <p className="text-sm text-gray-600 mb-6">
        Choose how you’d like to manage your account status. Your choice will
        help us process your request correctly.
      </p>

      {/* Option 1 */}
      <div
        onClick={() => setSelected("deactivate")}
        className={`flex cursor-pointer items-start gap-4 rounded-xl border p-4 mb-3 transition
          ${
            selected === "deactivate"
              ? "border-[#3F51B5] bg-[#F5F7FF]"
              : "border-gray-200"
          }
        `}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8ECFF]">
          <FiClock className="text-[#3F51B5]" size={20} />
        </div>

        <div className="flex-1">
          <p className="font-medium text-gray-900">Deactivate your account</p>
          <p className="text-sm text-gray-600 mt-1">
            This action will temporarily disable your profile, posts, and
            activity. You can reactivate your account within 30 days by logging
            back in.
          </p>
        </div>

        <input
          type="radio"
          checked={selected === "deactivate"}
          readOnly
          className="mt-1 accent-[#3F51B5]"
        />
      </div>

      {/* Option 2 */}
      <div
        onClick={() => setSelected("delete")}
        className={`flex cursor-pointer items-start gap-4 rounded-xl border p-4 mb-6 transition
          ${
            selected === "delete"
              ? "border-red-500 bg-red-50"
              : "border-gray-200"
          }
        `}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
          <FiTrash2 className="text-red-500" size={20} />
        </div>

        <div className="flex-1">
          <p className="font-medium text-gray-900">
            Delete account permanently
          </p>
          <p className="text-sm text-gray-600 mt-1">
            This action is irreversible. All your data and history will be
            permanently lost.
          </p>
        </div>

        <input
          type="radio"
          checked={selected === "delete"}
          readOnly
          className="mt-1 accent-red-500"
        />
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          type="button"
          onClick={onCancel}
          className="w-1/2 rounded-full border border-[#3F51B5] text-[#3F51B5]"
        >
          Cancel
        </Button>

        <Button
          onClick={() => onContinue(selected)}
          className="w-1/2 rounded-full bg-[#3F51B5] text-white hover:bg-[#3546A8]"
        >
          Continue
        </Button>
      </div>
    </div>
  );
}
