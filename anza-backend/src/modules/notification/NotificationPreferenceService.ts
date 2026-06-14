
import { notificationTypeRegistry } from "../../core/notification/registry";

export class NotificationPreferenceService {
    constructor() { }

    async shouldDeliverNotification(
        key: string,
        settingsMap: Map<string, boolean>,
    ): Promise<boolean> {

        let current: string | null = key;

        while (current) {
          const muted = settingsMap.get(current);
      
          if (muted === true) {
            return false;
          }
      
          current = notificationTypeRegistry.getParent(current);
        }
      
        return true;
    }
}
