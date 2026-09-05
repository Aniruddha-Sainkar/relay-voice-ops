// ── Time-to-insight model — every assumption in one place, labeled as a model ─
// The article's "four minutes, on a good day" is the manual path: set several
// facets, then scan rows by eye. This estimates what a voice answer skipped.
// It is an ESTIMATE, not telemetry; present it as such.
export const ROI = {
  secondsPerFacet: 6,        // locate + operate one filter facet
  secondsPerRowScanned: 0.7, // eyeball one row to judge it
  orientSeconds: 4,          // find your bearings on the board
  chartOpenSeconds: 9,       // open and read a chart
  voicePathSeconds: 12,      // ask + hear the answer
  maxRowsScanned: 320,
};
export const estimateSaved = (o: { facets: number; rowsScanned: number; chart?: boolean }) =>
  Math.max(0, Math.round(ROI.orientSeconds + o.facets * ROI.secondsPerFacet + Math.min(o.rowsScanned, ROI.maxRowsScanned) * ROI.secondsPerRowScanned + (o.chart ? ROI.chartOpenSeconds : 0) - ROI.voicePathSeconds));
export const fmtDuration = (s: number) => (s < 60 ? `~${s}s` : `~${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}`);
