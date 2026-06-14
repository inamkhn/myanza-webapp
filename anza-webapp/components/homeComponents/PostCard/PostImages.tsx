"use client";
import { getImageUrl } from "@/utils/Helper";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { useRouter } from "next/navigation"; // ✅ Next.js navigation
import Image from "next/image";
import ImageDetail from "../status/ImagesDetail";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import LoginModal from "@/components/common/LoginModal";

// --- HELPER & TYPES ---

// A helper function to get the full image URL
// Replace with your actual implementation

type ImageSizeKey = "small" | "medium" | "large";

// Debounce helper function to limit how often a function can run
function debounce(fn: () => void, ms: number) {
  let timer: NodeJS.Timeout;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

/**
 * A custom React hook that determines the optimal image size to load
 * based on the current viewport width.
 */
function useImageSize(): ImageSizeKey {
  const getSizeKey = (): ImageSizeKey => {
    if (typeof window === "undefined") {
      return "medium"; // Default for server-side rendering
    }
    const width = window.innerWidth;
    if (width < 640) return "small"; // Corresponds to Tailwind's 'sm' breakpoint
    if (width < 1024) return "medium"; // Corresponds to Tailwind's 'lg' breakpoint
    return "large";
  };

  const [sizeKey, setSizeKey] = useState<ImageSizeKey>("medium");

  useEffect(() => {
    const handleResize = debounce(() => {
      setSizeKey(getSizeKey());
    }, 200);

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return sizeKey;
}

// --- CORRECTED TYPE: Now matches the flat structure of your API output ---
// URLs and status are optional for processing placeholders
type PostMedia = {
  id?: string;
  orientation?: "PORTRAIT" | "LANDSCAPE" | "SQUARE";
  order: number;
  originalUrl?: string | null;
  largeUrl?: string | null;
  mediumUrl?: string | null;
  smallUrl?: string | null;
  thumbnailUrl?: string | null;
  preview?: string | null;
  status?: string | null;
};

interface PostImagesGridProps {
  images: PostMedia[];
  postUsername?: string;
  slug?: string;
  readOnly?: boolean;
  /**
   * Feed only: defer full-size image requests until the cell is near the viewport,
   * and use `preview` as blur / placeholder until then.
   */
  blurPlaceholder?: boolean;
}

function isProcessing(image: PostMedia): boolean {
  if (image.status === "PROCESSING" || image.status === "PENDING") return true;
  const url =
    image.mediumUrl ?? image.largeUrl ?? image.smallUrl ?? image.originalUrl;
  return !url || (typeof url === "string" && url.trim() === "");
}

/** LQIP / server preview / blob URL for CSS background while media URLs are empty. */
function previewBackgroundUrl(image: PostMedia): string | undefined {
  const p = image.preview;
  if (p == null || typeof p !== "string") return undefined;
  const t = p.trim();
  if (!t) return undefined;
  if (
    t.startsWith("data:image/") ||
    t.startsWith("http://") ||
    t.startsWith("https://") ||
    t.startsWith("blob:")
  ) {
    return t;
  }
  return undefined;
}

/**
 * Single image in feed/profile: stable height (absolute children do not expand the box),
 * scales with viewport — taller on desktop while capping very tall viewports.
 */
const singleFeedImageFrameClass =
  "relative w-full overflow-hidden rounded-2xl border border-gray-200 aspect-[4/3] min-h-[240px] max-h-[min(96vw,440px)] sm:max-h-[min(90vw,480px)] md:min-h-[320px] md:max-h-[min(72vw,560px)] lg:min-h-[360px] lg:max-h-[min(75vh,680px)]";

/** PROCESSING / PENDING: blurred preview only (no labels or spinner). */
function ProcessingPreviewCell({
  image,
  layout,
}: {
  image: PostMedia;
  layout: "single" | "grid" | "tall";
}) {
  const previewUrl = previewBackgroundUrl(image);
  const layerStyle: CSSProperties = previewUrl
    ? {
        backgroundImage: `url(${previewUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        filter: "blur(10px)",
        transform: "scale(1.05)",
      }
    : { backgroundColor: "#e5e7eb" };

  if (layout === "single") {
    return (
      <div
        className={`${singleFeedImageFrameClass} bg-gray-100`}
        aria-label="Loading"
      >
        <div className="absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute inset-0" style={layerStyle} />
        </div>
      </div>
    );
  }

  return (
    <div
      className="absolute inset-0 w-full h-full overflow-hidden rounded-lg bg-gray-100"
      aria-label="Loading"
    >
      <div className="absolute inset-0 overflow-hidden rounded-lg">
        <div className="absolute inset-0" style={layerStyle} />
      </div>
    </div>
  );
}

/** Feed: defer full image fetch until the cell is near the viewport (IntersectionObserver). */
function useLoadWhenNearViewport(enabled: boolean, rootMargin = "320px 0px") {
  const ref = useRef<HTMLDivElement | null>(null);
  const [load, setLoad] = useState(() => !enabled);

  useEffect(() => {
    if (!enabled || load) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLoad(true);
        }
      },
      { root: null, rootMargin, threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [enabled, load, rootMargin]);

  return [ref, load] as const;
}

function PostMediaImageCell({
  layout,
  src,
  previewDataUrl,
  blurPlaceholder,
  index,
}: {
  layout: "single" | "grid" | "tall";
  src: string;
  previewDataUrl?: string;
  blurPlaceholder: boolean;
  index: number;
}) {
  const [containerRef, shouldLoad] = useLoadWhenNearViewport(blurPlaceholder);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  const placeholderStyle: CSSProperties =
    previewDataUrl != null
      ? {
          backgroundImage: `url(${previewDataUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : { backgroundColor: "#f3f4f6" };

  const markLoaded = () => setLoaded(true);

  /** Next `placeholder="blur"` already softens the LQIP — avoid stacking CSS `filter: blur()` on top (double blur / flash on fast networks). */
  const blurProps =
    previewDataUrl != null
      ? { placeholder: "blur" as const, blurDataURL: previewDataUrl }
      : {};

  const imageOpacityClass =
    !previewDataUrl && !loaded ? "opacity-0" : "opacity-100";

  if (layout === "single") {
    return (
      <div ref={containerRef} className={`${singleFeedImageFrameClass} bg-white`}>
        {shouldLoad ? (
          <>
            {!previewDataUrl && !loaded && (
              <div
                className="absolute inset-0 z-[1] rounded-2xl"
                style={placeholderStyle}
                aria-hidden
              />
            )}
            <div className="absolute inset-0 z-[2] flex items-center justify-center p-0.5">
              <Image
                src={src}
                alt="Post image"
                width={1400}
                height={900}
                unoptimized
                loading="lazy"
                {...blurProps}
                onLoadingComplete={markLoaded}
                onError={markLoaded}
                className={`max-h-full max-w-full object-contain transition-opacity duration-300 ${imageOpacityClass}`}
              />
            </div>
          </>
        ) : (
          <div
            className="absolute inset-0 rounded-2xl bg-gray-100"
            style={placeholderStyle}
            aria-hidden
          />
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full">
      {shouldLoad ? (
        <>
          {!previewDataUrl && !loaded && (
            <div
              className="absolute inset-0 z-[1] rounded-lg"
              style={placeholderStyle}
              aria-hidden
            />
          )}
          <Image
            src={src}
            alt={`Post image ${index + 1}`}
            fill
            unoptimized
            loading="lazy"
            sizes="(max-width: 640px) 45vw, 400px"
            {...blurProps}
            onLoadingComplete={markLoaded}
            onError={markLoaded}
            className={`absolute inset-0 z-[2] w-full h-full object-cover transition-opacity duration-300 ${imageOpacityClass}`}
          />
        </>
      ) : (
        <div
          className="absolute inset-0 w-full h-full rounded-lg"
          style={placeholderStyle}
          aria-hidden
        />
      )}
    </div>
  );
}

// --- MAIN COMPONENT ---

export default function PostImagesGrid({
  images,
  postUsername,
  slug,
  readOnly = false,
  blurPlaceholder = false,
}: PostImagesGridProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalIndex, setModalIndex] = useState(0);
  const imageSizeKey = useImageSize(); // Dynamically gets 'small', 'medium', or 'large'
  const router = useRouter(); // ✅ for navigation
  const user = useSelector((state: RootState) => state.auth.user);
  const [showLoginModal, setShowLoginModal] = useState(false);
  if (!images || images.length === 0) return null;

  const openModal = (index: number) => {
    if (readOnly) return;
    setModalIndex(index);
    setIsModalOpen(true);
  };

  // Helper to get the correct URL property based on the dynamic size key
  const getDynamicUrl = (image: PostMedia) => {
    switch (imageSizeKey) {
      case "small":
        return image.smallUrl ?? image.mediumUrl ?? image.largeUrl ?? "";
      case "medium":
        return image.mediumUrl ?? image.largeUrl ?? image.smallUrl ?? "";
      case "large":
        return image.largeUrl ?? image.mediumUrl ?? image.smallUrl ?? "";
      default:
        return image.mediumUrl ?? image.largeUrl ?? image.smallUrl ?? "";
    }
  };

  const renderMediaCell = (
    image: PostMedia,
    index: number,
    layout: "single" | "grid" | "tall",
  ) => {
    if (isProcessing(image)) {
      if (layout === "single") {
        return <ProcessingPreviewCell image={image} layout="single" />;
      }
      return <ProcessingPreviewCell image={image} layout="grid" />;
    }
    const src = getImageUrl(getDynamicUrl(image));
    if (!src) {
      return <ProcessingPreviewCell image={image} layout={layout} />;
    }
    const rawPreview = blurPlaceholder ? previewBackgroundUrl(image) : undefined;
    const previewDataUrl =
      rawPreview?.startsWith("data:image/") ? rawPreview : undefined;

    return (
      <PostMediaImageCell
        layout={layout}
        src={src}
        previewDataUrl={previewDataUrl}
        blurPlaceholder={blurPlaceholder}
        index={index}
      />
    );
  };

  // --- RENDER LOGIC ---

  const renderGrid = () => {
    const totalImages = images.length;

    // --- 1 Image Layout ---
    if (totalImages === 1) {
      return (
        <div
          onClick={(e) => {
            if (readOnly) return;
            e.preventDefault();
            e.stopPropagation();
            openModal(0);
          }}
          className="cursor-pointer flex justify-start items-start relative"
        >
          {renderMediaCell(images[0], 0, "single")}
        </div>
      );
    }

    // --- 2 Image Layout ---
    if (totalImages === 2) {
      return (
        <div className="grid grid-cols-2 gap-1">
          {images.map((img, idx) => (
            <div
              key={`${img.id ?? `placeholder-${idx}`}-${idx}`}
              onClick={(e) => {
                if (readOnly) return;
                e.preventDefault();
                e.stopPropagation();
                openModal(idx);
              }}
              className="relative aspect-[1/1.15] cursor-pointer max-h-[250px] md:max-h-[450px] min-h-[120px]"
            >
              {renderMediaCell(img, idx, "grid")}
            </div>
          ))}
        </div>
      );
    }

    // --- 3 Image Layout ---
    if (totalImages === 3) {
      return (
        <div className="grid grid-cols-2 grid-rows-2 gap-1 h-[250px] md:h-[450px]">
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(0);
            }}
            className="relative row-span-2 cursor-pointer min-h-[120px]"
          >
            {renderMediaCell(images[0], 0, "grid")}
          </div>
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(1);
            }}
            className="relative col-start-2 row-start-1 cursor-pointer max-h-[125px] md:max-h-[450px] min-h-[80px]"
          >
            {renderMediaCell(images[1], 1, "grid")}
          </div>
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(2);
            }}
            className="relative col-start-2 row-start-2 cursor-pointer max-h-[125px] md:max-h-[450px] min-h-[80px]"
          >
            {renderMediaCell(images[2], 2, "grid")}
          </div>
        </div>
      );
    }

    // --- 4+ Image Layout ---
    if (totalImages >= 4) {
      return (
        <div className="grid grid-cols-2 grid-rows-2 gap-1 h-[250px] md:h-[450px]">
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(0);
            }}
            className="relative row-span-2 cursor-pointer min-h-[120px]"
          >
            {renderMediaCell(images[0], 0, "grid")}
          </div>
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(1);
            }}
            className="relative col-start-2 row-start-1 cursor-pointer min-h-[80px]"
          >
            {renderMediaCell(images[1], 1, "grid")}
          </div>
          <div
            onClick={(e) => {
              if (readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              openModal(2);
            }}
            className="relative col-start-2 row-start-2 cursor-pointer min-h-[80px]"
          >
            {renderMediaCell(images[2], 2, "grid")}
            <div
              className="absolute inset-0 bg-black bg-opacity-30 z-10 flex rounded-lg items-center justify-center text-white text-2xl font-semibold pointer-events-none"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
            >
              +{images.length - 3}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  // {totalImages > 4 && idx === 3 && (
  //   <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-3xl font-bold">
  //     +{totalImages - 3}
  //   </div>
  // )}

  return (
    <>
      <div className="rounded-2xl overflow-hidden w-full max-w-full">
        {renderGrid()}
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 flex z-999 backdrop-blur-md"
          onClick={(e) => {
            if (readOnly) return;
            e.stopPropagation();
            setIsModalOpen(false);
          }}
        >
          <ImageDetail slug={slug} setIsModalOpen={setIsModalOpen} />
        </div>
      )}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          setShowLoginModal={() => setShowLoginModal(!showLoginModal)}
        />
      )}
    </>
  );
}
