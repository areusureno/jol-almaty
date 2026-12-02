import { NextRequest, NextResponse } from "next/server";
import { searchMockAlmatyPlaces } from "@/lib/mock-data";

interface GooglePlaceEntry {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
}

interface GooglePlacesResponse {
  places?: GooglePlaceEntry[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { query?: unknown };
    const query = typeof body.query === "string" ? body.query.trim() : "";

    if (query.length < 2) {
      return NextResponse.json({ places: [] });
    }

    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key) {
      return NextResponse.json({
        places: searchMockAlmatyPlaces(query),
        isDemo: true,
      });
    }

    const res = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location",
        },
        body: JSON.stringify({
          textQuery: `${query}, Алматы`,
          languageCode: "ru",
          maxResultCount: 5,
          locationRestriction: {
            rectangle: {
              low: { latitude: 43.13, longitude: 76.76 },
              high: { latitude: 43.38, longitude: 77.08 },
            },
          },
        }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const details = await res.text();
      return NextResponse.json(
        { error: "Places API error", details, places: [] },
        { status: 502 }
      );
    }

    const data = (await res.json()) as GooglePlacesResponse;
    const places = (data.places ?? [])
      .filter(
        (p) =>
          typeof p.location?.latitude === "number" &&
          typeof p.location?.longitude === "number"
      )
      .map((p, idx) => ({
        id: p.id ?? `place_${idx}`,
        name: p.displayName?.text ?? query,
        address: (p.formattedAddress ?? "")
          .replace(/, Казахстан$/i, "")
          .replace(/, Алматы \d+/i, "")
          .replace(/, Алматы$/i, ""),
        lat: p.location!.latitude!,
        lng: p.location!.longitude!,
      }));

    return NextResponse.json({ places, isDemo: false });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown places error";
    return NextResponse.json({ error: message, places: [] }, { status: 500 });
  }
}
