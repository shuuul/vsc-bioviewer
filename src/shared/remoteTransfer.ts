/** Remote sessions gzip uncompressed files at or above this size before sending them to the local viewer. */
export const REMOTE_GZIP_MIN_BYTES = 16 * 1024;
export const REMOTE_GZIP_LEVEL = 6;

/**
 * The webview runs on the local machine, so in a remote session every byte crosses the network:
 * uncompressed payloads at or above 16 KiB are gzipped on the remote host and unpacked in the
 * browser. Already-compressed inputs and small files go as-is.
 */
export function shouldCompressForRemote(
  remoteName: string | undefined,
  isCompressed: boolean,
  byteLength: number,
): boolean {
  return (
    remoteName !== undefined &&
    remoteName !== "" &&
    !isCompressed &&
    byteLength >= REMOTE_GZIP_MIN_BYTES
  );
}
