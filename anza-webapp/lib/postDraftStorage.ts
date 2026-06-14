/**
 * Persist post composer drafts (text + optional images) in localStorage.
 * Images with a File are stored as data URLs; http(s) previews without File use remote refs.
 */

export type DraftStoredImage =
  | { kind: "embedded"; dataUrl: string; name: string; mimeType: string }
  | { kind: "remote"; url: string };

export type PostDraftPayload = {
  text: string;
  visibility: string;
  savedAt: number;
  images?: DraftStoredImage[];
};

/** Normalized draft read from localStorage for restore UIs. */
export type LoadedPostDraft = {
  text: string;
  visibility: string;
  rawImages?: DraftStoredImage[];
};

/** Synchronously read a saved post draft, or null if none / invalid. */
export function loadPostDraftFromStorage(
  draftKey: string | null,
): LoadedPostDraft | null {
  if (!draftKey || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PostDraftPayload> & {
      images?: DraftStoredImage[];
    };
    const hasText = Boolean(parsed.text?.trim());
    const hasImages =
      Array.isArray(parsed.images) && parsed.images.length > 0;
    if (!hasText && !hasImages) return null;
    return {
      text: parsed.text ?? "",
      visibility: parsed.visibility ?? "PUBLIC",
      rawImages: parsed.images,
    };
  } catch {
    return null;
  }
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function dataUrlToFile(
  dataUrl: string,
  filename: string,
  mimeType: string,
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, {
    type: mimeType || blob.type || "image/jpeg",
  });
}

/** Serialize composer images for JSON + localStorage (max `max` entries). */
export async function serializeImagesForDraft(
  images: { file?: File; url: string }[],
  max = 5,
): Promise<DraftStoredImage[]> {
  const out: DraftStoredImage[] = [];
  for (const img of images.slice(0, max)) {
    if (img.file) {
      const dataUrl = await readFileAsDataURL(img.file);
      out.push({
        kind: "embedded",
        dataUrl,
        name: img.file.name || "draft-image.jpg",
        mimeType: img.file.type || "image/jpeg",
      });
    } else if (
      img.url &&
      !img.url.startsWith("blob:") &&
      (img.url.startsWith("http://") || img.url.startsWith("https://"))
    ) {
      out.push({ kind: "remote", url: img.url });
    }
  }
  return out;
}

export type RestoredLocalImage = {
  id: string;
  url: string;
  uploading: boolean;
  file?: File;
};

/** Rebuild LocalImage[] from a stored draft (new object URLs + Files for embedded). */
export async function deserializeDraftImagesToLocals(
  entries: DraftStoredImage[] | undefined,
  max: number,
): Promise<RestoredLocalImage[]> {
  if (!entries?.length) return [];
  const result: RestoredLocalImage[] = [];
  for (const e of entries.slice(0, max)) {
    const id = Math.random().toString(36).substring(2, 9);
    if (e.kind === "embedded") {
      const file = await dataUrlToFile(e.dataUrl, e.name, e.mimeType);
      result.push({
        id,
        url: URL.createObjectURL(file),
        uploading: false,
        file,
      });
    } else {
      result.push({ id, url: e.url, uploading: false });
    }
  }
  return result;
}
