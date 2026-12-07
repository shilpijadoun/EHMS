import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { fail } from "../domain.js";

function encryptionKey() {
  const value = process.env.ID_PROOF_ENCRYPTION_KEY || "";
  if (!/^[\da-f]{64}$/i.test(value))
    fail("ID proof storage is not configured", 503);
  return Buffer.from(value, "hex");
}

export function encryptIdProof(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64url"))
    .join(".");
}

export function decryptIdProof(value) {
  const [encodedIv, encodedTag, encodedData] = value.split(".");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(encodedIv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedData, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
