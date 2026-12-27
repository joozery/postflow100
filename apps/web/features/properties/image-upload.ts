import { toast, toastError } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import type { Translate } from "@/lib/i18n";
import { IMAGE_TYPES, MAX_IMAGE_MB, MAX_IMAGES } from "./constants";

/** Leaves out what the server would refuse, and says why. */
export function acceptable(files: File[], already: number, t: Translate): File[] {
  const good = files.filter((file) => {
    const problem = !IMAGE_TYPES.includes(file.type) ? "property.wrongType" : file.size > MAX_IMAGE_MB * 1024 * 1024 ? "property.tooLarge" : "";
    if (problem) toast(t(problem, { name: file.name, mb: MAX_IMAGE_MB }), "error");
    return !problem;
  });
  const room = Math.max(0, MAX_IMAGES - already);
  if (good.length > room) toast(t("property.tooMany", { max: MAX_IMAGES, count: good.length - room }), "error");
  return good.slice(0, room);
}

async function upload(base: string, file: File) {
  const target = await api<{ imageId: string; url: string; headers: Record<string, string> }>(`${base}/presign`, {
    method: "POST",
    body: { filename: file.name, contentType: file.type, size: file.size },
  });
  const response = await fetch(target.url, { method: "PUT", headers: target.headers, body: file });
  if (!response.ok) throw new ApiError(response.status, "UPLOAD_FAILED", file.name);
  await api(`${base}/${target.imageId}/complete`, { method: "POST" });
}

/** One at a time, so the order is kept. One bad photo does not stop the others. */
export async function uploadAll(propertyId: string, files: File[], onProgress?: (done: number) => void) {
  for (const [index, file] of files.entries()) {
    onProgress?.(index);
    await upload(`/properties/${propertyId}/images`, file).catch(toastError);
  }
}
