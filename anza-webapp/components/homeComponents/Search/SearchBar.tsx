"use client";

import { useState, useEffect } from "react";
import { IoClose } from "react-icons/io5";
import { usePathname, useRouter } from "next/navigation";

interface SearchBarProps {
  onFocus: () => void;
  onClear: () => void;
  setSearchValue: React.Dispatch<React.SetStateAction<string>>;
  searchValue?: string;
  onSearch?: (query: string) => void;
}

export default function SearchBar({
  onFocus,
  onClear,
  setSearchValue,
  searchValue = "",
  onSearch,
}: SearchBarProps) {
  const [value, setValue] = useState(searchValue);
  const router = useRouter();
  const pathname = usePathname();
  // Sync internal state with prop when searchValue changes externally (e.g., from hashtag click)
  useEffect(() => {
    setValue(searchValue);
  }, [searchValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    setSearchValue(e.target.value);
    if (e.target.value) {
      onFocus();
    } else {
      onClear();
    }
  };

  const handleClear = () => {
    setValue("");
    setSearchValue("");
    onClear();
    if (pathname === "/explore") {
      router.push("/");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && value.trim()) {
      e.preventDefault();
      if (onSearch) {
        onSearch(value.trim());
      }
    }
  };

  return (
    <div className="relative w-full lg:-mt-6 md:-mt-2 ">
      <input
        type="text"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder="Search..."
        onFocus={onFocus}
        className="  pr-12 w-full rounded-full border   border-[#C6C6C6] px-5 py-3 text-sm focus:outline-none focus:border-none focus:ring-2 text-customTextColor focus:ring-btnColor/40"
      />
      {value && (
        <button
          onClick={handleClear}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700" 
        >
          <IoClose size={20} />
        </button>
      )}
    </div>
  );
}
