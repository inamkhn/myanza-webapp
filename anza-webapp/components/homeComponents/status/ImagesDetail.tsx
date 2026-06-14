"use client";
import { useQuery } from "@apollo/client/react";
import ImageDetailLeftSidebar from "./ImageDetailLeftSideBar";
import ImageDetailRightSidebar from "./ImageDetailRightSidebar";
import { SINGLE_POST_QUERY } from "@/lib/graphql/apis";
import { SinglePostType } from "@/utils/types";
import { useState, useEffect } from "react";

interface props {
  slug?: string;
  setIsModalOpen: any;
}

export default function ImageDetail({ slug, setIsModalOpen }: props) {
  const [closeLeftSidebar, setCloseLeftSidebar] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);

  // Detect mobile/tablet
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setCloseLeftSidebar(true); // hide on load
        setIsMobile(true);
      } else {
        setCloseLeftSidebar(false);
        setIsMobile(false);
      }
    };

    handleChange(mediaQuery);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const { data: singlePostData } = useQuery<SinglePostType>(SINGLE_POST_QUERY, {
    variables: { slug },
  });

  return (
    <div className="w-full h-full flex relative ">
      {/* Left Sidebar */}
      {!closeLeftSidebar && (
        <div
          className={`transition-all duration-300 
            ${
              isMobile
                ? "fixed inset-y-0 left-0 w-4/5 max-w-sm bg-white z-50 shadow-lg" // overlay mode
                : "w-[40%]"
            } // inline mode
          `}
        >
          <ImageDetailLeftSidebar
            setCloseLeftSidebar={setCloseLeftSidebar}
            closeLeftSidebar={closeLeftSidebar}
            leftSideBarData={singlePostData}
          />
        </div>
      )}

      {/* Right Sidebar */}
      <ImageDetailRightSidebar
        images={singlePostData?.post?.images}
        setCloseLeftSidebar={setCloseLeftSidebar}
        closeLeftSidebar={closeLeftSidebar}
        setIsModalOpen={setIsModalOpen}
      />

      {/* Dark overlay on mobile when sidebar is open */}
      {isMobile && !closeLeftSidebar && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setCloseLeftSidebar(true)}
        />
      )}
    </div>
  );
}
