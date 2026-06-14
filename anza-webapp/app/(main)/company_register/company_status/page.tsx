"use client";

import { clearAllSteps } from "@/redux/store/slices/companySlice";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";

export default function CompanyStatus() {
  const router = useRouter();
  const dispatch = useDispatch();
  return (
    <div className="w-full mt-10">
      <div className="flex flex-col items-center justify-center w-full">
        <h2 className="text-2xl font-semibold mb-2 text-black">
          Company Created
        </h2>
        <p className="text-md text-[#393939]">
          Verification Status <span className="text-[#3F51B5] ">Pending</span>
        </p>
        <button className="px-4 py-2 rounded-full border-1 my-2  text-white bg-gray-300">
          Go to Company Dashboard
        </button>
        <button
          onClick={() => {
            dispatch(clearAllSteps());
            router.push("/");
          }}
          className="text-[#393939] underline cursor-pointer"
        >
          Return to personal
        </button>
      </div>
    </div>
  );
}
