const UAParser = require("ua-parser-js") as any;

export interface DeviceInfo {
  browser: string;
  os: string;
  device?: string | null;
  deviceType?: string | null;
}

function titleCaseBrand(s: string) {
  const v = s.trim();
  if (!v) return v;
  if (v.toLowerCase() === "vivo") return "Vivo";
  if (v.toLowerCase() === "oppo") return "OPPO";
  if (v.toLowerCase() === "mi") return "Xiaomi";
  return v[0].toUpperCase() + v.slice(1);
}

function looksLikeJunkModelToken(v: string) {
  const s = v.trim();
  if (!s) return true;
  if (s.length <= 2) return true;
  if (/^(wv|u|k|m|mobile|tablet)$/i.test(s)) return true;
  if (/^Build\/?/i.test(s)) return true;
  return false;
}

function inferAndroidModelFromUA(userAgent: string): string | null {
  const m = userAgent.match(/\(([^)]+)\)/);
  const inside = m?.[1] ?? "";
  if (!inside) return null;

  const parts = inside.split(";").map((p) => p.trim()).filter(Boolean);
  if (parts.some((p) => /^Android\s+\d+/i.test(p))) {
    const last = parts[parts.length - 1] ?? "";
    if (looksLikeJunkModelToken(last)) {
      return null;
    }
  }

  const candidate =
    parts.find((p) => /^vivo\s+/i.test(p)) ||
    parts.find((p) => /^oppo\s+/i.test(p)) ||
    parts.find((p) => /^oneplus\s+/i.test(p)) ||
    parts.find((p) => /^xiaomi\s+/i.test(p)) ||
    parts.find((p) => /^redmi\s+/i.test(p)) ||
    parts.find((p) => /^mi\s+/i.test(p)) ||
    parts.find((p) => /^huawei\s+/i.test(p)) ||
    parts.find((p) => /^honor\s+/i.test(p)) ||
    parts.find((p) => /^samsung\s+/i.test(p)) ||
    parts.find((p) => /^sm-[a-z0-9]+/i.test(p));

  if (!candidate) return null;

  const cleaned = candidate.replace(/\s+Build\/.*$/i, "").trim();
  if (!cleaned) return null;
  if (looksLikeJunkModelToken(cleaned)) return null;

  const brandMatch = cleaned.match(/^([a-z]+)\s+(.+)$/i);
  if (brandMatch) {
    const brand = titleCaseBrand(brandMatch[1]);
    const model = brandMatch[2].trim();
    if (!model || looksLikeJunkModelToken(model)) return brand;
    return `${brand} ${model}`.trim();
  }

  if (/^sm-/i.test(cleaned)) return `Samsung ${cleaned.toUpperCase()}`;

  return cleaned;
}

function isBadDeviceLabel(name: string) {
  const v = name.trim();
  if (!v) return true;
  if (v.length <= 2) return true;
  if (looksLikeJunkModelToken(v)) return true;
  return v === "Unknown" || v === "Unknown Device";
}

export function getDeviceInfo(userAgent?: string): DeviceInfo {
  if (!userAgent) {
    return {
      browser: "Unknown Browser",
      os: "Unknown OS",
      device: "Unknown",
      deviceType: "unknown"
    };
  }

  const parser = new UAParser(userAgent);
  const { browser, os, device } = parser.getResult();

  const uaParserName = device?.model
    ? `${device.vendor ?? ""} ${device.model}`.trim()
    : "";
  const inferredAndroid = inferAndroidModelFromUA(userAgent);

  const osName = os?.name ? os.name : "";
  const normalizedOs =
    /\bAndroid\b/i.test(userAgent) && (osName === "Linux" || osName === "")
      ? "Android"
      : /\biPhone\b/i.test(userAgent)
        ? "iPhone"
        : /\biPad\b/i.test(userAgent)
          ? "iPad"
      : osName;

 
  const deviceName =
    (uaParserName && !isBadDeviceLabel(uaParserName) ? uaParserName : "") ||
    (inferredAndroid && !isBadDeviceLabel(inferredAndroid) ? inferredAndroid : "") ||
    (normalizedOs ? normalizedOs : "") ||
    (browser?.name ? browser.name : "") ||
    "Unknown Device";


  return {
    device: deviceName,
    browser: browser?.name ?? "Unknown Browser",
    os: os?.name ?? "Unknown OS",
    deviceType: device?.type,
  };
}
