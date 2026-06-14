import maxmind, { CityResponse, Reader } from "maxmind";
import path from "path";

let readerPromise: Promise<Reader<CityResponse>> | null = null;

async function getReader() {
  if (!readerPromise) {
    // Keep DB path relative to project root/runtime cwd.
    const dbPath = process.env.NODE_ENV === "local" ? path.resolve(process.cwd(), "GeoLite2-City.mmdb") : path.resolve('/usr/src/app/GeoLite2-City.mmdb');
    readerPromise = maxmind.open<CityResponse>(dbPath);
  }
  return readerPromise;
}

export async function getCountry(ip: string = '8.8.8.8') {
  const reader = await getReader();
  return reader.get(ip);
}