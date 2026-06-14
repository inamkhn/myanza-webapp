import { RootState } from "@/redux/store";
import { useSelector } from "react-redux";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import { getImageUrl } from "@/utils/Helper";
import Image from "next/image";

export default function CreatePostUserProfile({ height }: { height?: number }) {
  const user = useSelector((state: RootState) => state.auth.user);

  const isActiveCompany = user?.profile?.__typename === "CompanyProfile";

  return (
    <div>
      {isActiveCompany ? (
        <>
          {user?.profile?.__typename === "CompanyProfile" &&
          user?.profile?.logo ? (
            <div className="relative">
              <Image
                src={getImageUrl(user?.profile?.logo)}
                alt="User"
                width={40}
                height={40}
                className="rounded-full w-10 h-10"
              />
            </div>
          ) : (
            <div className="relative w-10 h-10">
              <TextShowOnProfile
                firstLetter={
                  user?.profile?.name?.charAt(0).toUpperCase() ?? "A"
                }
                textColor="text-[#3F51B5]"
                textSize="text-md"
                className={`w-10 h-10
                  rounded-md bg-[#F6A6FF4D] flex items-center justify-center `}
              />
              <div className="rounded-full  absolute bottom-0 -right-2 bg-white">
                {user?.profile?.__typename === "CompanyProfile" &&
                user?.profile?.user?.profileImage ? (
                  <Image
                    src={getImageUrl(user?.profile?.user?.profileImage)}
                    alt="User"
                    width={20}
                    height={20}
                    unoptimized
                    className="rounded-full w-6 h-6"
                  />
                ) : (
                  <TextShowOnProfile
                    firstLetter={
                      user?.profile?.__typename === "CompanyProfile"
                        ? user?.profile?.user?.name?.charAt(0).toUpperCase()
                        : "A"
                    }
                    width={6}
                    height={6}
                    textSize="xs"
                  />
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {user?.profile?.profileImage ? (
            <Image
              src={getImageUrl(user?.profile?.profileImage)}
              alt="User"
              width={40}
              height={40}
              unoptimized // this is the option to disable image optimization for this specific image
              className={`rounded-full w-10 h-${height}`}
            />
          ) : (
            <TextShowOnProfile
              firstLetter={user?.profile?.name?.charAt(0).toUpperCase() ?? "A"}
            />
          )}
        </>
      )}
    </div>
  );
}
