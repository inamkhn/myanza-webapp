import Heading from "@/components/ProfilePlan/Heading";
import ProfilePlanCard from "@/components/ProfilePlan/ProfilePlanCard";

const BasicPlan = {
  heading: "Basic",
  heading2: "What's Included?",
  includes: [
    { label: "Can Create a Post", included: false },
    { label: "Can Write Caption on Sharing a Post", included: false },
    { label: "Can Comment", included: false },
    { label: "End-to-End Encryption", included: true },
    { label: "Priority Privacy Protection", included: true },
    { label: "Account Trust Badge", included: false },
    { label: "Direct Message to a User", included: false },
    { label: "Full Access", included: false },
  ],
  btn: "Get Started",
};

const VerifiedPlan = {
  heading: "Verified",
  heading2: "What's Included?",
  includes: [
    { label: "Can Create a Post", included: true },
    { label: "Can Write Caption on Sharing a Post", included: true },
    { label: "Can Comment", included: true },
    { label: "End-to-End Encryption", included: true },
    { label: "Priority Privacy Protection", included: true },
    { label: "Account Trust Badge", included: true },
    { label: "Full Access", included: true },
    { label: "Direct Message to a User", included: true },
  ],
  btn: "Let's Verify",
};

export default function ProfilePlan() {
  return (
    <div className="border w-full border-[#C6C6C6] rounded-2xl lg:rounded-[56px] p-2 md:p-12">
      <Heading
        text="Choose Your Experience: Basic vs Verified"
        tag="h1"
        className="text-center pb-2"
      />
      <p className="text-[#aaaaaa] font-medium text-center max-w-[721px] mx-auto pb-4 md:pb-8">
        Upgrade to Verified to unlock the full ANZA experience — complete
        privacy, trusted identity, and enhanced protection. Stay secure, be
        recognized, and connect with confidence.
      </p>
      <div className="flex items-center flex-wrap justify-center gap-8">
        <ProfilePlanCard {...BasicPlan} />
        <ProfilePlanCard {...VerifiedPlan} className="bg-[#FEF6FF]" />
      </div>
    </div>
  );
}
