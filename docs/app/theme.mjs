// Literal colors for each theme, used both as CSS variable values for the
// interactive page and written as presentation attributes so a share image
// renders in any tool. Trust is drawn as the shade of a zone, and color is kept for
// the data that moves.

const DARK = {
  bg: "#0f1c15", panel: "#17271e", line: "#2f4439", text: "#e9eeea", dim: "#a9bab0", accent: "#82cfa7",
  compFill: "#0f1c15", compStroke: "#8fa398", compText: "#e9eeea",
  zone: "#dbe4dd", edge: "#5a7265",
  data: { public: "#82cfa7", internal: "#a9bab0", pii: "#dcb665", chd: "#f0914a", secret: "#8dbcf0" },
  change: { added: "#82cfa7", removed: "#ee6018", changed: "#dcb665", same: "#7f9187" },
};
const LIGHT = {
  bg: "#ffffff", panel: "#f2f6f3", line: "#c7d3cb", text: "#12231a", dim: "#41524a", accent: "#1b6847",
  compFill: "#ffffff", compStroke: "#12231a", compText: "#12231a",
  zone: "#12231a", edge: "#7b8c82",
  data: { public: "#1b6847", internal: "#52635a", pii: "#80580d", chd: "#a8241b", secret: "#1d5aa0" },
  change: { added: "#1b6847", removed: "#a8241b", changed: "#80580d", same: "#7b8c82" },
};
export function palette(theme) { return theme === "light" ? LIGHT : DARK; }

// The more a zone is trusted, the deeper its shade. Every line has one weight.
export const SHADE = { untrusted: 0, dmz: 0.045, restricted: 0.085, secure: 0.13, management: 0.18 };

export const TRUST_LABEL = {
  untrusted: "untrusted", dmz: "DMZ", restricted: "restricted", secure: "secure", management: "management",
};
export const CHANGE_LABEL = { added: "added", removed: "removed", changed: "changed", same: "unchanged" };

export const DATA_LABEL = {
  public: "public", internal: "internal", pii: "personal data", chd: "cardholder data", secret: "secret",
};
