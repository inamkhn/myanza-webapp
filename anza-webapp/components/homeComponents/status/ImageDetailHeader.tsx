import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";

export default function ImageDetailHeader({
  setCloseLeftSidebar,
  closeLeftSidebar,
}: {
  setCloseLeftSidebar: React.Dispatch<React.SetStateAction<boolean>>;
  closeLeftSidebar: boolean;
}) {
  return (
    <div className="h-[80px] w-full p-2 md:p-5 flex justify-end">
      <div
        className="w-[10px] md:w-[15px] lg:w-[20px]  cursor-pointer"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {closeLeftSidebar && (
          <IoIosArrowForward
            className="absolute md:top-3  text-black"
            size={32}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setCloseLeftSidebar(!closeLeftSidebar);
            }}
          />
        )}
        {/* {!closeLeftSidebar && ( */}
        <IoIosArrowBack
          className="text-black"
          size={32}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setCloseLeftSidebar(!closeLeftSidebar);
          }}
        />
        {/* )} */}
      </div>
    </div>
  );
}
