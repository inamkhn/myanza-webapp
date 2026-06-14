import { MdEmail } from "react-icons/md";

export const DeactivateModal = ({
  successMessage,
}: {
  successMessage: string;
}) => {
  return (
    <div className=" bg-white">
      {/* Title */}
      <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-4">
        <MdEmail color="#3F51B5" size={24} /> Check your email
      </h2>

      {/* Divider */}
      <div className="h-px bg-gray-200 mt-4 mb-2" />

      {/* Content */}
      <div className="space-y-3">
        <p className="text-[#8E8E8E] text-base ">{successMessage}</p>
      </div>
    </div>
  );
};
