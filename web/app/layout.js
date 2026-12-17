import "./style.css";
import AdaptiveFavicon from "./adaptive-favicon";
export const metadata = { title: "AdIntel AI | Engagement", description: "KuaiRand engagement baseline" };
export default function Layout({ children }) {
  return <html lang="en"><body><AdaptiveFavicon />{children}</body></html>;
}

