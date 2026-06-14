import YourAccountComp from "@/components/SettingComponent/AccountSettings/SettingPage";
import Heading from "@/components/ProfilePlan/Heading";

export default function YourAccount() {
  return (
    <div className="pt-3 lg:pt-10 px-[4%] text-customTextColor">
      <Heading text="Settings" />
      <YourAccountComp />
    </div>
  );
}
