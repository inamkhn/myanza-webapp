import SinglePostDetails from "@/components/homeComponents/status/SinglePostDetail";
import { serverClient } from "@/lib/graphql/serverClient";
import { gql } from "@apollo/client";
import type { Metadata } from "next";
import { Suspense } from "react";

function toAbsoluteUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const base = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!base) return url.startsWith("/") ? url : `/${url}`;
  const normalized = url.startsWith("/") ? url : `/${url}`;
  return `${base}${normalized}`;
}

const POST_META_QUERY = gql`
  query PostMeta($slug: String!) {
    post(slug: $slug) {
      slug
      content
      author {
        name
      }
      images {
        originalUrl
        largeUrl
        mediumUrl
        smallUrl
        thumbnailUrl
      }
    }
  }
`;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ postSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { postSlug } = await params;
  const sp = await searchParams;
  const s = typeof sp.s === "string" ? sp.s : undefined;
  const slugOverride = s ? `${postSlug}?s=${s}` : postSlug;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const canonicalUrl = `${appUrl}/status/${postSlug}${s ? `?s=${encodeURIComponent(s)}` : ""}`;

  try {
    const client = await serverClient();
    const { data } = await client.query<any>({
      query: POST_META_QUERY,
      variables: { slug: slugOverride },
      fetchPolicy: "no-cache",
    });

    const post = data?.post;
    const desc = (post?.content || "").slice(0, 160);

    // WhatsApp preview image: always use My Anza brand icon (never post media).
    // Note: WhatsApp is most reliable with a PNG/JPG; SVG may not preview on all clients.
    const img = `${appUrl}/icons/sideBarlogo.svg`;

    return {
      title: "My Anza",
      description: desc,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        type: "article",
        url: canonicalUrl,
        siteName: "My Anza",
        title: "My Anza",
        description: desc,
        images: [{ url: img }],
      },
      twitter: {
        card: "summary_large_image",
        title: "My Anza",
        description: desc,
        images: [img],
      },
    };
  } catch {
    return {
      title: "My Anza",
      alternates: { canonical: canonicalUrl },
    };
  }
}

export default async function SharedStatusSlugPage({
  params,
  searchParams,
}: {
  params: Promise<{ postSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { postSlug } = await params;
  const sp = await searchParams;
  const s = typeof sp.s === "string" ? sp.s : undefined;
  const mode = typeof sp.mode === "string" ? sp.mode : null;
  const slugOverride = s ? `${postSlug}?s=${s}` : postSlug;

  return (
    <Suspense fallback={<SinglePostDetails />}>
      <div className="h-full min-h-0 flex flex-col">
        {mode === "alt" ? (
          <div>Alternative Screen</div>
        ) : (
          <SinglePostDetails slugOverride={slugOverride} />
        )}
      </div>
    </Suspense>
  );
}
