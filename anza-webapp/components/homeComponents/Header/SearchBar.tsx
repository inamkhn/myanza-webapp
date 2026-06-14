import { FiSearch } from "react-icons/fi";

type SearchBarProps = {
  placeholder?: string;
  setSearchText?: React.Dispatch<React.SetStateAction<string>>;
  searchText?: string;
};

const SearchBar = ({
  placeholder = "Search...",
  setSearchText,
  searchText,
}: SearchBarProps) => {
  return (
    <div className="flex items-center px-4 md:py-2 py-1 border border-[#8E8E8E] rounded-full w-full mx-auto ">
      <FiSearch className="text-gray-400 text-lg mr-3" />
      <input
        type="text"
        placeholder={placeholder}
        value={searchText}
        onChange={(e) => setSearchText?.(e.target.value)}
        className="w-full outline-none text-gray-700 placeholder-gray-400"
      />
    </div>
  );
};

export default SearchBar;
