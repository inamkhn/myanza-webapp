import { Client, AddressType, GeocodingAddressComponentType } from "@googlemaps/google-maps-services-js";

const client = new Client({});

export interface LocationResult {
    lat: number;
    lng: number;
    city: string | null;
    country: string | null;
    fullAddress: string | null;
  }

export async function reverseGeocode(lat: number, lng: number): Promise<LocationResult> {
  try {
    const res = await client.reverseGeocode({
      params: {
        latlng: [lat, lng],
        key: process.env.GOOGLE_API_KEY || "",
      },
      timeout: 5000,
    });
    const result = res.data.results?.[0];

    if (!result) {
      return { lat, lng, city: null, country: null, fullAddress: null };
    }
    console.log('geocoding location result', result.address_components);
    const country =
    result.address_components.find(c => c.types.includes("country" as AddressType | GeocodingAddressComponentType))?.long_name || null;

  const city =
    result.address_components.find(c => c.types.includes("locality" as AddressType | GeocodingAddressComponentType))?.long_name ||
    result.address_components.find(c => c.types.includes("postal_town" as AddressType | GeocodingAddressComponentType))?.long_name ||
    result.address_components.find(c => c.types.includes("administrative_area_level_2" as AddressType | GeocodingAddressComponentType))?.long_name ||
    result.address_components.find(c => c.types.includes("administrative_area_level_1" as AddressType | GeocodingAddressComponentType))?.long_name ||
    null;

    const fullAddress = result.formatted_address || null;

    return {
      lat,
      lng,
      city,
      country,
      fullAddress,
    };
  } catch (error) {
    console.error("Reverse geocoding error:", error);
    return { lat, lng, city: null, country: null, fullAddress: null };
  }
}
