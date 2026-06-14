import crypto from "crypto";
import { redisClient } from "../../common/pubsub";
import { PostRepository } from "./post.repository";
import { extractMentions } from "../../utils/extract.mentions";
import { CompanyRepository } from "../company/company.repository";
import { UserRepository } from "../user/user.repository";
import { MentionEntityType } from "@prisma/client";
const HMAC_SECRET = "super-secret-pepper";

const postRepository = new PostRepository()



const SHARE_SECRET =
  process.env.SHARE_LINK_SECRET ||
  process.env.HMAC_SECRET ||
  HMAC_SECRET;
const MIN_VIEWED_POSTS = 20;
const MAX_VIEWED_POSTS_CAP = 500;
const VIEWED_POST_RATIO = 0.2; // 20% of total posts
const MIN_READ_MS = 300;
const VIEWED_POSTS_TTL = 24 * 60 * 60; // 24 hours
const POSTS_COUNT_KEY = "posts:total_count";
const POSTS_COUNT_TTL = 60 * 60; // 1 hour
const MIN_REMAINING_POSTS = 15;



const userRepository = new UserRepository();
const companyRepository = new CompanyRepository();




export async function getTotalPostCount(): Promise<number> {
  // 1. Try Redis
  const cached = await redisClient.get(POSTS_COUNT_KEY);
  if (cached) {
    return Number(cached);
  }

  const totalPosts = await postRepository.countPosts(); 
  
  await redisClient.set(
    POSTS_COUNT_KEY,
    totalPosts.toString(),
    "EX",
    POSTS_COUNT_TTL
  );

  return totalPosts;
}


function computeMaxViewedPosts(totalPosts: number) {
   // Small dataset → hide aggressively
   if (totalPosts <= 100) {
    return Math.floor(totalPosts * 0.5);
  }

  // Medium dataset
  if (totalPosts <= 500) {
    return Math.floor(totalPosts * 0.3);
  }
  // Large dataset
  return Math.min(
    MAX_VIEWED_POSTS_CAP,
    Math.floor(totalPosts * 0.2)
  );
}

export function formatCount(count: number): string {
  if (count >= 1_000_000) return (count / 1_000_000).toFixed(1) + "M";
  if (count >= 1_000) return (count / 1_000).toFixed(1) + "k";
  return count.toString();
}

export function encodeBase64Url(obj: any): string {
  const json = JSON.stringify(obj);
  const base64 = Buffer.from(json).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeBase64Url(base64Url: string): any {
  // Convert Base64URL to regular Base64
  const base64 = base64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), "=");

  const json = Buffer.from(base64, "base64").toString();
  return JSON.parse(json);
}


function buildPayload(shareId: string, postSlug: string) {
  return `${shareId}:${postSlug}`;
}

const BASE62_ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function toBase62(buf: Buffer): string {
  let n = BigInt("0x" + buf.toString("hex"));
  if (n === 0n) return "0";
  let out = "";
  const base = 62n;
  while (n > 0n) {
    const r = Number(n % base);
    out = BASE62_ALPHABET[r] + out;
    n = n / base;
  }
  return out;
}

export function generateShareId(): string {
  const raw = crypto.randomBytes(9);
  return toBase62(raw);
}

export function signPayload(shareId: string, postSlug: string) {
  const payload = buildPayload(shareId, postSlug);

  return crypto
    .createHmac("sha256", SHARE_SECRET)
    .update(payload)
    .digest("base64url");
}

export function signPayloadShort(shareId: string, postSlug: string) {
  return signPayload(shareId, postSlug).slice(0, 16);
}

export function verifySignature(encoded: string, signature: string) {
  const expected = crypto
    .createHmac("sha256", HMAC_SECRET)
    .update(encoded)
    .digest("base64url");

  // Prevent timing attack
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(signature);

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    return false;
  }
  return true;
}


export async function markPostAsViewed(
  entityId: string,
  postIdWithReadMs: { postId: string; readMs: number }[]
) {
  console.log('markPostAsViewed', postIdWithReadMs);
  if (!postIdWithReadMs.length) return;

  const totalPosts = await getTotalPostCount();

  let maxViewedPosts = computeMaxViewedPosts(totalPosts);
  
  maxViewedPosts = Math.min(
    maxViewedPosts,
    Math.max(0, totalPosts - MIN_REMAINING_POSTS)
  );

  console.log("maxViewedPosts", maxViewedPosts);
  console.log("totalPosts", totalPosts);
  console.log("MIN_REMAINING_POSTS", MIN_REMAINING_POSTS);

  const key = `entity:${entityId}:viewed_posts`;
  const pipeline = redisClient.multi();
  const seen = new Set<string>();

  for (const { postId, readMs } of postIdWithReadMs) {
    if (!postId || seen.has(postId)) continue;
    if (readMs < MIN_READ_MS) continue;

    seen.add(postId);

    // 🔥 lower readMs = higher priority to stay
    pipeline.zadd(key, readMs, postId);
  }

  // 🚮 Evict MOST read posts first
  pipeline.zremrangebyrank(key, maxViewedPosts, -1);

  pipeline.expire(key, VIEWED_POSTS_TTL);

  await pipeline.exec();
}




export async function getViewedPostIds(entityId: string) {
  try {
    const key = `entity:${entityId}:viewed_posts`;

    const type = await redisClient.type(key);
    if (type !== "zset") {
      await redisClient.del(key);
      return [];
    }

    const totalPosts = await getTotalPostCount();
    let maxViewedPosts = computeMaxViewedPosts(totalPosts);

    // same safety clamp
    maxViewedPosts = Math.min(
      maxViewedPosts,
      Math.max(0, totalPosts - MIN_REMAINING_POSTS)
    );

    // ✅ MOST read posts → filtered first
    return await redisClient.zrevrange(
      key,
      0,
      maxViewedPosts - 1
    );
  } catch {
    return [];
  }
}




export async function clearViewedPosts(entityId: string): Promise<boolean> {
  try{
    const key = `entity:${entityId}:viewed_posts`;
    await redisClient.del(key);
    return true;
  }catch(error){
    console.error('Error clearing viewed posts:', error);
    return false;
  }
}

export async function extractMentionedEntities(content: string): Promise<Map<string, any[]>> {
  const mentionedEntities: Map<string, any[]> = new Map();
  const commentMentionedEntities = extractMentions(content);

    if (commentMentionedEntities.length > 0) {
      const mentionedUsers = await userRepository.findUsersByUsernames(
        commentMentionedEntities
      );
      mentionedEntities.set('USER', mentionedUsers);

      const mentionedCompanies = await companyRepository.findCompaniesByCompanyNames(
        commentMentionedEntities
      );      
      mentionedEntities.set('COMPANY', mentionedCompanies);
    }
    return mentionedEntities;
}

export async function getExistingPostMentions(
  postId: string
): Promise<Map<MentionEntityType, { id: string }[]>> {
  const postMentions = await postRepository.getPostMentions(postId);

  const map = new Map<MentionEntityType, { id: string }[]>();

  for (const mention of postMentions) {
    if (!map.has(mention.mentionedToType)) {
      map.set(mention.mentionedToType, []);
    }

    map.get(mention.mentionedToType)!.push({
      id: mention.mentionedToId,
    });
  }

  // Ensure both keys always exist
  if (!map.has('USER')) map.set('USER', []);
  if (!map.has('COMPANY')) map.set('COMPANY', []);

  return map;
}
export function toIdSet(map: Map<MentionEntityType, { id: string }[]>, type: MentionEntityType) {
  return new Set(map.get(type)?.map(e => e.id) ?? []);
}

export function mapToIdSet(
  map: Map<MentionEntityType, { id: string }[]>,
  type: MentionEntityType
): Set<string> {
  return new Set(map.get(type)?.map(e => e.id) ?? []);
}

export function removeMentionsFromContent(content: string): string {
  return content
    .replace(/@\w+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}