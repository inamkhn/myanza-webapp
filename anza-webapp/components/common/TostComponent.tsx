"use client";
import React, { useEffect } from "react";
import { GoX } from "react-icons/go";

interface ToastProps {
  message: string;
  description?: string;
  type?: "success" | "warning" | "error" | "info" | "brand" | "default";
  duration?: number; // in ms
  onClose: () => void;
  onClick?: () => void;
  buttonText?: string;
  /** "fixed" = bottom of viewport (page), "absolute" = bottom of parent (default) */
  position?: "absolute" | "fixed";
}

const SuccessIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 12.6111L8.92308 17.5L20 6.5" stroke="#4CAF50" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const ErrorIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 6L6 18M6 6L18 18" stroke="#F44336" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const WarningSolidIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFC107" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2L1 21H23L12 2ZM11 16H13V18H11V16ZM11 10H13V14H11V10Z" fill="#F59E0B"/>
  </svg>
);

const InfoSolidIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="#3F51B5" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM11 17V11H13V17H11ZM12 9.5C11.17 9.5 10.5 8.83 10.5 8C10.5 7.17 11.17 6.5 12 6.5C12.83 6.5 13.5 7.17 13.5 8C13.5 8.83 12.83 9.5 12 9.5Z" fill="#3F51B5"/>
  </svg>
);

const BrandCheckIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M4 12.6111L8.92308 17.5L20 6.5"
      stroke="#3F51B5"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Toast: React.FC<ToastProps> = ({
  message,
  description,
  type = "default",
  duration = 5000,
  onClose,
  onClick,
  buttonText,
  position = "absolute",
}) => {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const positionClass =
    position === "fixed"
      ? "fixed bottom-10 left-1/2 -translate-x-1/2"
      : "absolute bottom-10 left-1/2 -translate-x-1/2";

  if (type !== "default") {
    const typeStyles = {
      success: {
        wrapper: "bg-[#F3FAF4] border-[#4CAF50]",
        icon: <SuccessIcon />,
      },
      warning: {
        wrapper: "bg-[#FFFDF4] border-[#FFC107]",
        icon: <WarningSolidIcon />,
      },
      error: {
        wrapper: "bg-[#FFF6F6] border-[#F44336]",
        icon: <ErrorIcon />,
      },
      info: {
        wrapper: "bg-[#F4F5FB] border-[#3F51B5]",
        icon: <InfoSolidIcon />,
      },
      brand: {
        wrapper: "bg-[#EEF1FF]",
        icon: <BrandCheckIcon />,
      },
    };

    const style = typeStyles[type];

    return (
      <div
        className={`${positionClass} ${style.wrapper} border py-1 pl-1 pr-4 rounded-full flex items-stretch gap-2 shadow-lg cursor-pointer z-[9999] whitespace-nowrap min-w-max`}
        onClick={(e) => {
          if (onClick) onClick();
        }}
      >
        <div className="flex shrink-0 self-center">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.05)]">
            {style.icon}
          </div>
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-0">
          <span className="text-sm text-[#1C1C1C] leading-snug">
            {message}
          </span>
          {description && (
            <span className="text-xs text-[#6A7282] leading-snug">
              {description}
            </span>
          )}
        </div>
        {buttonText && (
          <div className="ml-3 flex items-center border-l border-gray-200 pl-3 pr-0.5">
            <span
              onClick={(e) => {
                e.stopPropagation();
                if (onClick) onClick();
              }}
              className="text-xs font-semibold text-[#3F51B5] hover:underline"
            >
              {buttonText}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Fallback for default old toast
  return (
    <div
      className={`${positionClass} bg-[#92a0ec] text-white text-xs px-4 py-2 rounded-full flex items-center gap-4 cursor-pointer z-50 whitespace-nowrap`}
    >
      <span>{message}</span>
      <div className="flex items-center gap-3">
        {buttonText && (
          <p
            onClick={(e) => {
              e.stopPropagation();
              onClick?.();
            }}
            className="text-[#3F51B5] underline cursor-pointer whitespace-nowrap"
          >
            {buttonText}
          </p>
        )}
        <GoX
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        />
      </div>
    </div>
  );
};

export default Toast;
