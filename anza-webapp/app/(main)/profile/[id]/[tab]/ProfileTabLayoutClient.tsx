"use client";

import TabsNav from "@/components/ProfileComponent/tabsComponent/TabsNav";

export default function ProfileTabLayoutClient({
  profileId,
  currentTab,
  children,
}: {
  profileId: string;
  currentTab: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Tabs Nav (always visible) */}
      <div className="mt-4 p-1 md:px-4 md:py-0 md:mt-4">
        <TabsNav profileId={profileId} currentTab={currentTab} />
      </div>
      {/* Tab content */}
      <div className="">{children}</div>
    </>
  );
}
