
import Button from "../button";
import Heading from "./Heading";
import { BlueTick, LightBgTick } from "@/components/icons";

interface Feature {
  label: string;
  included: boolean;
}

interface ProfilePlanCardProps {
  heading: string;
  heading2: string;
  includes: Feature[];
  btn: string;
  className?: string;
}

export default function ProfilePlanCard({
  heading,
  heading2,
  includes,
  btn,
  className,
}: ProfilePlanCardProps) {
  return (
    <div
      className={`max-w-[491px] rounded-2xl lg:rounded-[48px] border border-[#C6C6C6] p-2 md:p-4 lg:p-6 customWidth:p-12 ${className}`}
    >
      <Heading
        text={heading}
        tag="h2"
        className="pb-4 md:pb-8 border-b border-[#C6C6C6] "
      />
      <h3 className="text-lg lg:text-2xl py-4 md:py-8 border-[#C6C6C6]">
        {heading2}
      </h3>

      <ul className="space-y-2 pb-5 md:pb-10">
        {includes.map((feature, index) => (
          <li key={index} className="flex items-center gap-2">
            {/* Render blue or gray checkmark */}
            {feature.included ? (
              <span className="text-blue-500">
                <BlueTick />
              </span>
            ) : (
              <span className="text-gray-400">
                <LightBgTick />
              </span>
            )}
            <span className={feature.included ? "text-black" : "text-gray-400"}>
              {feature.label}
            </span>
          </li>
        ))}
      </ul>

      <Button className="w-full mt-4 bg-btnColor text-white">{btn}</Button>
    </div>
  );
}
