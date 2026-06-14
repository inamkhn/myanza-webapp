"use client";
import { EmptyPeopleIcon } from "@/components/icons";

export default function EmptyPeople() {
  return (
    <div className="flex flex-col items-center justify-center h-[300px] text-center px-4 gap-4 ">
      <EmptyPeopleIcon />
      <p className="text-[#8E8E8E] text-lg">
        No profiles match your search right now
      </p>
    </div>
  );
}
