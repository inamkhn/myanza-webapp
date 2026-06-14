import { ChatsListSectionSkeleton } from "@/components/MessageComponent/MessagesSkeleton";

export default function Loading() {
  return (
    <section className="box-border flex h-full min-h-0 flex-col px-[2%] text-black">
      <div
        data-messages-scroll
        className="min-h-0 flex-1 overflow-y-auto scrollbar-hidden pb-8 md:pb-10"
      >
        <ChatsListSectionSkeleton />
      </div>
    </section>
  );
}
