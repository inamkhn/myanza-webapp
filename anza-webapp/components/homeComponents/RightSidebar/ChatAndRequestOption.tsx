"use client";

type SearchBarProps = {
  filter: string;
  setFilter: (f: "ACCEPTED" | "PENDING" | "BLOCKED") => void;
  pending: number;
  accepted: number;
  blocked: number;
};

const ChatAndRequestOption = ({
  filter,
  setFilter,
  pending,
}: SearchBarProps) => {
  return (
    <div className="flex items-center justify-between px-2 py-1.5 border border-[#8E8E8E] rounded-full w-full mx-auto">
      {/* Chats Tab */}
      <div
        onClick={() => setFilter("ACCEPTED")}
        className={`flex items-center gap-1 cursor-pointer px-5 py-0.5 rounded-full transition-colors ${
          filter === "ACCEPTED"
            ? "bg-[#FEF6FF]"
            : ""
        }`}
      >
        <p className={`font-semibold text-sm md:text-base ${filter === "ACCEPTED" ? "text-[#3F51B5]" : "text-[#8E8E8E]"}`}>
          Chats
        </p>
      </div>

      {/* Requests Tab */}
      <div
        onClick={() => setFilter("PENDING")}
        className={`flex items-center gap-1.5 cursor-pointer px-5 py-0.5 rounded-full transition-colors ${
          filter === "PENDING"
            ? "bg-[#FEF6FF]"
            : ""
        }`}
      >
        {pending > 0 && (
          <span className="bg-[#D4D8EF] text-[#3F51B5] text-[11px] font-medium rounded-full min-w-[20px] h-[20px] flex items-center justify-center">
            {pending}
          </span>
        )}
        <p className={`font-semibold text-sm md:text-base ${filter === "PENDING" ? "text-[#3F51B5]" : "text-[#8E8E8E]"}`}>
          Requests
        </p>
      </div>
    </div>
  );
};

export default ChatAndRequestOption;
