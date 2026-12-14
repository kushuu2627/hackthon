import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type CategoryId = "performance" | "accessibility" | "best-practices" | "seo";
type Finding = { title: string; description: string; displayValue?: string; score: number };

const categories: { id: CategoryId; label: string; apiName: string }[] = [
  { id: "performance", label: "Performance", apiName: "performance" },
  { id: "accessibility", label: "Accessibility", apiName: "accessibility" },
  { id: "best-practices", label: "Best practices", apiName: "best-practices" },
  { id: "seo", label: "SEO", apiName: "seo" },
];

const demoScores: Record<CategoryId, number> = {
  performance: 68,
  accessibility: 91,
  "best-practices": 78,
  seo: 84,
};

function demoReport(url: string, reason: string) {
  return {
    url,
    mode: "demo" as const,
    reason,
    fetchedAt: new Date().toISOString(),
    scores: categories.map((category) => ({
      id: category.id,
      label: category.label,
      score: demoScores[category.id],
      findings: [{
        title: "Sample finding — not measured",
        description: "This sample report illustrates the format of a Lighthouse diagnostic. Connect to PageSpeed Insights to scan this website for measured findings.",
        score: 0,
      }],
    })),
    source: "Demo sample data",
  };
}

function isValidWebsite(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname.includes("."));
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let submittedUrl: unknown;
  try {
    ({ url: submittedUrl } = await request.json());
  } catch {
    return NextResponse.json({ error: "Enter a complete website address, such as https://example.com." }, { status: 400 });
  }

  if (!isValidWebsite(submittedUrl)) {
    return NextResponse.json({ error: "Enter a valid website URL beginning with http:// or https://." }, { status: 400 });
  }

  const url = new URL(submittedUrl).toString();
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", "desktop");
  for (const category of categories) endpoint.searchParams.append("category", category.apiName);
  if (process.env.PAGESPEED_API_KEY) endpoint.searchParams.set("key", process.env.PAGESPEED_API_KEY);

  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(45_000), cache: "no-store" });
    if (!response.ok) {
      const message = response.status === 429
        ? "PageSpeed Insights is rate-limiting requests right now."
        : `PageSpeed Insights returned an error (${response.status}).`;
      return NextResponse.json(demoReport(url, message));
    }

    const data = await response.json();
    const lighthouse = data.lighthouseResult;
    if (!lighthouse?.categories) throw new Error("PageSpeed Insights returned an incomplete report.");

    const scores = categories.map((category) => {
      const categoryData = lighthouse.categories[category.apiName];
      const refs = categoryData?.auditRefs ?? [];
      const findings: Finding[] = refs
        .map((ref: { id: string }) => lighthouse.audits?.[ref.id])
        .filter((audit: { score?: number | null; title?: string } | undefined): audit is NonNullable<typeof audit> => Boolean(audit && typeof audit.score === "number" && audit.score < 1))
        .sort((left: { score: number }, right: { score: number }) => left.score - right.score)
        .slice(0, 5)
        .map((audit: { title: string; description?: string; displayValue?: string; score: number }) => ({
          title: audit.title,
          description: (audit.description ?? "Review this Lighthouse audit for details.").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"),
          displayValue: audit.displayValue,
          score: audit.score,
        }));
      return {
        id: category.id,
        label: category.label,
        score: Math.round((categoryData?.score ?? 0) * 100),
        findings,
      };
    });

    return NextResponse.json({
      url: lighthouse.finalDisplayedUrl ?? url,
      mode: "live",
      fetchedAt: new Date().toISOString(),
      scores,
      source: "Google PageSpeed Insights · Lighthouse",
      version: lighthouse.lighthouseVersion,
    });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError"
      ? "PageSpeed Insights took too long to respond."
      : "PageSpeed Insights could not be reached. Check the URL and try again.";
    return NextResponse.json(demoReport(url, reason));
  }
}