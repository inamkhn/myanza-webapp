export default function TrendingSkeleton({
  headerText,
}: {
  headerText: string;
}) {
  return (
    <div className="p-4 bg-white rounded-lg shadow mt-3">
      <h3 className="text-lg font-semibold mb-3">{headerText}</h3>
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="h-4 bg-gray-300 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/3"></div>
          </div>
        ))}
      </div>
    </div>
  );
}
