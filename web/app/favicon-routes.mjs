const icons = Object.freeze({
  model: "/brand/adintel-radar-model.svg",
  campaign: "/brand/adintel-radar-campaign.svg",
  analysis: "/brand/adintel-radar-analysis.svg",
});

export function faviconForPath(pathname) {
  const page = String(pathname || "/").split("/")[1];
  if (["models", "predict", "engagement", "explainability"].includes(page)) return icons.model;
  if (["campaigns", "simulator", "targeting"].includes(page)) return icons.campaign;
  if (["audiences", "behaviour", "uplift", "analytics", "reports"].includes(page)) return icons.analysis;
  return null;
}
