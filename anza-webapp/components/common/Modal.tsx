"use client";
import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  style?: string;
  closeOnOverlayClick?: boolean;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  style,
  closeOnOverlayClick = true,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen) return null;
  if (!mounted) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/30"
      onClick={(e) => {
        e.stopPropagation();
        if (closeOnOverlayClick) onClose();
      }} // Close modal when clicking outside
    >
      <div
        className={`${
          style
            ? style
            : "bg-white rounded-3xl w-[96%] sm:w-[92%] max-w-xl mx-auto relative"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">{children}</div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;
