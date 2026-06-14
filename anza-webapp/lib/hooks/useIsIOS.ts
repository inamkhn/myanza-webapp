import { useEffect, useState } from "react";

export const detectIOS = (): boolean => {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const iOSDevice = /iPad|iPhone|iPod/.test(ua);
  const iPadOSDesktopUA =
    window.navigator.platform === "MacIntel" &&
    (navigator as any).maxTouchPoints > 1;
  return iOSDevice || iPadOSDesktopUA;
};

const useIsIOS = (): boolean => {
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    setIsIOS(detectIOS());
  }, []);

  return isIOS;
};

export default useIsIOS;
