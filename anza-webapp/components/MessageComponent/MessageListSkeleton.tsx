"use client";

export default function MessageListSkeleton() {
  return (
    <div className="flex flex-col h-screen animate-pulse bg-white">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200">
        <div className="w-10 h-10 bg-gray-200 rounded-full" />
        <div>
          <div className="w-32 h-4 bg-gray-200 rounded mb-1" />
          <div className="w-20 h-3 bg-gray-200 rounded" />
        </div>
      </div>

      {/* Messages */}
      <div
        data-messages-scroll
        className="flex-1 space-y-3 overflow-y-auto p-4 scrollbar-hidden"
      >
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}
          >
            <div className="w-2/5 h-5 bg-gray-200 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Input box */}
      <div className="p-3 border-t border-gray-200">
        <div className="w-full h-10 bg-gray-200 rounded-full" />
      </div>
    </div>
  );
}
