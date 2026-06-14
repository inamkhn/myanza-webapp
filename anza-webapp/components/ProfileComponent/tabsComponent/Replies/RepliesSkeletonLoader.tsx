const RepliesSkeletonLoader = () => {
  return (
    <div className="w-full animate-pulse rounded-lg border border-gray-200 bg-white p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className="h-10 w-10 rounded-full bg-gray-300" />

        {/* Name + Meta */}
        <div className="flex-1 space-y-2">
          <div className="h-4 w-32 rounded bg-gray-300" />
          <div className="h-3 w-24 rounded bg-gray-200" />
        </div>
      </div>

      {/* Post Content */}
      <div className="space-y-2">
        <div className="h-3 w-full rounded bg-gray-200" />
        <div className="h-3 w-full rounded bg-gray-200" />
        <div className="h-3 w-5/6 rounded bg-gray-200" />
        <div className="h-3 w-2/3 rounded bg-gray-200" />
      </div>

      {/* Actions */}
      <div className="flex justify-between pt-2">
        {[1, 2, 3].map((_, i) => (
          <div key={i} className="h-4 w-10 rounded bg-gray-200" />
        ))}
      </div>

      {/* Reply */}
      <div className="flex items-start gap-3 border-t pt-4">
        <div className="h-8 w-8 rounded-full bg-gray-300" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-28 rounded bg-gray-300" />
          <div className="h-3 w-1/2 rounded bg-gray-200" />
        </div>
      </div>
    </div>
  );
};

export default RepliesSkeletonLoader;
