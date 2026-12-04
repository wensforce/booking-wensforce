import { getUploadUrl, deleteS3Object } from "../../api/s3.api";

async function putFileToS3(file, uploadUrl, contentType) {
  // RN file objects aren't Blobs: read the bytes first
  const blob = await (await fetch(file.uri)).blob();
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: blob,
  });
  if (!res.ok) throw new Error(`S3 upload failed (${res.status})`);
}

export async function uploadFileToS3(file, folder) {
  const contentType = file.mimeType ?? file.type ?? "application/octet-stream";
  const fileName = file.fileName ?? file.name ?? "upload";
  const { uploadUrl, key } = await getUploadUrl({ fileName, contentType, folder });
  await putFileToS3(file, uploadUrl, contentType);
  return { key };
}

export async function deleteFileFromS3(key) {
  await deleteS3Object(key);
}