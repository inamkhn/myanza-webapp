"use client";

import { PROFILE_MEDIA_QUERY } from "@/lib/graphql/apis";
import { getImageUrl } from "@/utils/Helper";
import { ProfileMediaData, ProfileMediaVars } from "@/utils/types";
import { useQuery } from "@apollo/client/react";
import { EntityType } from "@/utils/enum";
import { ProfileEmptyMediaIcon } from "@/components/icons";
import MediaSkeletonLoader from "./MediaSkeletonLoader";
import MediaGalleryModal from "./MediaGalleryModal";
import { useState, useMemo } from "react";

const MediaCard = ({
  userId,
  readOnly = false,
}: {
  userId?: string;
  readOnly?: boolean;
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedImages, setSelectedImages] = useState<any[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const { data, loading, error } = useQuery<ProfileMediaData, ProfileMediaVars>(
    PROFILE_MEDIA_QUERY,
    {
      variables: {
        entityId: userId,
        entityType: EntityType.USER,
        limit: 15,
        cursor: null,
      },
    },
  );

  // ✅ Get first image per post for grid display (with extraCount)
  const gridImages = useMemo(() => {
    if (!data?.profilePostMedia.items) return [];

    return data.profilePostMedia.items.map((item) => {
      const first = item.images[0];
      const extraCount = item.images.length - 1;
      return { ...first, extraCount };
    });
  }, [data?.profilePostMedia.items]);

  const handleImageClick = (gridIndex: number) => {
    // Get images only from the clicked post
    const clickedPost = data?.profilePostMedia.items[gridIndex];
    if (clickedPost && clickedPost.images && clickedPost.images.length > 0) {
      setSelectedImages(clickedPost.images);
      setSelectedImageIndex(0); // Start from the first image of the clicked post
      setIsModalOpen(true);
    }
  };

  if (loading)
    return (
      <div className="flex flex-col gap-4">
        <MediaSkeletonLoader />
        <MediaSkeletonLoader />
        <MediaSkeletonLoader />
        <MediaSkeletonLoader />
      </div>
    );
  if (error) return <p className="text-red-500">Error loading media</p>;

  return (
    <>
      <div className="flex items-center justify-center py-3">
        {gridImages?.length > 0 ? (
          <div className="grid grid-cols-3 gap-1">
            {gridImages.map((img, gridIndex) => (
              <div
                key={img.id}
                className="relative aspect-square cursor-pointer group"
                onClick={() => !readOnly && handleImageClick(gridIndex)}
              >
                <img
                  src={getImageUrl(img.mediumUrl)}
                  alt="media"
                  className="w-full h-full object-cover rounded transition-transform group-hover:scale-105"
                />

                {/* ✅ Overlay if more images */}
                {img.extraCount > 0 && (
                  <div
                    className="absolute inset-0 bg-black bg-opacity-30 z-50 flex rounded-lg items-center justify-center text-white text-2xl font-semibold"
                    style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
                  >
                    +{img.extraCount}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4">
            <ProfileEmptyMediaIcon />
            <p className="text-[#8E8E8E] text-sm text-center">
              Photos you share in posts will appear here
            </p>
          </div>
        )}
      </div>

      {/* Gallery Modal */}
      <MediaGalleryModal
        images={selectedImages}
        initialIndex={selectedImageIndex}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
};

export default MediaCard;
