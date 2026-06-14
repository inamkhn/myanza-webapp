import { Prisma } from "@prisma/client";
import { redisClient } from "../../common/pubsub";
import { prisma } from "../../prisma";
import { EntityType } from "../../common/enums/entity-type.enum";

interface RawFollowSuggestion {
  id: string;
  username: string;
  name: string;
  profileImage: string | null;
  mutualCount?: bigint;
  followersCount?: bigint;
  likesCount?: bigint;
  commentsCount?: bigint;
  repostsCount?: bigint;
  score?: number;
}

export const formatSuggestions = (data: any[]) => {
  return data.map((u) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    verified: u.verified,
    profileImage: u.profileImage,
    mutualCount: Number(u.mutualCount ?? 0),
    followersCount: Number(u.followersCount ?? 0),
    likesCount: Number(u.likesCount ?? 0),
    commentsCount: Number(u.commentsCount ?? 0),
    repostsCount: Number(u.repostsCount ?? 0),
    score: Number(u.score ?? 0),
  }));
};

/**
 * 🔹 Get personalized user suggestions based on mutuals + engagement
 */
export const getUserSuggestions = async (userId: string, limit: number) => {
  const users = await prisma.$queryRaw<RawFollowSuggestion[]>(
    Prisma.sql`
      WITH ranked_users AS (
        SELECT 
          u.id,
          u.username,
          u.name,
          u."profileImage",
          u.verified,
          u.status,
          COUNT(f2."followingUserId") AS "mutualCount",
          COUNT(f3."followerUserId") AS "followersCount",
          COALESCE(SUM(p_likes.likes_count), 0) AS "likesCount",
          COALESCE(SUM(p_comments.comments_count), 0) AS "commentsCount",
          (
            (COUNT(f2."followingUserId") * 1.2) +
            (COUNT(f3."followerUserId")) +
            (COALESCE(SUM(p_likes.likes_count), 0) * 0.5) +
            (COALESCE(SUM(p_comments.comments_count), 0) * 0.7)
            + (COALESCE(SUM(p_reposts.reposts_count), 0) * 1.0)
          ) AS score

        FROM "User" u

        LEFT JOIN "Follow" f2
          ON f2."followerUserId" = ANY(
            SELECT "followingUserId"
            FROM "Follow"
            WHERE "followerUserId" = ${userId}
              AND "followingUserId" IS NOT NULL
          )
          AND f2."followingUserId" = u.id

        LEFT JOIN "Follow" f3
          ON f3."followingUserId" = u.id
        LEFT JOIN (
          SELECT p."authorId", COUNT(l.id) AS likes_count
          FROM "Like" l
          JOIN "Post" p ON p.id = l."postId"
          GROUP BY p."authorId"
        ) p_likes ON p_likes."authorId" = u.id

        LEFT JOIN (
          SELECT p."authorId", COUNT(c.id) AS comments_count
          FROM "Comment" c
          JOIN "Post" p ON p.id = c."postId"
          GROUP BY p."authorId"
        ) p_comments ON p_comments."authorId" = u.id

        LEFT JOIN (
          SELECT p2."authorId", COUNT(p1.id) AS reposts_count
          FROM "Post" p1
          JOIN "Post" p2 ON p1."originalPostId" = p2.id
          GROUP BY p2."authorId"
        ) p_reposts ON p_reposts."authorId" = u.id

        WHERE u.status = 'ACTIVE' AND u.id != ${userId}
          AND u.id NOT IN (
            SELECT "followingUserId"
            FROM "Follow"
            WHERE "followerUserId" = ${userId}
              AND "followingUserId" IS NOT NULL
          )
          AND NOT EXISTS (
            SELECT 1 FROM "Block" b
            WHERE b."blockerType" = 'USER' AND b."targetType" = 'USER'
              AND (
                (b."blockerId" = ${userId} AND b."targetId" = u.id)
                OR (b."blockerId" = u.id AND b."targetId" = ${userId})
              )
          )
        GROUP BY u.id, u.username, u.name, u."profileImage", u.verified, u.status
      )
      
      SELECT *
      FROM ranked_users
      ORDER BY score DESC
      LIMIT ${limit};
    `
  );

  return formatSuggestions(users);
};

/**
 * 🔹 Get default guest suggestions (for new/unregistered users)
 * @param limit - Maximum number of suggestions to return
 * @param excludeUserId - Optional user ID to exclude from suggestions (e.g., current user)
 */
export const getGuestSuggestions = async (limit: number, excludeUserId?: string | null) => {
  const users = await prisma.$queryRaw<RawFollowSuggestion[]>(
    Prisma.sql`
      WITH ranked_users AS (
        SELECT
          u.id,
          u.username,
          u.name,
          u.verified,
          u."profileImage",
          u.status,
          COALESCE(SUM(p_likes.likes_count), 0) AS "likesCount",
          COALESCE(SUM(p_comments.comments_count), 0) AS "commentsCount",
          COALESCE(SUM(p_reposts.reposts_count), 0) AS "repostsCount",
          COALESCE(followers.followers_count, 0) AS "followersCount",
          (
            (COALESCE(SUM(p_likes.likes_count), 0) * 0.6) +
            (COALESCE(SUM(p_comments.comments_count), 0) * 0.8) +
            (COALESCE(SUM(p_reposts.reposts_count), 0) * 1.0) +
            (COALESCE(followers.followers_count, 0) * 1.5)
          ) AS score
        FROM "User" u
        LEFT JOIN (
          SELECT "followingUserId" AS "userId", COUNT("followerUserId") AS followers_count
          FROM "Follow"
          GROUP BY "followingUserId"
        ) followers ON followers."userId" = u.id

        LEFT JOIN (
          SELECT p."authorId", COUNT(l.id) AS likes_count
          FROM "Like" l
          JOIN "Post" p ON p.id = l."postId"
          GROUP BY p."authorId"
        ) p_likes ON p_likes."authorId" = u.id

        LEFT JOIN (
          SELECT p."authorId", COUNT(c.id) AS comments_count
          FROM "Comment" c
          JOIN "Post" p ON p.id = c."postId"
          GROUP BY p."authorId"
        ) p_comments ON p_comments."authorId" = u.id

        LEFT JOIN (
        SELECT p2."authorId", COUNT(p1.id) AS reposts_count
        FROM "Post" p1
        JOIN "Post" p2 ON p1."originalPostId" = p2.id
        GROUP BY p2."authorId"
      ) p_reposts ON p_reposts."authorId" = u.id

        WHERE u.status = 'ACTIVE'
          AND ${excludeUserId ? Prisma.sql`u.id != ${excludeUserId}` : Prisma.sql`1=1`}
          AND           ${
            excludeUserId
              ? Prisma.sql`
                NOT EXISTS (
                  SELECT 1 FROM "Block" b
                  WHERE b."blockerType" = 'USER' AND b."targetType" = 'USER'
                    AND (
                      (b."blockerId" = ${excludeUserId} AND b."targetId" = u.id)
                      OR (b."blockerId" = u.id AND b."targetId" = ${excludeUserId})
                    )
                )
              `
              : Prisma.sql`1=1`
          }
        GROUP BY
          u.id,
          u.username,
          u.name,
          u.verified,
          u."profileImage",
          followers.followers_count
      )
      SELECT *
      FROM ranked_users
      ORDER BY score DESC
      LIMIT ${limit};
    `
  );

  return formatSuggestions(users);
};


export const addFollowingToCache = async (
  entityId: string,
  entityType: EntityType,
  newFollowingId: string
) => {
  const cacheKey = `following:${entityId}:${entityType}`;

  const cached = await redisClient.get(cacheKey);

  if (!cached) return;

  const followingIds: string[] = JSON.parse(cached);

  if (!followingIds.includes(newFollowingId)) {
    followingIds.push(newFollowingId);
  }

  await redisClient.set(cacheKey, JSON.stringify(followingIds), "EX", 3600);
}

export const removeFollowingFromCache = async (
  entityId: string,
  entityType: EntityType,
  followingId: string
) => {
  const cacheKey = `following:${entityId}:${entityType}`;

  const cached = await redisClient.get(cacheKey);
  if (!cached) return;

  const followingIds: string[] = JSON.parse(cached);

  const updated = followingIds.filter((id) => id !== followingId);

  await redisClient.set(cacheKey, JSON.stringify(updated), "EX", 3600);
}