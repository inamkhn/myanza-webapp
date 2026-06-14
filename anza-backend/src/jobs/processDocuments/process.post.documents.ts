import { createReadStream } from "fs";
import { join, extname, basename } from "path";
import { Orientation, PostMediaStatus, Visibility } from "@prisma/client";
import { prisma } from "../../prisma";
import { uploadService } from "../../modules/upload/upload.service";
import { PostRepository } from "../../modules/post/post.repository";
import { pubsub } from "../../common/pubsub";
import { POST_MEDIA_PROCESSED, POST_PROCESSED } from "../../modules/post/post.constants";
import { PostsElasticRepository } from "../../modules/post/es.post";
import { Notification } from "../../common/notification";
import { EntityType } from "../../common/enums/entity-type.enum";
import { removeMentionsFromContent } from "../../modules/post/post.helper";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const postRepository = new PostRepository();
const postsElasticRepository = new PostsElasticRepository();

/**
 * POST_CREATED / POST_MENTIONED / POST_REPOSTED fan-out was skipped while media
 * was PROCESSING; send the same payloads once the post is marked processed.
 */
async function notifyPostPublishedAfterProcessing(postId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      author: { select: { username: true, id: true } },
      postedFor: { select: { id: true, displayName: true, name: true } },
    },
  });
  if (!post) return;

  const notification = new Notification();
  const actorId = post.postedForId ?? post.authorId;
  const actorType = post.postedForId ? EntityType.COMPANY : EntityType.USER;
  const displayName =
    post.postedForId && post.postedFor
      ? post.postedFor.displayName ?? post.postedFor.name ?? "Company"
      : post.author?.username ?? "User";

  if (post.originalPostId) {
    const original = await prisma.post.findUnique({
      where: { id: post.originalPostId },
      select: { id: true, slug: true, content: true },
    });
    if (!original) return;

    const mentions = await postRepository.findMentionsByPostId(original.id);
    if (mentions.length > 0) {
      await notification.mentionPostNotification(
        actorId,
        actorType,
        original.id,
        "POST",
        {
          slug: original.slug,
          postId: original.id,
          snippet: original.content
            ? removeMentionsFromContent(original.content)?.substring(0, 150) +
              "..."
            : "",
        },
      );
    }

    await notification.createPostNotification(
      actorId,
      actorType,
      original.id,
      "POST",
      {
        displayName,
        slug: original.slug,
        snippet: original.content
          ? removeMentionsFromContent(original.content)?.substring(0, 150) +
            "..."
          : "",
      },
    );

    await notification.postRepostNotification(
      actorId,
      actorType,
      post.id,
      "POST",
      {
        displayName,
        slug: post.slug,
        originalPostId: original.id,
        snippet: post.content
          ? removeMentionsFromContent(post.content)?.substring(0, 150) + "..."
          : "",
      },
    );
    return;
  }

  if (post.visibility !== Visibility.PRIVATE) {
    await notification.createPostNotification(
      actorId,
      actorType,
      post.id,
      "POST",
      {
        displayName,
        postId: post.id,
        slug: post.slug,
        userId: post.authorId,
        companyId: post.postedForId ?? undefined,
        snippet: post.content
          ? removeMentionsFromContent(post.content)?.substring(0, 150) + "..."
          : "",
      },
    );
  }

  const mentions = await postRepository.findMentionsByPostId(post.id);
  if (mentions.length > 0) {
    await notification.mentionPostNotification(
      actorId,
      actorType,
      post.id,
      "POST",
      {
        displayName,
        slug: post.slug,
        postId: post.id,
        snippet: post.content?.substring(0, 100) ?? "",
      },
    );
  }
}

function orientationToEnum(
  o: "portrait" | "landscape" | "square"
): Orientation {
  return o.toUpperCase() as Orientation;
}

export class ProcessPostDocumentJob {
  constructor() {}

  async handle({ postId}: { postId: string }) {
    try {
      
      const mediaList = await prisma.postMedia.findMany({
        where: { postId },
        orderBy: { createdAt: "asc" },
      });

      for (let i = 0; i < mediaList.length; i++) {
        const media = mediaList[i];
        const url = media.temporaryUrl;
        const order = media.order;
        if (!url) continue;

        const relativeToCwd = url.startsWith("/") ? url.slice(1) : url;
        const fileLike = {
          createReadStream: () =>
            createReadStream(join(process.cwd(), relativeToCwd)),
          filename: basename(url),
          mimetype:
            MIME_BY_EXT[extname(url).toLowerCase()] ?? "image/jpeg",
        };

        try {
          const processed = await uploadService.handlePostImagesUpload([
            fileLike,
          ]);
          const p = processed[0];

          if (p) {
            const updated = await prisma.postMedia.update({
              where: { id: media.id },
              data: {
                originalUrl: p.urls.original,
                largeUrl: p.urls.large,
                mediumUrl: p.urls.medium,
                smallUrl: p.urls.small,
                thumbnailUrl: p.urls.thumbnail,
                preview: p.preview,
                orientation: orientationToEnum(p.orientation),
                status: PostMediaStatus.PROCESSED,
              },
            });
            await uploadService.deleteFile(media.temporaryUrl!);
            await pubsub.publish(POST_MEDIA_PROCESSED, {
              postMediaProcessed: {
                postId,
                index: order,
                status: PostMediaStatus.PROCESSED,
                media: {
                  id: updated.id,
                  order: updated.order,
                  orientation: updated.orientation,
                  originalUrl: updated.originalUrl,
                  largeUrl: updated.largeUrl,
                  mediumUrl: updated.mediumUrl,
                  smallUrl: updated.smallUrl,
                  thumbnailUrl: updated.thumbnailUrl,
                  preview: updated.preview,
                  status: updated.status,
                },
              },
            });
          } else {
            await prisma.postMedia.update({
              where: { id: media.id },
              data: { status: PostMediaStatus.FAILED },
            });
            await pubsub.publish(POST_MEDIA_PROCESSED, {
              postMediaProcessed: {
                postId,
                index: order,
                status: PostMediaStatus.FAILED,
                media: null,
              },
            });
          }
        } catch {
          await prisma.postMedia.update({
            where: { id: media.id },
            data: { status: PostMediaStatus.FAILED },
          });
          await pubsub.publish(POST_MEDIA_PROCESSED, {
            postMediaProcessed: {
              postId,
              index: order,
              status: PostMediaStatus.FAILED,
              media: null,
            },
          });
        }
      }

      await postRepository.updatePostFields(postId, { processed: true });
     try{
      await postsElasticRepository.setPostProcessedInES(postId, true);
     }catch(error){
      console.error("Error setting post processed in Elasticsearch", error);
     }
      await pubsub.publish(POST_PROCESSED, {
        postProcessed: { postId, processed: true },
      });
    } catch (error) {
      console.error("Error processing post document", error);
      await postsElasticRepository.setPostProcessedInES(postId, false);
      await postRepository.updatePostFields(postId, { processed: false });
      await pubsub.publish(POST_PROCESSED, {
        postProcessed: { postId, processed: false },
      });
      throw error;
    }
  }
}
