export type JolMode = "no_walk" | "no_traffic" | "less_crowd";

export type TrafficTone = "emerald" | "amber" | "red";
export type CrowdStatus = "free" | "norm" | "packed";
export type ThemeMode = "dark" | "light";

export interface Coordinates {
  lat: number;
  lng: number;
}

export type GpsLocationStatus =
  | "gps_ok"
  | "outside_almaty"
  | "denied"
  | "unavailable"
  | "manual";

export interface PlaceItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  icon?: string;
}

export interface SavedPlace extends PlaceItem {
  icon: string;
}

export interface RouteStep {
  type: "walk" | "bus" | "transfer" | "exit";
  title: string;
  meta: string;
  busNumber?: string;
  tone?: TrafficTone;
  minutes?: number;
}

export interface RouteCandidate {
  id: string;
  busNumbers: string[];
  badge: string;
  badgeTone: "emerald" | "amber" | "neutral";
  totalMinutes: number;
  walkToFirstStopMin: number;
  walkEndMin: number;
  walkTotalMin: number;
  transfers: number;
  trafficRatio: number;
  trafficTone: TrafficTone;
  trafficLabel: string;
  crowdLevel: number; // 0..100
  crowdStatus: CrowdStatus;
  crowdLabel: string;
  firstStopName: string;
  firstStopLat: number;
  firstStopLng: number;
  twoGisUrl: string;
  score: number;
  scoresByMode: Record<JolMode, number>;
  tags: string[];
  hint: string;
  why: string;
  steps: RouteStep[];
  modeHints?: Partial<Record<JolMode, string>>;
  modeWhys?: Partial<Record<JolMode, string>>;
}

export interface CrowdVoteEntry {
  status: CrowdStatus;
  hour: number;
  updatedAt: number;
}

export type CrowdVoteStore = Record<string, CrowdVoteEntry>;

export interface RoutesApiResponse {
  routes: RouteCandidate[];
  allRoutes?: RouteCandidate[];
  bannerAdvice: string;
  isDemo: boolean;
  error?: string;
}

export interface PlacesApiResponse {
  places: PlaceItem[];
  isDemo?: boolean;
  error?: string;
}

export interface GeocodeApiResponse {
  label: string;
  isDemo?: boolean;
}
