export default function MediaSkeletonLoader({
  showOverlay = true,
}: {
  showOverlay?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 animate-pulse">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="relative aspect-square">
          {/* Image placeholder */}
          <div className="w-full h-full bg-gray-200 rounded" />

          {/* +N overlay placeholder */}
          {showOverlay && i === 2 && (
            <div className="absolute inset-0 bg-black/40 rounded flex items-center justify-center">
              <div className="h-8 w-10 bg-white/60 rounded-md" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
