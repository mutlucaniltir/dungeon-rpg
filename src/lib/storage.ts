import { supabase } from "./supabase";

/**
 * Shrink an image before upload to protect the Storage quota: cap the longest
 * side at `maxDim` and re-encode as WebP. Non-images (and GIFs, to keep
 * animation) pass through unchanged, as does anything that wouldn't get smaller.
 */
export async function compressImage(file: File, maxDim = 2048, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  } catch {
    return file; // decode failed — upload as-is
  }
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  if (scale >= 1 && file.size < 600 * 1024) {
    bitmap.close?.();
    return file; // already small
  }
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close?.();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/webp", quality));
  if (!blob || blob.size >= file.size) return file; // no real gain
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

/**
 * Upload a file to the public "assets" bucket and return its public URL.
 * Images are compressed first (see compressImage); used for map backgrounds,
 * token art, handout images, and audio uploads.
 */
export async function uploadAsset(file: File): Promise<string> {
  file = await compressImage(file);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const uid = user?.id || "anon";
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage
    .from("assets")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;

  const { data } = supabase.storage.from("assets").getPublicUrl(path);
  return data.publicUrl;
}
