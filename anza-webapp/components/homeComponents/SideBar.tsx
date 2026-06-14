"use client";

import {
  HomeIcon,
  MenuHomeIcon,
  MenuMessageIcon,
  MenuNotificationIcon,
  MenuSavedIcon,
  MenuProfileIcon,
  MenuMoreIcon,
  MoreThreeDotIcon,
} from "../icons";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@apollo/client/react";
import { LOGOUT_USER } from "@/lib/graphql/apis";
import client from "@/lib/apollo-client";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { clearUser } from "@/redux/store/slices/authSlices";

const SideBar = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  // Detect outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isMenuOpen]);

  const [logoutUser, { loading }] = useMutation(LOGOUT_USER, {
    onCompleted: async () => {
      localStorage.clear();
      sessionStorage.clear();
      await client.clearStore();
      dispatch(clearUser());
      router.push("/");
    },
  });

  const handleLogout = () => {
    logoutUser();
    setIsMenuOpen(false);
  };

  const handleSettings = () => {
    router.push("/settings");
    setIsMenuOpen(false);
  };

  return (
    <div>
      <div className="flex flex-col justify-start ">
        <div className=" h-auto xl:w-full xl:h-full max-w-[180px] lg:max-w-[240px] lg:h-[200px]">
          <HomeIcon />
        </div>
        <div className="mt-32 px-4">
          <div className="flex items-center gap-2">
            <MenuHomeIcon />
            <p className="text-2xl font-sans">Home</p>
          </div>
          <div className="flex items-center gap-2 my-4">
            <MenuNotificationIcon />
            <p className="text-2xl font-sans">Notifications</p>
          </div>
          <div className="flex items-center gap-2 my-4">
            <MenuMessageIcon />
            <p className="text-2xl font-sans">Messages</p>
          </div>
          <div className="flex items-center gap-2 my-4">
            <MenuSavedIcon />
            <p className="text-2xl font-sans">Saved</p>
          </div>
          <div className="flex items-center gap-2 my-4">
            <MenuProfileIcon />
            <p className="text-2xl font-sans">Profile</p>
          </div>
          <div className="flex items-center gap-2 my-4">
            <MenuMoreIcon />
            <p className="text-2xl font-sans">More</p>
          </div>
        </div>
      </div>

      {/* Three Dots Menu - Visible only on tablet and mobile */}
      <div className="md:hidden lg:hidden xl:hidden fixed bottom-20 right-4 z-50">
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-2 rounded-full hover:bg-gray-100 transition-colors"
          >
            <MoreThreeDotIcon color="#1C1C1C" />
          </button>

          {isMenuOpen && (
            <div
              ref={modalRef}
              className="absolute bottom-12 right-0 bg-white border border-gray-300 shadow-lg rounded-xl px-3 py-2 w-48"
            >
              <button
                onClick={handleSettings}
                className="w-full text-left text-[#1C1C1C] font-medium px-3 py-2 rounded-md hover:bg-gray-100 transition"
              >
                Settings
              </button>
              <button
                onClick={handleLogout}
                disabled={loading}
                className="w-full text-left text-[#1D9BF0] font-medium px-3 py-2 rounded-md hover:bg-gray-100 transition disabled:opacity-50"
              >
                {loading ? "Logging out..." : "Log out"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SideBar;
