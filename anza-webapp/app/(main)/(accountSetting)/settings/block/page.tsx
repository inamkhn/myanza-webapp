import BlockedAccounts from "@/components/SettingComponent/PrivacyAndSafety/BlockedAcccount";
import { BLOCKED_ENTITIES_QUERY } from "@/lib/graphql/apis";
import { serverClient } from "@/lib/graphql/serverClient";
import { BlockedEntitiesResponse } from "@/utils/settingTypes";

export default async function BlockedAccountsPage() {
  const client = await serverClient();
  const { data } = await client.query<BlockedEntitiesResponse>({
    query: BLOCKED_ENTITIES_QUERY,
    variables: {
      cursor: null,
      limit: 10,
    },
  });
  const blockedEntities = data?.blockedEntities?.entities ?? [];
  const hasMore = data?.blockedEntities?.hasMore ?? false;
  const nextCursor = data?.blockedEntities?.nextCursor ?? null;
  const count = data?.blockedEntities?.count ?? 0;
  return (
    <div className="pt-3 lg:pt-8 w-full  text-customTextColor">
      <BlockedAccounts
        blockedEntities={blockedEntities}
        hasMore={hasMore}
        nextCursor={nextCursor}
        count={count}
      />
    </div>
  );
}
