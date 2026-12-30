import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const errorRate = new Rate("errors");
const p95Trend = new Trend("p95_latency");

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3000";
const STUDENT_SESSION = __ENV.STUDENT_SESSION || "";
const TEACHER_SESSION = __ENV.TEACHER_SESSION || "";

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

const PUBLIC_ENDPOINTS = ["/connexion", "/"];

const AUTH_ENDPOINTS = [];
if (STUDENT_SESSION) {
  AUTH_ENDPOINTS.push(
    { path: "/notes", cookie: `schoolapp_student=${STUDENT_SESSION}` },
    { path: "/emploi-du-temps", cookie: `schoolapp_student=${STUDENT_SESSION}` },
    { path: "/api/v1/etudiant/emploi-du-temps?semaine=2026-W50", cookie: `schoolapp_student=${STUDENT_SESSION}` },
    { path: "/api/v1/moi", cookie: `schoolapp_student=${STUDENT_SESSION}` },
  );
}
if (TEACHER_SESSION) {
  AUTH_ENDPOINTS.push(
    { path: "/enseignant/notes", cookie: `uconnect_teacher_session=${TEACHER_SESSION}` },
    { path: "/enseignant/emploi-du-temps", cookie: `uconnect_teacher_session=${TEACHER_SESSION}` },
    { path: "/api/v1/enseignant/emploi-du-temps?semaine=2026-W50", cookie: `uconnect_teacher_session=${TEACHER_SESSION}` },
    { path: "/api/v1/moi", cookie: `uconnect_teacher_session=${TEACHER_SESSION}` },
  );
}

const ENDPOINTS = PUBLIC_ENDPOINTS.map((path) => ({ path, cookie: null })).concat(AUTH_ENDPOINTS);

export default function () {
  const endpoint = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const params = endpoint.cookie ? { headers: { Cookie: endpoint.cookie } } : {};
  const res = http.get(`${BASE_URL}${endpoint.path}`, params);
  const ok = check(res, {
    "status 200": (r) => r.status === 200,
  });
  errorRate.add(!ok);
  p95Trend.add(res.timings.duration);
  sleep(1);
}
// CI trigger
