import type { Metadata } from "next";
import { PolicyPage } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy | GeoMaster",
  description: "What GeoMaster stores, and which companies help run it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PolicyPage>
      <h1>GeoMaster privacy</h1>
      <p>Effective December 23, 2026</p>
      <p>GeoMaster is a free geography game run by one person, Nhihad Hassan, in Ontario, Canada. You do not need an account, and your scores and progress stay in your browser. The map and some pictures come from other companies, explained below.</p>
      <h2>What stays on your device</h2>
      <p>GeoMaster uses your browser&apos;s storage for your progress, any quiz in progress, daily challenge results, and settings such as sound and timer. We do not receive this information.</p>
      <p>To erase it, clear this site&apos;s data in your browser. Your progress will be gone, and we cannot restore it. GeoMaster does not use advertising cookies or its own analytics.</p>
      <p>If you move your progress to another address, it travels inside the link, code or file you choose. We do not receive it, but anyone you give that link, code or file to can see your scores.</p>
      <h2>The map</h2>
      <p>The map is provided by <strong>Mapbox</strong>. When it loads, your browser contacts Mapbox directly. Mapbox receives your IP address, browser details and the parts of the map you load.</p>
      <p>Mapbox&apos;s map software also sends usage information to Mapbox and <strong>stores a random identifier in your browser</strong>, which it replaces about every 24 hours. GeoMaster does not use that identifier. See <a href="https://www.mapbox.com/legal/privacy">Mapbox&apos;s privacy policy</a> and its <a href="https://www.mapbox.com/telemetry">telemetry page</a>.</p>
      <p>GeoMaster does not ask for your device&apos;s location.</p>
      <h2>Flags and photos</h2>
      <p>Flag pictures come from <strong>flagcdn.com</strong>, and some country photos come from <strong>Wikimedia Commons</strong>. Your browser loads them directly, so those services receive your IP address and ordinary browser details. Because pictures load for the country on screen, they may be able to tell which country you are viewing.</p>
      <h2>Hosting</h2>
      <p><strong>Vercel</strong> hosts GeoMaster and receives the ordinary technical details needed to deliver a web page, such as your IP address. These companies may process information outside Canada.</p>
      <h2>Sharing a result</h2>
      <p>A result is shared only when you choose to share or download it. The app you pick then handles it under its own rules.</p>
      <h2>Changes and contact</h2>
      <p>If this page changes, the date at the top will change too. Questions or complaints: <a href="mailto:privacy@nhihadhassan.ca">privacy@nhihadhassan.ca</a>. We hold no account or score records to look up. You can also contact the <a href="https://www.priv.gc.ca/en/">Office of the Privacy Commissioner of Canada</a>.</p>
    </PolicyPage>
  );
}
