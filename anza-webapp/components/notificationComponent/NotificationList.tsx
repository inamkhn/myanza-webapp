import { formatNotification } from "@/utils/notificationFormatterHelper";
import NotificationItems from "./NotificationItems";
import { NotificationItem } from "@/utils/notificationTypes";

interface Props {
  notifications: NotificationItem[];
  notificationQuery: string;
  selectionMode?: boolean;
  onEnterSelectionMode?: () => void;
  selectedIds?: Set<string>;
  onToggleOne?: (id: string, checked: boolean) => void;
  onRemoveSingle?: (id: string) => void;
}

const NotificationList: React.FC<Props> = ({
  notifications,
  notificationQuery,
  selectionMode = false,
  onEnterSelectionMode,
  selectedIds = new Set(),
  onToggleOne,
  onRemoveSingle,
}) => {
  return (
    <div className="w-full">
      {notifications.map((n) => {
        const formatted = formatNotification(n);
        return (
          <NotificationItems
            key={n.id}
            data={formatted}
            selected={selectedIds.has(n.id)}
            onToggleSelect={
              selectionMode && onToggleOne
                ? (checked) => onToggleOne(n.id, checked)
                : undefined
            }
            onLongPress={onEnterSelectionMode}
            onRemoveClick={
              onRemoveSingle ? () => onRemoveSingle(n.id) : undefined
            }
          />
        );
      })}
    </div>
  );
};

export default NotificationList;
