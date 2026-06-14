"use client";
import { ReactNode, useState } from "react";
import { HiOutlineEye } from "react-icons/hi";
import { HiOutlineEyeSlash } from "react-icons/hi2";

type InputProps = {
  type?: string;
  name: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  icon?: ReactNode;
  required?: boolean;
};

export default function Input({
  type = "text",
  name,
  value,
  onChange,
  placeholder,
  className = "",
  icon,
  required = false,
}: InputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";

  const handleIconClick = () => {
    if (isPassword) {
      setShowPassword(!showPassword);
    }
    // You can expand this later if other input types use icons with action
  };

  return (
    <div className="relative w-full">
      <input
        type={isPassword && showPassword ? "text" : type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`border border-neutral-300 text-[#AAAAAA] rounded-[40px] px-4 py-2 md:py-3 text-sm w-full pr-12 ${className}`}
        required={required}
      />

      {(isPassword || icon) && (
        <button
          type="button"
          onClick={handleIconClick}
          className="absolute top-1/2 right-4 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors"
        >
          {isPassword ? (
            !showPassword ? (
              <HiOutlineEyeSlash size={20} />
            ) : (
              <HiOutlineEye size={20} />
            )
          ) : (
            icon
          )}
        </button>
      )}
    </div>
  );
}
