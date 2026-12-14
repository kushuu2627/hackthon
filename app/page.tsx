"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type CategoryId = "performance" | "accessibility" | "best-practices" | "seo";
type Finding = { title: string; description: string; displayValue?: string; score: number };
type Score = { id: CategoryId; label: string; score: number; findings: Finding[] };
type Report = {
  url: string;
  mode: "live" | "demo";
  reason?: string;
  fetchedAt: string;
  source: string;
  version?: string;
  scores: Score[];
};

const categoryDetails: Record<CategoryId, { number: string; description: string; icon: string }> = {
  performance: { number: "01", description: "Speed, responsiveness and loading experience.", icon: "◉" },
  accessibility: { number: "02", description: "How well your site works for everyone.", icon: "◎" },
  "best-practices": { number: "03", description: "Modern, secure and resilient web standards.", icon: "⌁" },
  seo: { number: "04", description: "How clearly search engines can understand it.", icon: "⌕" },
};

function scoreColor(score: number) {
  if (score >= 90) return "var(--lime)";
  if (score >= 50) return "var(--amber)";
  return "var(--coral)";
}

function healthLabel(score: number) {
  if (score >= 90) return "In good shape";
  if (score >= 75) return "Some attention needed";
  if (score >= 50) return "Needs a closer look";
  return "Critical findings";
}

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function Ring({ score, size = 98 }: { score: number; size?: number }) {
  const stroke = size > 100 ? 5 : 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="ring" style={{ width: size, height: size, color: scoreColor(score) }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
        <circle className="ring-value" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)} />
      </svg>
      <span className="ring-number">{score}</span>
    </div>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState(0);
  const [expanded, setExpanded] = useState<CategoryId | null>("performance");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const reportRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setInterval(() => setScanStage((current) => (current + 1) % 4), 1700);
    return () => window.clearInterval(timer);
  }, [scanning]);

  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const submitted = normalizeUrl(url);
    try {
      const parsed = new URL(submitted);
      if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname.includes(".")) throw new Error();
    } catch {
      setError("Enter a complete website address, like example.com.");
      inputRef.current?.focus();
      return;
    }

    setUrl(submitted);
    setScanning(true);
    setScanStage(0);
    setReport(null);
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: submitted }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "We couldn't scan that address.");
      setReport(data as Report);
      setExpanded("performance");
      window.setTimeout(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : "Something went wrong. Please try again.");
    } finally {
      setScanning(false);
    }
  }

  function resetScan() {
    setReport(null);
    setUrl("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => inputRef.current?.focus(), 450);
  }

  async function copySummary() {
    if (!report) return;
    const overall = Math.round(report.scores.reduce((total, item) => total + item.score, 0) / report.scores.length);
    const summary = [
      `DIGITAL X-RAY report for ${report.url}`,
      `Overall health: ${overall}/100 — ${healthLabel(overall)}`,
      ...report.scores.map((item) => `${item.label}: ${item.score}/100`),
      `Report mode: ${report.mode === "live" ? "Live PageSpeed Insights data" : `Demo sample data (${report.reason ?? "API unavailable"})`}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  const overall = report ? Math.round(report.scores.reduce((total, item) => total + item.score, 0) / report.scores.length) : 0;
  const lowest = report ? [...report.scores].sort((a, b) => a.score - b.score)[0] : null;

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="Digital X-Ray home"><span className="brand-mark">X</span><span>DIGITAL <b>X-RAY</b></span></a>
        <div className="topbar-right"><span className="live-dot" /> SITE INTELLIGENCE <span className="topbar-index">NO. 001</span></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> THE WEB, UNDER THE LENS</div>
          <h1>Your website<br />has a <span>pulse.</span><br />Let&apos;s check it.</h1>
          <p className="hero-description">A proper health check for the place your business lives online. Four vital signs. No guesswork.</p>
          <form className="scan-form" onSubmit={handleScan} noValidate>
            <label className="url-field">
              <span className="url-prefix">↗</span>
              <input ref={inputRef} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Enter a website URL" aria-label="Website URL" autoComplete="url" inputMode="url" />
              <span className="field-protocol">HTTPS</span>
            </label>
            <button type="submit" className="scan-button" disabled={scanning}>{scanning ? <><span className="button-spinner" /> SCANNING</> : <>SCAN WEBSITE <span aria-hidden="true">↗</span></>}</button>
          </form>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="privacy-note"><span>↳</span> One scan. A clearer picture. Nothing stored.</div>
        </div>
        <div className="hero-art" aria-label="Decorative X-ray diagnostic illustration">
          <div className="orbit orbit-outer" /><div className="orbit orbit-mid" /><div className="orbit orbit-inner" />
          <div className="art-crosshair crosshair-top" /><div className="art-crosshair crosshair-bottom" />
          <div className="pulse-core"><span className="pulse-ring" /><span className="pulse-glyph">X</span></div>
          <div className="orbit-label label-top">SCAN / 01</div><div className="orbit-label label-side">SIGNAL: READY</div>
          <div className="orbit-label label-bottom">EST. 30 SECONDS</div>
          <span className="orbit-node node-a" /><span className="orbit-node node-b" /><span className="orbit-node node-c" />
        </div>
        <div className="hero-index"><span>01</span> / 04</div>
      </section>

      <section className="vitals" aria-labelledby="vitals-title">
        <div className="section-heading"><div><span className="section-kicker">FOUR VITAL SIGNS</span><h2 id="vitals-title">The whole picture.</h2></div><p>One scan. Four ways to see<br />what&apos;s really going on.</p></div>
        <div className="vital-grid">
          {(["performance", "accessibility", "best-practices", "seo"] as CategoryId[]).map((id) => (
            <article className="vital-item" key={id}><div className="vital-top"><span>{categoryDetails[id].number} / 04</span><span className="vital-icon">{categoryDetails[id].icon}</span></div><h3>{id === "best-practices" ? <>Best<br />practices</> : id.charAt(0).toUpperCase() + id.slice(1)}</h3><p>{categoryDetails[id].description}</p><div className="vital-rule"><span /></div></article>
          ))}
        </div>
      </section>

      {scanning && <section className="scanning-panel" aria-live="polite"><div className="scan-pulse"><span /></div><div className="scan-status"><span className="section-kicker">ANALYSIS IN PROGRESS</span><h2>Reading the signal.</h2><p>{url}</p></div><div className="scan-stages">{["Connecting", "Measuring", "Evaluating", "Preparing report"].map((stage, index) => <div key={stage} className={`scan-stage ${index <= scanStage ? "active" : ""}`}><span>{index < scanStage ? "✓" : `0${index + 1}`}</span>{stage}</div>)}</div></section>}

      {report && <section className="report-section" ref={reportRef}>
        <div className="report-header"><div><div className="section-kicker">DIAGNOSTIC REPORT <span className="report-id">/ {new URL(report.url).hostname.toUpperCase()}</span></div><h2>The readout.</h2></div><div className="report-actions"><button className="utility-button" type="button" onClick={copySummary}><span aria-hidden="true">{copied ? "✓" : "▣"}</span>{copied ? "COPIED" : "COPY SUMMARY"}</button><button className="utility-button scan-again" type="button" onClick={resetScan}><span aria-hidden="true">↻</span> NEW SCAN</button></div></div>
        <div className={`report-mode ${report.mode}`}><span className="mode-dot" /><div><strong>{report.mode === "live" ? "LIVE PAGESPEED DATA" : "DEMO MODE · SAMPLE DATA"}<span> / {report.source.toUpperCase()}</span></strong>{report.mode === "demo" && <p>{report.reason} Scores below are illustrative and are not measurements of this site.</p>}</div></div>
        <div className="overview-grid"><div className="overall-card"><div className="overall-meta"><span className="section-kicker">OVERALL HEALTH</span><span className="overall-domain">{new URL(report.url).hostname}</span></div><div className="overall-score"><Ring score={overall} size={146} /><div><span className="overall-status" style={{ color: scoreColor(overall) }}>{healthLabel(overall)}</span><p>Average across four<br />diagnostic categories</p></div></div><div className="overall-footer"><span>SCANNED {new Date(report.fetchedAt).toLocaleString()}</span><span>{report.version ? `LIGHTHOUSE ${report.version}` : "DESKTOP ANALYSIS"}</span></div></div>
          <div className="scores-grid">{report.scores.map((item) => {const detail = categoryDetails[item.id]; return <article className="score-card" key={item.id}><div className="score-card-head"><span>{detail.number} / 04</span><span className="score-icon">{detail.icon}</span></div><div className="score-main"><div><h3>{item.label}</h3><p>{healthLabel(item.score)}</p></div><Ring score={item.score} /></div><div className="score-bar"><span style={{ width: `${item.score}%`, background: scoreColor(item.score) }} /></div><button className="score-expand" onClick={() => setExpanded(expanded === item.id ? null : item.id)} aria-expanded={expanded === item.id}><span>{item.findings.length} {item.findings.length === 1 ? "finding" : "findings"}</span><span className={`chevron ${expanded === item.id ? "open" : ""}`}>⌄</span></button></article>})}</div></div>
        <div className="recommendation-strip"><span className="rec-spark">✳</span><div><span className="section-kicker">A GOOD PLACE TO START · HEURISTIC</span><p>{lowest ? <>Focus first on <strong>{lowest.label}</strong>, your lowest-scoring category. Improving its most impactful findings is likely to make the biggest difference to this report.</> : "Start with the category that needs the most attention."}</p></div><span className="rec-score">{lowest?.score ?? 0}<small> / 100</small></span></div>
        <div className="findings-list"><div className="findings-heading"><span className="section-kicker">CATEGORY FINDINGS</span><span>EXPAND A CATEGORY TO INSPECT</span></div>{report.scores.map((item) => <div className="finding-group" key={item.id}><button className="finding-trigger" onClick={() => setExpanded(expanded === item.id ? null : item.id)} aria-expanded={expanded === item.id}><span className="finding-name"><span className="finding-dot" style={{ background: scoreColor(item.score) }} />{item.label}<small>{categoryDetails[item.id].number}</small></span><span className="finding-meta">{item.findings.length} {item.findings.length === 1 ? "ITEM" : "ITEMS"}<span className={`chevron ${expanded === item.id ? "open" : ""}`}>⌄</span></span></button>{expanded === item.id && <div className="finding-content">{item.findings.length === 0 ? <div className="finding-empty"><span>✓</span> No failed Lighthouse audits in this category.</div> : item.findings.map((finding, index) => <article className="finding-row" key={`${finding.title}-${index}`}><div className="finding-number">{String(index + 1).padStart(2, "0")}</div><div className="finding-copy"><h4>{finding.title}</h4><p>{finding.description}</p></div><div className="finding-result">{finding.displayValue ?? (report.mode === "demo" ? "SAMPLE" : `${Math.round(finding.score * 100)}%`)}</div></article>)}</div>}</div>)}</div>
        <div className="report-footnote"><span>METHOD</span><p>Category scores and failed audits come from {report.mode === "live" ? "Google PageSpeed Insights (Lighthouse)." : "illustrative sample data, not a live scan."} The prioritization note above is a heuristic.</p></div>
      </section>}

      <footer className="footer"><a className="wordmark" href="#top"><span className="brand-mark">X</span><span>DIGITAL <b>X-RAY</b></span></a><span>MADE FOR A BETTER WEB <i>·</i> © 2025</span><a href="#top" className="back-top">BACK TO TOP ↑</a></footer>
    </main>
  );
}