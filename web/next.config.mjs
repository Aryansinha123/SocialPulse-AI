import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const rootEnv = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
const config = { trailingSlash: false, ...(process.env.ADINTEL_DECISION_RELEASE_BUILD === "1" ? { distDir: ".runtime/campaign-decision-next" } : process.env.ADINTEL_CHARTS_VERIFY_BUILD === "1" ? { distDir: ".runtime/research-charts-next" } : process.env.ADINTEL_RADAR_BRAND_RELEASE_BUILD === "1" ? { distDir: ".runtime/radar-brand-next" } : process.env.ADINTEL_RADAR_RELEASE_BUILD === "1" ? { distDir: ".runtime/radar-live-next" } : process.env.ADINTEL_POLICY_VERIFY_BUILD === "1" ? { distDir: ".runtime/policy-verify-next" } : process.env.ADINTEL_VERIFY_BUILD === "1" ? { distDir: ".runtime/verify-next" } : {}) };
config.redirects = async () => [
    { source: "/dashboard", destination: "/", permanent: false },
    { source: "/targeting", destination: "/campaigns#strategy", permanent: false },
    { source: "/sandbox", destination: "/campaigns#decision", permanent: false },
    { source: "/behaviour", destination: "/audiences#activity", permanent: false },
    { source: "/analytics", destination: "/simulator#saved", permanent: false },
    { source: "/engagement", destination: "/models#overview-engagement", permanent: false },
    { source: "/uplift", destination: "/models#overview-uplift", permanent: false },
    { source: "/reports", destination: "/models#reports", permanent: false },
    { source: "/explainability", destination: "/predict#prediction", permanent: false },
    { source: "/settings", destination: "/#preferences", permanent: false },
    { source: "/roadmap", destination: "/", permanent: false },
];
export default config;
