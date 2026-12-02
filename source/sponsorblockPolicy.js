export function getNextAutoSkipSegment(
  segments,
  skippableCategories,
  manualSkippableCategories,
  currentTime
) {
  if (!Array.isArray(segments) || !Number.isFinite(currentTime)) return null;

  const skippable = new Set(Array.isArray(skippableCategories) ? skippableCategories : []);
  const manual = new Set(Array.isArray(manualSkippableCategories) ? manualSkippableCategories : []);

  return segments
    .filter((segment) => {
      const range = segment && segment.segment;
      if (!Array.isArray(range) || range.length < 2) return false;

      const [start, end] = range;
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return false;
      if (end <= currentTime + 0.05) return false;
      if (!skippable.has(segment.category)) return false;

      // Sponsor segments are never put into manual-only mode.
      if (segment.category !== 'sponsor' && manual.has(segment.category)) return false;
      return true;
    })
    .sort((a, b) => a.segment[0] - b.segment[0])[0] || null;
}

export function getSponsorBlockSegmentKey(segment) {
  if (!segment || !Array.isArray(segment.segment)) return null;
  return segment.UUID || `${segment.category}:${segment.segment[0]}:${segment.segment[1]}`;
}
