"use client";
import Button from "@/components/button";
import { GoogleIcon } from "@/components/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SignUpPage() {
  const router = useRouter();
  return (
    <>
      <h1 className="text-3xl  2xl:text-4xl font-bold py-3  text-left w-full">
        Join now.
      </h1>
      <Link href="/create-account" className="w-full">
        <Button className="w-full bg-[#3F51B5] text-white py-2.5 md:py-4  text-center border border-[#3F51B5]">
          Create an account
        </Button>
      </Link>
      <Button className="w-full bg-white py-3 md:py-4 border hidden border-[#3F51B5] text-[#3F51B5]  items-center justify-center gap-2">
        <span>
          <GoogleIcon />
        </span>{" "}
        Sign in with Google
      </Button>
      <div className="w-full hidden relative">
        <div className="w-full h-0.5 bg-neutral-200 relative" />
        <span className="text-[#8E8E8E] px-2 bg-white absolute left-[40%] md:left-1/2 -top-2.5 font-medium">
          OR
        </span>
      </div>
      <div>
        <p className="text-[#8E8E8E] font-medium text-left w-full mb-1">
          Already have an account?
        </p>
        <Button
          onClick={() => router.push("/login")}
          className="w-full bg-white text-[#3F51B5] py-2.5 md:py-4 border border-[#3F51B5]"
        >
          Sign in
        </Button>
      </div>
      {/* <Button className="w-full bg-white text-[#3F51B5] py-4 border border-[#3F51B5]">
        Continue as Guest
      </Button> */}
      <p className="text-[#8E8E8E] text-sm text-left w-full ">
        By signing up, you agree to the{" "}
        <Link href="/privacy-policy" className="text-[#3F51B5] hover:underline cursor-pointer font-bold">Privacy Policy</Link>,{" "}
        and <Link href="/cookie-policy" className="text-[#3F51B5] hover:underline cursor-pointer font-bold">Cookie Policy</Link>.
      </p>
    </>
  );
}
