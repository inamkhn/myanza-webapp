"use client";
import Button from "@/components/button";
import Input from "@/components/common/input";
import { Eye } from "@/components/icons";
import { useRouter } from "next/navigation";

export default function Step3() {
  const router = useRouter();
  return (
    <>
      <h1 className="text-4xl font-bold  text-left w-full">
        You&apos;re almost in!
      </h1>
      <p className={`text-[#717171] text-sm `}>
        A secure sign-in token has been sent to your email. Please check your
        inbox and use the token to complete your login.
      </p>
      <Input
        type="text"
        placeholder="Type your token"
        name="token"
        className=""
        icon={<Eye />}
      />
      <p className="text-[#3F51B5] -mt-2 ml-2 font-medium">
        Didn&apos;t receive email?
      </p>
      <div className="mt-6 flex items-center gap-4">
        <Button
          onClick={() => router.back()}
          type="button"
          className="w-full bg-white text-[#3F51B5] border border-[#3F51B5] rounded-[40px]"
        >
          Back
        </Button>
        <Button
          onClick={() => router.push("/")}
          type="button"
          className="w-full bg-[#3F51B5] text-white  rounded-[40px]"
        >
          Next
        </Button>
      </div>
    </>
  );
}
