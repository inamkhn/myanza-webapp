"use client";
import Button from "@/components/button";
import { useRouter } from "next/navigation";

export default function Reset() {
  const router = useRouter();
  return (
    <>
      <h1 className="text-4xl font-bold w-full text-left">
        Reset your password
      </h1>
      <p className="text-[#AAAAAA] font-medium">
        We sent an email to johnsmith@gmail.com with a link to reset your
        password.
      </p>
      <Button
        onClick={() => router.push("/new-password")}
        type="button"
        className="w-full bg-[#3F51B5] text-white font-bold py-2 px-4 rounded"
      >
        Next
      </Button>
    </>
  );
}
