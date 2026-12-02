import nacl from "tweetnacl";
import bs58 from "bs58";

/**
 * Verifies a cryptographic Solana signature for a given message.
 */
export function verifySolanaSignature(
  publicKeyBase58: string,
  signatureHex: string,
  message: string
): boolean {
  try {
    const pubKey = bs58.decode(publicKeyBase58);
    const signature = Buffer.from(signatureHex, "hex");
    const msgBytes = new TextEncoder().encode(message);
    return nacl.sign.detached.verify(msgBytes, signature, pubKey);
  } catch (e) {
    console.error("Solana signature verification error:", e);
    return false;
  }
}
