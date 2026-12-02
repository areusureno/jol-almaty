import { NextRequest, NextResponse } from "next/server";

interface GoogleAddressComponent {
  short_name?: string;
  long_name?: string;
  types: string[];
}

interface GoogleGeocodeResult {
  formatted_address?: string;
  address_components?: GoogleAddressComponent[];
}

interface GoogleGeocodeResponse {
  status?: string;
  results?: GoogleGeocodeResult[];
}

interface NominatimResponse {
  address?: {
    road?: string;
    pedestrian?: string;
    suburb?: string;
    neighbourhood?: string;
    house_number?: string;
    city?: string;
  };
}

function shortenRuStreet(street: string): string {
  return street
    .replace(/^проспект\s+/i, "пр. ")
    .replace(/^улица\s+/i, "ул. ")
    .replace(/^микрорайон\s+/i, "мкр. ")
    .replace(/\s+проспект$/i, "")
    .trim();
}

async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=ru&zoom=17`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "jol-almaty-tma/1.0 (+https://github.com)",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimResponse;
    const addr = data.address;
    const rawRoad = addr?.road || addr?.pedestrian || addr?.neighbourhood || addr?.suburb;
    if (!rawRoad) return null;
    const road = shortenRuStreet(rawRoad);
    return addr?.house_number ? `${road}, ${addr.house_number}` : road;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { lat?: number; lng?: number };
    const { lat, lng } = body;

    if (typeof lat !== "number" || typeof lng !== "number") {
      return NextResponse.json(
        { label: "Алматы", error: "Invalid coordinates" },
        { status: 400 }
      );
    }

    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key) {
      return NextResponse.json({ label: "Абая / Розыбакиева", isDemo: true });
    }

    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=ru&key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as GoogleGeocodeResponse;
      if (data.status === "OK" && data.results && data.results.length > 0) {
        const first = data.results[0];
        const route = first.address_components?.find((c) =>
          c.types.includes("route")
        )?.short_name;
        const streetNum = first.address_components?.find((c) =>
          c.types.includes("street_number")
        )?.short_name;

        const label = route
          ? `${route}${streetNum ? `, ${streetNum}` : ""}`
          : first.formatted_address?.split(",")[0] || "Алматы";

        return NextResponse.json({ label, isDemo: false });
      }
    }

    // Бесплатный фолбэк через OpenStreetMap Nominatim (если у Google Geocoding не включён биллинг)
    const osmLabel = await reverseGeocodeNominatim(lat, lng);
    return NextResponse.json({
      label: osmLabel || "Абая / Розыбакиева",
      isDemo: false,
    });
  } catch {
    return NextResponse.json({ label: "Алматы", isDemo: false });
  }
}
