import { headers } from "next/headers";
import { apiRaw } from "@/lib/api";

/**
 * CSV export proxy (FR-STU-08) — the browser downloads from the SAME origin
 * (`/api/export/students`), the route handler streams the API's text/csv
 * through with the caller's session cookie.
 */
export async function GET(request: Request) {
  const cookie = (await headers()).get("cookie");
  const { searchParams } = new URL(request.url);
  const params = Object.fromEntries(searchParams.entries());

  const upstream = await apiRaw("/students/export", params, { cookie });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition":
        upstream.headers.get("content-disposition") ?? 'attachment; filename="students.csv"',
      "cache-control": "no-store",
    },
  });
}
