export default function PostSkeleton() {
  return (
    <div className="bg-white rounded-xl p-4 space-y-4 animate-pulse">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gray-200" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-24 bg-gray-200 rounded" />
          <div className="h-2 w-32 bg-gray-100 rounded" />
        </div>
        <div className="w-6 h-6 bg-gray-200 rounded-full" />
      </div>

      {/* Text */}
      <div className="space-y-2">
        <div className="h-3 w-3/4 bg-gray-200 rounded" />
        <div className="h-3 w-1/2 bg-gray-200 rounded" />
      </div>

      {/* Image grid */}
      <div className="grid grid-cols-3 gap-2 h-[260px]">
        <div className="col-span-2 rounded-xl bg-gray-200" />
        <div className="flex flex-col gap-2">
          <div className="flex-1 rounded-xl bg-gray-200" />
          <div className="flex-1 rounded-xl bg-gray-200" />
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-between pt-2">
        <div className="w-6 h-6 bg-gray-200 rounded" />
        <div className="w-6 h-6 bg-gray-200 rounded" />
        <div className="w-6 h-6 bg-gray-200 rounded" />
        <div className="w-6 h-6 bg-gray-200 rounded" />
      </div>
    </div>
  );
}
