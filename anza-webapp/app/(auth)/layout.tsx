import Image from "next/image";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-center min-h-screen bg-white px-[4%]">
      <div
        className="w-full max-w-[1536px] flex flex-col lg:flex-row items-center justify-between md:border-2
        md:border-neutral-200 md:rounded-2xl lg:rounded-[56px] lg:max-h-[881px]
        md:px-6 py-1 2xl:py-[30px] xl:px-[131px] 2xl:xl:py-[60px] gap-4 bg-white"
      >
        {/* Logo section */}
        <div className="w-full flex justify-center lg:justify-start">
          <Image
            src="/icons/authPageLogo2.png"
            alt="Logo"
            width={400}
            height={280}
            unoptimized
            className="w-auto h-auto xl:w-full xl:h-full max-w-[180px] lg:max-w-[400px] lg:h-[280px] object-contain"
          />
        </div>

        {/* Auth form area */}
        <div className="flex w-full max-w-[617px] flex-col h-full px-2 py-0 md:p-6 xl:px-10 2xl:xl:py-12 md:border md:border-neutral-200 md:rounded-[40px] text-black gap-2">
          {children}
        </div>
      </div>
    </div>
  );
}
