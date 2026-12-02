import { CustomError } from "../utils/CustomError";

const rateLimitCache = new Map<string, { count: number; resetTime: number }>();

export class RateLimitError extends CustomError {
  constructor(message = "Too Many Requests: rate limit exceeded") {
    super(429, message);
  }
}

export function checkRateLimit(ip: string, limit = 1000, windowMs = 1000): boolean {
  const now = Date.now();
  const client = rateLimitCache.get(ip);

  if (!client) {
    rateLimitCache.set(ip, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (now > client.resetTime) {
    client.count = 1;
    client.resetTime = now + windowMs;
    return true;
  }

  client.count++;
  return client.count <= limit;
}
