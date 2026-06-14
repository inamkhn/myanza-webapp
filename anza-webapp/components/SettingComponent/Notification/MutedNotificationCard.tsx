"use client";

import { UPDATE_NOTIFICATION_SETTINGS_MUTATION } from "@/lib/graphql/apis";
import {
  NotificationSetting,
  UpdateNotificationSettingNode,
  UpdateNotificationSettingsInput,
  UpdateNotificationSettingsResponse,
} from "@/utils/settingTypes";
import { useMutation } from "@apollo/client/react";
import { useState, useEffect } from "react";
import { BiChevronUp, BiChevronDown } from "react-icons/bi";
import { MuteAllNotificationsIcon } from "@/components/icons";

/** Flatten nested notification settings into a single list (preserves tree order) */
function flattenSettings(
  settings: NotificationSetting[]
): NotificationSetting[] {
  const result: NotificationSetting[] = [];
  function walk(items: NotificationSetting[]) {
    for (const item of items) {
      result.push(item);
      if (item.children?.length) walk(item.children);
    }
  }
  walk(settings);
  return result;
}

/** Update muted in a nested structure by id */
function updateSettingMuted(
  settings: NotificationSetting[],
  id: string,
  muted: boolean
): NotificationSetting[] {
  return settings.map((s) => {
    if (s.id === id) return { ...s, muted };
    if (s.children?.length) {
      return { ...s, children: updateSettingMuted(s.children, id, muted) };
    }
    return s;
  });
}

/** Set muted for all nodes in the tree */
function setAllMuted(
  settings: NotificationSetting[],
  muted: boolean
): NotificationSetting[] {
  return settings.map((s) => ({
    ...s,
    muted,
    children: s.children?.length ? setAllMuted(s.children, muted) : undefined,
  }));
}

/** Merge a node from mutation response into the tree by id */
function mergeNodeIntoTree(
  settings: NotificationSetting[],
  node: UpdateNotificationSettingNode
): NotificationSetting[] {
  return settings.map((s) => {
    if (s.id === node.id) {
      return {
        ...node,
        children: node.children?.length
          ? (node.children as NotificationSetting[])
          : s.children,
      } as NotificationSetting;
    }
    if (s.children?.length) {
      return { ...s, children: mergeNodeIntoTree(s.children, node) };
    }
    return s;
  });
}

/** Toggle switch: on (blue) = muted, off (gray) = not muted */
function ToggleSwitch({
  checked,
  disabled,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-4 w-7 flex-shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus:outline-none    ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${checked ? "bg-[#3F51B5]" : "bg-gray-300"}`}
    >
      <span
        className={`pointer-events-none inline-block h-3 w-3 shrink-0 transform rounded-full bg-white shadow ring-0 transition ${
          checked ? "translate-x-3" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

const MutedNotificationCard = ({
  notificationSettings,
}: {
  notificationSettings: NotificationSetting[];
}) => {
  const [settings, setSettings] =
    useState<NotificationSetting[]>(notificationSettings);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  // Sync all checkboxes and data when the query response (notificationSettings) arrives or updates.
  // Keep all categories closed when user first lands on the page.
  useEffect(() => {
    setSettings(notificationSettings);
    setExpandedIds(new Set());
  }, [notificationSettings]);

  const [updateNotificationSettings] = useMutation<
    UpdateNotificationSettingsResponse,
    UpdateNotificationSettingsInput
  >(UPDATE_NOTIFICATION_SETTINGS_MUTATION);

  const handleUpdateNotificationSettings = async (
    notificationTypeId: string
  ) => {
    try {
      const result = await updateNotificationSettings({
        variables: { notificationTypeId },
      });
      const node = result.data?.updateNotificationSetting?.node;
      if (node) {
        setSettings((prev) => mergeNodeIntoTree(prev, node));
        // Auto-expand when response includes children so user sees them
        if (node.children?.length) {
          setExpandedIds((prev) => new Set([...prev, node.id]));
        }
      } else {
        setSettings((prev) => {
          const flat = flattenSettings(prev);
          const current = flat.find((s) => s.id === notificationTypeId);
          const nextMuted = current ? !current.muted : false;
          return updateSettingMuted(prev, notificationTypeId, nextMuted);
        });
      }
    } catch (error) {
      console.error("Failed to update notification settings:", error);
    }
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = async () => {
    const firstRoot = settings[0];
    const isMuteAllFirst =
      firstRoot?.label?.toLowerCase().includes("mute all") &&
      firstRoot?.children?.length;
    // When we have Mute All root, its muted field is the source of truth from API (enabled = mute all on)
    const allMutedCurrent = isMuteAllFirst
      ? Boolean(firstRoot?.muted)
      : flattenSettings(settings).every((s) => s.muted);
    const nextMuted = !allMutedCurrent;

    // Both ON and OFF: single API call with Mute All node id; update tree from response
    if (isMuteAllFirst && firstRoot) {
      try {
        const result = await updateNotificationSettings({
          variables: { notificationTypeId: firstRoot.id },
        });
        const node = result.data?.updateNotificationSetting?.node;
        if (node) {
          setSettings((prev) => mergeNodeIntoTree(prev, node));
        } else {
          setSettings((prev) => setAllMuted(prev, nextMuted));
        }
      } catch (e) {
        console.error("Failed to update mute all:", e);
      }
    } else {
      setSettings((prev) => setAllMuted(prev, nextMuted));
    }
  };

  /** Renders a single row (label, description, toggle) - for items with no children */
  const renderRowOnly = (
    setting: NotificationSetting,
    indent: boolean = false
  ) => (
    <div
      key={setting.id}
      className={`flex items-center justify-between py-4 ${
        indent ? "pl-6 md:pl-8 border-t border-gray-100" : ""
      }`}
    >
      <div className="min-w-0 flex-1 pr-3">
        <p className="font-medium text-[#000000]">{setting.label}</p>
        <p className="text-sm text-[#8E8E8E] mt-0.5">{setting.description}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <ToggleSwitch
          checked={setting.disabledByParent || setting.muted}
          disabled={setting.disabledByParent}
          onChange={() => handleUpdateNotificationSettings(setting.id)}
          ariaLabel={`${
            setting.disabledByParent || setting.muted ? "Unmute" : "Mute"
          } ${setting.label}`}
        />
      </div>
    </div>
  );

  /**
   * Recursive: render a setting as either an expandable category (if it has children)
   * or a single row. Children get the same expand/toggle behavior at any depth.
   */
  const renderCategory = (
    setting: NotificationSetting,
    isNested: boolean = false
  ) => {
    const hasChildren = (setting.children?.length ?? 0) > 0;
    const isExpanded = expandedIds.has(setting.id);

    const header = (
      <div
        className={`flex items-center justify-between ${
          isNested ? "py-3 px-2 md:px-4" : "py-1 px-2 md:px-5"
        }`}
      >
        <div className="flex items-center min-w-0 flex-1 pr-3 gap-2">
          {hasChildren && (
            <button
              type="button"
              onClick={() => toggleExpanded(setting.id)}
              className="p-1 text-gray-500 hover:text-gray-700 flex-shrink-0"
              aria-label={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? (
                <BiChevronUp size={22} className="text-[#1C1C1C]" />
              ) : (
                <BiChevronDown size={22} className="text-[#1C1C1C]" />
              )}
            </button>
          )}
          <div className="min-w-0">
            <p className="text-[#000000]">{setting.label}</p>
            <p className="text-xs md:text-sm text-[#8E8E8E] mt-0.5">
              {setting.description}
            </p>
          </div>
        </div>
        <ToggleSwitch
          checked={setting.disabledByParent || setting.muted}
          disabled={setting.disabledByParent}
          onChange={() => handleUpdateNotificationSettings(setting.id)}
          ariaLabel={`${
            setting.disabledByParent || setting.muted ? "Unmute" : "Mute"
          } ${setting.label}`}
        />
      </div>
    );

    const childrenBlock =
      hasChildren && isExpanded && setting.children!.length > 0 ? (
        <div
          className={
            isNested
              ? "border-t border-gray-100 bg-gray-50/30 pl-4 md:pl-6"
              : "border-t border-gray-100 bg-gray-50/50"
          }
        >
          {setting.children!.map((child) =>
            (child.children?.length ?? 0) > 0 ? (
              <div key={child.id} className="border-b border-gray-100 last:border-b-0">
                {renderCategory(child, true)}
              </div>
            ) : (
              <div key={child.id} className="px-4 md:px-5">
                {renderRowOnly(child, true)}
              </div>
            )
          )}
        </div>
      ) : null;

    if (isNested) {
      return (
        <div key={setting.id}>
          {header}
          {childrenBlock}
        </div>
      );
    }

    return (
      <div
        key={setting.id}
        className="rounded-xl border border-gray-200 bg-white overflow-hidden"
      >
        {header}
        {childrenBlock}
      </div>
    );
  };

  const firstRoot = settings[0];
  const isMuteAllFirst =
    firstRoot?.label?.toLowerCase().includes("mute all") &&
    firstRoot?.children?.length;

  // Mute All checkbox: when first root is "Mute All", use root.muted from API (categories may have muted: false + disabledByParent: true)
  const allMuted = isMuteAllFirst
    ? Boolean(firstRoot?.muted)
    : (() => {
        const flat = flattenSettings(settings);
        return flat.length > 0 && flat.every((s) => s.muted);
      })();

  const categoryItems =
    isMuteAllFirst && firstRoot?.children?.length
      ? firstRoot.children
      : settings;

  return (
    <div className="w-full space-y-6">
      {/* Mute All card (when first root is "Mute All") */}
      {isMuteAllFirst && firstRoot && (
        <div className="rounded-xl border border-gray-200 bg-white p-2 md:px-5 flex items-center gap-2 md:gap-4">
          <div className="flex-shrink-0 text-gray-400">
            <MuteAllNotificationsIcon />
          </div>
          <div className="min-w-0 flex-1">
            <p className=" text-[#000000] text-base md:text-lg">
              {firstRoot.label}
            </p>
            <p className="text-xs md:text-sm text-[#8E8E8E] mt-0.5">
              {firstRoot.description}
            </p>
          </div>
          <ToggleSwitch
            checked={allMuted}
            onChange={handleSelectAll}
            ariaLabel="Mute all notifications"
          />
        </div>
      )}

      {/* Categories heading and cards */}
      {categoryItems.length > 0 && (
        <>
          <h3 className="text-base  text-[#555555]">Categories</h3>
          <div className="space-y-3">
            {categoryItems.map((item) =>
              (item.children?.length ?? 0) > 0 ? (
                renderCategory(item)
              ) : (
                <div
                  key={item.id}
                  className="rounded-xl border border-gray-200 bg-white shadow-sm px-4 md:px-5"
                >
                  {renderRowOnly(item, false)}
                </div>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MutedNotificationCard;
