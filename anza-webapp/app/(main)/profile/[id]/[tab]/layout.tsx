import ProfilePages from "@/components/ProfileComponent/ProfilePage";
import { VERIFICATION_STATUS_QUERY_PROFILE } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { VerificationStatusData } from "@/utils/types";
import ProfileTabLayoutClient from "./ProfileTabLayoutClient";

export default async function ProfileTabLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string; tab?: string }>;
}) {
  const { id, tab } = await params;
  const client = await serverClient();
  const { data: verificationStatusData } = await client
    .query<VerificationStatusData>({
      query: VERIFICATION_STATUS_QUERY_PROFILE,
      fetchPolicy: "network-only",
    })
    .catch(() => ({ data: null }));

  return (
    <div className="">
      {/* Profile Header (same as profile/[id]/page, but rendered here so serverClient is only used in Server Component) */}
      <ProfilePages
        verificationStatusData={verificationStatusData as VerificationStatusData}
      />
      <ProfileTabLayoutClient profileId={id} currentTab={tab || "posts"}>
        {children}
      </ProfileTabLayoutClient>
    </div>
  );
}
