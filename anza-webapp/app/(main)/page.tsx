import HomePage from "@/components/homeComponents/HomeComponent";

// ✅ Force this page to be dynamic (no static caching)
export const dynamic = "force-dynamic";

export default function Home() {
  // ✅ Don't fetch data on server-side to avoid 504 timeouts on slow connections
  // Let the client component handle the data fetching after hydration
  return <HomePage initialPosts={[]} />;
}
