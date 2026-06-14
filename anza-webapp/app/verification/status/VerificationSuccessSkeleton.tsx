export default function VerifySuccessSkeleton() {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 w-full animate-pulse">
  
        {/* Badge Placeholder */}
        <div className="w-[70px] h-[70px] rounded-full bg-gray-200 mb-4" />
  
        {/* Title */}
        <div className="h-6 w-56 bg-gray-200 rounded mb-3" />
  
        {/* Subtitle */}
        <div className="h-4 w-80 bg-gray-200 rounded mb-8" />
  
        {/* Profile Button Skeleton */}
        <div className="flex items-center gap-3 bg-gray-200 rounded-full px-6 py-2 w-full max-w-sm shadow">
          <div className="w-10 h-10 bg-gray-300 rounded-full" />
          <div className="h-4 w-40 bg-gray-300 rounded" />
          <div className="w-6 h-6 bg-gray-300 rounded" />
        </div>
  
        {/* Warning Section */}
        <div className="flex flex-col items-center justify-center mt-6 gap-2">
          <div className="w-6 h-6 bg-gray-200 rounded" />
          <div className="h-3 w-96 bg-gray-200 rounded" />
          <div className="h-3 w-80 bg-gray-200 rounded" />
        </div>
  
        {/* Token Box */}
        <div className="mt-6 w-full max-w-xl">
          <div className="h-[84px] w-full border-2 border-gray-200 rounded-lg bg-gray-100 relative">
            <div className="absolute right-2 top-2 w-5 h-5 bg-gray-300 rounded" />
            <div className="absolute right-2 bottom-2 w-5 h-5 bg-gray-300 rounded" />
          </div>
        </div>
  
      </div>
    );
  }
  