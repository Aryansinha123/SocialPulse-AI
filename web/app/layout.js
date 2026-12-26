import "./style.css";
import AdaptiveFavicon from "./adaptive-favicon";
export const metadata = { title: "AdIntel AI | Campaign planning", description: "Campaign planning with KuaiRand viewing and Criteo visit evidence" };
export default function Layout({ children }) {
  return <html lang="en"><body><AdaptiveFavicon />{children}</body></html>;
}

