import { MAX_FILE_BYTES } from "@/shared/constants";
export function validateFile(file: File): string | null {
  if (file.size === 0) return "This image is empty. Please choose another image.";
  if (file.size > MAX_FILE_BYTES)
    return "This file is too large. Choose an image no larger than 10 MB.";
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (
    !ext ||
    !["png", "jpg", "jpeg", "bmp", "dcm", "dicom"].includes(ext) ||
    (file.type && !["image/png", "image/jpeg", "image/bmp", "image/x-ms-bmp", "application/dicom", "application/octet-stream"].includes(file.type))
  ) {
    return "Please choose a PNG, JPG, BMP or DICOM image.";
  }
  return null;
}
