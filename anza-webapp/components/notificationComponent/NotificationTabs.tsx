interface Props {
  activeTab: "All" | "Mentions" | "Silent";
  setActiveTab: (tab: "All" | "Mentions" | "Silent") => void;
}

const NotificationTabs: React.FC<Props> = ({ activeTab, setActiveTab }) => {
  const tabs = ["All", "Mentions", "Silent"];

  return (
    <div className="flex items-center justify-between border-b border-gray-300">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => setActiveTab(tab as "All" | "Mentions" | "Silent")}
          className={`py-2 px-4 text-sm font-semibold cursor-pointer ${
            activeTab === tab
              ? "text-blue-600 border-b-2 border-blue-600"
              : "text-gray-400"
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
};

export default NotificationTabs;
