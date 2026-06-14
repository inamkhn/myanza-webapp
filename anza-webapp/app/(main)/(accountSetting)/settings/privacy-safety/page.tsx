import PrivacyAndSafetyPage from "@/components/SettingComponent/PrivacyAndSafety/PrivacyAndSafety";
import { BLOCK_ENTITY_COUNT_QUERY } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";

interface BlockEntityCountResponse {
  blockedEntitiesCount: number;
}

const PrivacySafety = async () => {
  const client = await serverClient();
  const { data } = await client.query<BlockEntityCountResponse>({
    query: BLOCK_ENTITY_COUNT_QUERY,
  });
  const blockedEntitiesCount = data?.blockedEntitiesCount ?? 0;
  return (
    <div className="pt-3 lg:pt-8 px-1 lg:px-2 text-customTextColor">
      <PrivacyAndSafetyPage blockedEntitiesCount={blockedEntitiesCount} />
    </div>
  );
};

export default PrivacySafety;
