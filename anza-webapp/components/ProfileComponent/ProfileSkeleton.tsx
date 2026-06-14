"use client";

import React from "react";

export default function ProfileSkeleton() {
  return (
    <div
      data-profile-scroll
      className="bg-white max-h-screen overflow-y-auto scrollbar-hidden px-4 animate-pulse"
    >
      {/* Header */}
      <div className="flex items-center gap-4 mt-4">
        <div className="w-20 h-20 rounded-full bg-gray-200" />
        <div className="flex-1">
          <div className="w-32 h-5 bg-gray-200 rounded mb-2" />
          <div className="w-20 h-4 bg-gray-200 rounded" />
        </div>
      </div>

      {/* Buttons */}
      <div className="flex justify-end mt-4">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 rounded-full bg-gray-200" />
          <div className="w-24 h-8 bg-gray-200 rounded-[40px]" />
        </div>
      </div>

      {/* User Info */}
      <div className="flex flex-col md:flex-row justify-between gap-2 mt-6">
        <div className="flex flex-col gap-3">
          <div className="w-40 h-4 bg-gray-200 rounded" />
          <div className="w-32 h-4 bg-gray-200 rounded" />
          <div className="w-24 h-4 bg-gray-200 rounded" />
        </div>
        <div className="w-40 h-10 bg-gray-200 rounded-xl mt-4 lg:mt-0" />
      </div>

      {/* Tabs / Posts Placeholder */}
      <div className="mt-8 flex flex-col gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="border border-gray-100 rounded-xl p-4">
            <div className="w-2/3 h-4 bg-gray-200 rounded mb-3" />
            <div className="w-full h-32 bg-gray-200 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}
