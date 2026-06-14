// "use client";
// import { useRouter } from "next/navigation";

// interface TabsNavProps {
//   currentTab: string;
// }
// const TabsNav: React.FC<TabsNavProps> = ({ currentTab }) => {
//   const router = useRouter();
//   const tabs = ["posts", "replies", "media", "likes"];

//   const handleTabClick = (tab: string) => {
//     router.push(`/profile/${currentTab}/${tab}`);
//   };
//   const activeTab = tabs.includes(currentTab) ? currentTab : "posts";

//   return (
//     <div className="flex items-center justify-between space-x-6 border-b border-gray-200 text-gray-500 text-sm font-semibold">
//       {tabs.map((tab) => (
//         <button
//           key={tab}
//           className={`pb-2 capitalize cursor-pointer ${
//             activeTab === tab ? "text-blue-600 border-b-2 border-blue-600" : ""
//           }`}
//           onClick={() => handleTabClick(tab)}
//         >
//           {tab}
//         </button>
//       ))}
//     </div>
//   );
// };

// export default TabsNav;

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface TabsNavProps {
  profileId: string;
  currentTab: string; // posts | replies | media | likes
}

const TabsNav: React.FC<TabsNavProps> = ({ profileId, currentTab }) => {
  const pathname = usePathname();
  const tabs = ["posts", "replies", "media"];

  const getTabHref = (tab: string) => {
    if (tab === "posts") {
      return `/profile/${profileId}`; // ✅ no /posts in URL
    } else {
      return `/profile/${profileId}/${tab}`;
    }
  };

  const activeTab = tabs.includes(currentTab) ? currentTab : "posts";

  return (
    <div className="flex items-center justify-between space-x-6 border-b border-gray-200 text-gray-500 text-sm font-semibold px-0 md:px-4">
      {tabs.map((tab) => {
        const href = getTabHref(tab);
        const isActive = activeTab === tab;

        return (
          <Link
            key={tab}
            href={href}
            className={`pb-2 capitalize cursor-pointer transition-colors ${
              isActive
                ? "text-blue-600 border-b-2 border-blue-600"
                : "hover:text-gray-700"
            }`}
            scroll={false} // Prevent scroll to top on tab change
            prefetch={false} // Prevent prefetching to avoid unnecessary requests
          >
            {tab}
          </Link>
        );
      })}
    </div>
  );
};

export default TabsNav;
