import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const errorRate = new Rate("errors");
const p95Trend = new Trend("p95_latency");

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3000";
const SESSION_COOKIE = __ENV.SESSION_COOKIE || "";

const HEADERS = {
  Cookie: `schoolapp_student=${SESSION_COOKIE}`,
};

export const options = {
  stages: [
    { duration: "2m", target: 50 },   // normal
    { duration: "2m", target: 200 },  // pic
    { duration: "2m", target: 500 },  // rupture
    { duration: "1m", target: 0 },    // descente
  ],
  thresholds: {
    http_req_duration: ["p(95)<2000"],
    errors: ["rate<0.1"],
  },
};

const ENDPOINTS = [
  "/tableau-de-bord",
  "/notes",
  "/absences",
  "/emploi-du-temps",
  "/documents",
  "/support-de-cours",
  "/profil",
];

export default function () {
  const endpoint = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const res = http.get(`${BASE_URL}${endpoint}`, { headers: HEADERS });
  const ok = check(res, {
    "status 200": (r) => r.status === 200,
    "not redirect": (r) => r.status !== 302 && r.status !== 307,
  });
  errorRate.add(!ok);
  p95Trend.add(res.timings.duration);
  sleep(1);
}
