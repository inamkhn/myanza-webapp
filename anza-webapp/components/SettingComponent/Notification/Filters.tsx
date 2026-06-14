import FilterCard from "./FilterCard";
import Heading from "@/components/ProfilePlan/Heading";

const FiltersPage = () => {
  return (
    <div>
      <Heading text="Filters" />
      <p className="text-[#8E8E8E] text-sm">
        Choose the notifications that you&rsquo;d like to see - and those you
        don&rsquo;t.
      </p>
      <div className="pt-8 w-full">
        <FilterCard />
      </div>
    </div>
  );
};

export default FiltersPage;
