import MutedNotification from "@/components/SettingComponent/Notification/MutedNotification";
import { GetNotificationSettingsResponse } from "@/utils/settingTypes";
import { serverClient } from "@/lib/graphql/serverClient";
import { GET_NOTIFICATION_SETTINGS_QUERY } from "@/lib/graphql/apis";

const AdvancedFiltersPage = async () => {
  const client = await serverClient();
  const { data } = await client.query<GetNotificationSettingsResponse>({
    query: GET_NOTIFICATION_SETTINGS_QUERY,
    fetchPolicy: "no-cache",
  });

  const notificationSettings = data?.notificationSettings ?? [];
  return (
    <div className="pt-2 md:pt-10 px-[2%] text-customTextColor">
      <MutedNotification notificationSettings={notificationSettings} />
    </div>
  );
};

export default AdvancedFiltersPage;
