import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { getServerEnv } from "@/lib/env";

let bucketReady = false;

export function isS3Configured() {
  const env = getServerEnv();

  return Boolean(
    env.S3_ENDPOINT &&
      env.S3_BUCKET &&
      env.S3_ACCESS_KEY_ID &&
      env.S3_SECRET_ACCESS_KEY,
  );
}

export function createS3Client() {
  const env = getServerEnv();

  if (!isS3Configured()) {
    throw new Error("S3 storage is not fully configured.");
  }

  return new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

async function ensureBucketExists() {
  if (bucketReady) {
    return;
  }

  const env = getServerEnv();
  const client = createS3Client();

  try {
    await client.send(
      new HeadBucketCommand({
        Bucket: env.S3_BUCKET,
      }),
    );
  } catch {
    await client.send(
      new CreateBucketCommand({
        Bucket: env.S3_BUCKET,
      }),
    );
  }

  bucketReady = true;
}

export function buildStorageKey(...parts: string[]) {
  return parts
    .map((part) => part.replace(/[^a-zA-Z0-9._/-]+/g, "-"))
    .join("/")
    .replace(/\/+/g, "/");
}

export async function uploadBufferArtifact(args: {
  storageKey: string;
  body: Buffer;
  contentType: string;
}) {
  await ensureBucketExists();

  const env = getServerEnv();
  const client = createS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: args.storageKey,
      Body: args.body,
      ContentType: args.contentType,
    }),
  );

  return args.storageKey;
}

export async function uploadJsonArtifact(storageKey: string, payload: unknown) {
  return uploadBufferArtifact({
    storageKey,
    body: Buffer.from(JSON.stringify(payload, null, 2)),
    contentType: "application/json",
  });
}

export async function downloadArtifactBuffer(storageKey: string) {
  const env = getServerEnv();
  const client = createS3Client();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: storageKey,
    }),
  );

  if (!response.Body) {
    throw new Error(`Storage object ${storageKey} returned an empty body.`);
  }

  const bytes = await response.Body.transformToByteArray();
  return Buffer.from(bytes);
}
