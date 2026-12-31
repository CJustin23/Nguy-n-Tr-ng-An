import path from "path";
import { promises as fs } from "fs";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_MIME_TYPES = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function getUploadsDir(): string {
  return path.join(process.cwd(), "uploads");
}

export function resolveSafeUploadPath(filename: string): string {
  const trimmed = filename.trim();
  if (
    !trimmed ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    throw new Error("Tên tệp ảnh không hợp lệ.");
  }
  const ext = path.extname(trimmed).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error("Định dạng ảnh không được hỗ trợ.");
  }
  const base = getUploadsDir();
  const full = path.resolve(base, trimmed);
  if (!full.startsWith(path.resolve(base) + path.sep)) {
    throw new Error("Đường dẫn tệp không hợp lệ.");
  }
  return full;
}

export async function saveUploadedImage(file: {
  name: string;
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}): Promise<{ url: string; filename: string }> {
  if (!file || file.size <= 0) {
    throw new Error("Vui lòng chọn một tệp ảnh hợp lệ.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Kích thước ảnh tối đa là 5MB.");
  }

  const rawExt = path.extname(file.name || "").toLowerCase();
  const mimeExt = ALLOWED_MIME_TYPES.get((file.type || "").toLowerCase());
  const ext = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : mimeExt;
  if (!ext || (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))) {
    throw new Error("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.");
  }

  const baseName = path
    .basename(file.name || "image", path.extname(file.name || ""))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "media";

  const filename = `${Date.now()}-${baseName}${ext}`;
  const uploadsDir = getUploadsDir();
  await fs.mkdir(uploadsDir, { recursive: true });
  const targetPath = resolveSafeUploadPath(filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(targetPath, buffer);

  return { filename, url: `/api/uploads/${filename}` };
}

export async function listAvailableMediaImages(): Promise<string[]> {
  const results: string[] = [];
  const publicImagesDir = path.join(process.cwd(), "public", "images");
  try {
    const publicFiles = await fs.readdir(publicImagesDir);
    for (const f of publicFiles.sort()) {
      if (ALLOWED_EXTENSIONS.has(path.extname(f).toLowerCase())) {
        results.push(`/images/${f}`);
      }
    }
  } catch {
    // ignore missing public/images
  }

  try {
    const uploadedFiles = await fs.readdir(getUploadsDir());
    for (const f of uploadedFiles.sort().reverse()) {
      if (ALLOWED_EXTENSIONS.has(path.extname(f).toLowerCase())) {
        results.push(`/api/uploads/${f}`);
      }
    }
  } catch {
    // ignore missing uploads dir
  }
  return results;
}
