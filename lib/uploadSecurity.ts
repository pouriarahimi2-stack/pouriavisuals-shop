// File Path: lib/uploadSecurity.ts
export interface UploadValidationResult {
  ok: boolean;
  message?: string;
  normalizedExt?: string;
  normalizedMime?: string;
  sanitizedBuffer?: Buffer;
}

const DANGEROUS_SEGMENT_RX =
  /\.(php\d*|phtml|phar|jsp|jspx|asp|aspx|cgi|pl|py|rb|sh|bash|exe|dll|bat|cmd|ps1|js|mjs|cjs|html?|xhtml|shtml|htaccess)\./i;

const DANGEROUS_SVG_RX =
  /<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b|<animate\b|<set\b|<handler\b|\bon[a-z]+\s*=|javascript:|vbscript:|data\s*:\s*text\/html|xlink:href\s*=\s*["']?\s*(?:javascript|data:text\/html)/i;

const CODE_PREFIX_RX = /^\s*(?:<\?php|<!doctype\s+html|<html\b|<script\b)/i;

export function hasUnsafeFilename(filename: string): boolean {
  const name = String(filename || "").trim();
  if (!name || name.length > 240) return true;
  if (name.includes("..") || name.includes("/") || name.includes("\\") || name.includes("\0")) {
    return true;
  }
  if (DANGEROUS_SEGMENT_RX.test(name)) return true;
  return false;
}

export function matchesMagicBytes(buf: Buffer, ext: string): boolean {
  if (!buf || buf.length < 4) return false;
  switch (ext) {
    case "jpg":
    case "jpeg":
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "png":
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case "gif": {
      if (buf.length < 6) return false;
      const head = buf.subarray(0, 6).toString("ascii");
      return head === "GIF87a" || head === "GIF89a";
    }
    case "webp":
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "avif":
      return (
        buf.length >= 12 &&
        buf.subarray(4, 8).toString("ascii") === "ftyp" &&
        /avif|avis|mif1|msf1/i.test(buf.subarray(8, Math.min(buf.length, 24)).toString("ascii"))
      );
    case "mp4":
      return buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp";
    case "webm":
      return (
        buf.length >= 4 &&
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    default:
      return false;
  }
}

export function validateUploadedMediaFile(params: {
  filename: string;
  mime: string;
  buffer: Buffer;
  allowedExts: string[];
  allowCleanSvg?: boolean;
}): UploadValidationResult {
  const { filename, mime, buffer, allowedExts, allowCleanSvg = false } = params;

  if (hasUnsafeFilename(filename)) {
    return { ok: false, message: "نام یا پسوند فایل ناامن و غیرمجاز است." };
  }

  const ext = String(filename.split(".").pop() || "").toLowerCase().trim();
  if (!ext || !allowedExts.includes(ext)) {
    return { ok: false, message: "پسوند فایل مجاز نیست." };
  }

  if (!buffer || buffer.length === 0) {
    return { ok: false, message: "محتوای فایل خالی است." };
  }

  const headText = buffer.subarray(0, Math.min(buffer.length, 512)).toString("utf8");
  if (CODE_PREFIX_RX.test(headText)) {
    return { ok: false, message: "فایل حاوی کد اجرایی غیرمجاز است و مسدود شد." };
  }

  if (ext === "svg" || mime === "image/svg+xml") {
    if (!allowCleanSvg) {
      return { ok: false, message: "آپلود فایل SVG در این بخش مجاز نیست." };
    }
    const svgText = buffer.toString("utf8").trim();
    if (!/^(?:<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/i.test(svgText)) {
      return { ok: false, message: "ساختار فایل SVG نامعتبر است." };
    }
    if (DANGEROUS_SVG_RX.test(svgText)) {
      return { ok: false, message: "فایل SVG حاوی کد یا رویداد ناامن (XSS) است و مسدود شد." };
    }
    return {
      ok: true,
      normalizedExt: "svg",
      normalizedMime: "image/svg+xml",
      sanitizedBuffer: Buffer.from(svgText, "utf8"),
    };
  }

  if (!matchesMagicBytes(buffer, ext)) {
    return {
      ok: false,
      message: "محتوای واقعی فایل با پسوند اعلام‌شده مطابقت ندارد (فایل جعلی مسدود شد).",
    };
  }

  const mimeMap: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    avif: "image/avif",
    mp4: "video/mp4",
    webm: "video/webm",
  };

  return {
    ok: true,
    normalizedExt: ext,
    normalizedMime: mimeMap[ext] || mime || "application/octet-stream",
    sanitizedBuffer: buffer,
  };
}
