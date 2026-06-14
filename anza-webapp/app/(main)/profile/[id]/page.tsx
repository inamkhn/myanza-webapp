import ProfilePages from "@/components/ProfileComponent/ProfilePage";
import { VERIFICATION_STATUS_QUERY_PROFILE } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { VerificationStatusData } from "@/utils/types";

const ProfilePage = async () => {
  const client = await serverClient();

  const { data: verificationStatusData } = await client
    .query<VerificationStatusData>({
      query: VERIFICATION_STATUS_QUERY_PROFILE,
      fetchPolicy: "network-only",
    })
    .catch((error) => {
      console.log("error in verificationStatusData", error);
      return {
        data: null,
      };
    });

  return (
    <ProfilePages
      verificationStatusData={verificationStatusData as VerificationStatusData}
    />
  );
};

export default ProfilePage;
