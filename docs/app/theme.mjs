// Literal colors for each theme, used both as CSS variable values for the
// interactive page and written as presentation attributes so a share image
// renders in any tool. Trust is drawn as the weight of the wall around a zone, and
// color is kept for the data that moves.

const DARK = {
  bg: "#1f1813", panel: "#2a211a", line: "#453829", text: "#f6ecdd", dim: "#bcab97", accent: "#f0a84f",
  compFill: "#2c231c", compStroke: "#5d4d3f", compText: "#f6ecdd",
  wall: "#cfb48d",
  data: { public: "#7ccdb5", internal: "#abb5c0", pii: "#f2c063", chd: "#ff8f7f", secret: "#c6abff" },
  change: { added: "#66d182", removed: "#ff887c", changed: "#f0b14f", same: "#8b7d6e" },
};
const LIGHT = {
  bg: "#f6f0e6", panel: "#fffcf7", line: "#ddd2c1", text: "#2a211b", dim: "#6a5c4f", accent: "#96480f",
  compFill: "#fffdf9", compStroke: "#c8baa5", compText: "#2a211b",
  wall: "#4d3b2f",
  data: { public: "#2b7462", internal: "#59636f", pii: "#8f5a00", chd: "#b3261c", secret: "#673db2" },
  change: { added: "#1a7a36", removed: "#bd271d", changed: "#8f5a00", same: "#8d8172" },
};
export function palette(theme) { return theme === "light" ? LIGHT : DARK; }

// The more a zone is trusted, the thicker its wall, in pixels, and the deeper its ground.
export const WALL = { untrusted: 1, dmz: 1.4, restricted: 2.4, secure: 3.8, management: 5.4 };
export const GROUND = { untrusted: 0, dmz: 0.025, restricted: 0.045, secure: 0.07, management: 0.1 };

export const TRUST_LABEL = {
  untrusted: "untrusted", dmz: "DMZ", restricted: "restricted", secure: "secure", management: "management",
};
export const CHANGE_LABEL = { added: "added", removed: "removed", changed: "changed", same: "unchanged" };

export const DATA_LABEL = {
  public: "public", internal: "internal", pii: "personal data", chd: "cardholder data", secret: "secret",
};
