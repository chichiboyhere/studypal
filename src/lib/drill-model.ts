export function drillMetrics(score: number, attempted: number, elapsedSeconds: number) {
  const seconds = Math.max(0.01, elapsedSeconds);
  return {
    accuracy: attempted > 0 ? Math.round(score / attempted * 100) : 0,
    secPerQ: score > 0 ? Number((seconds / score).toFixed(2)) : null,
    qPerMin: Number((score / seconds * 60).toFixed(1)),
  };
}
