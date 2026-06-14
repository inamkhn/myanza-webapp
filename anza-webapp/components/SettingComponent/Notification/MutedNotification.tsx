import Heading from "@/components/ProfilePlan/Heading";
import MutedNotificationCard from "./MutedNotificationCard";
import { NotificationSetting } from "@/utils/settingTypes";

const MutedNotification = ({
  notificationSettings,
}: {
  notificationSettings: NotificationSetting[];
}) => {
  return (
    <div className="w-full">
      <Heading text="Muted notifications" />
      <p className="text-[#8E8E8E] text-sm mt-1">
        Mute notifications from people
      </p>
      <div className="pt-2 md:pt-6 w-full">
        <MutedNotificationCard notificationSettings={notificationSettings} />
      </div>
    </div>
  );
};

export default MutedNotification;
