export default function PostSkeleton() {
  return (
    <div className="bg-white rounded-xl p-4 space-y-3 animate-pulse">
      {/* Header */}
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="h-10 w-10 rounded-full bg-gray-200" />

        <div className="flex-1 space-y-1">
          <div className="h-4 w-32 bg-gray-200 rounded" />
          <div className="h-3 w-24 bg-gray-100 rounded" />
        </div>

        {/* More icon */}
        <div className="h-4 w-4 bg-gray-200 rounded" />
      </div>

      {/* Content */}
      <div className="space-y-2">
        <div className="h-3 w-full bg-gray-200 rounded" />
        <div className="h-3 w-[95%] bg-gray-200 rounded" />
        <div className="h-3 w-[85%] bg-gray-200 rounded" />
        <div className="h-3 w-[70%] bg-gray-200 rounded" />
      </div>

      {/* Hashtags */}
      <div className="flex gap-2 pt-1">
        <div className="h-3 w-20 bg-blue-100 rounded" />
        <div className="h-3 w-24 bg-blue-100 rounded" />
        <div className="h-3 w-16 bg-blue-100 rounded" />
      </div>

      {/* Actions */}
      <div className="flex justify-between pt-3">
        <div className="h-4 w-6 bg-gray-200 rounded" />
        <div className="h-4 w-6 bg-gray-200 rounded" />
        <div className="h-4 w-6 bg-gray-200 rounded" />
        <div className="h-4 w-6 bg-gray-200 rounded" />
      </div>
    </div>
  );
}
