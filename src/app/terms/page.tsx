import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Terms | GeoMaster",
  description: "The terms for using GeoMaster.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage>
      <h1>GeoMaster terms</h1>
      <p>Effective December 22, 2026</p>
      <p>GeoMaster is a free geography game run by one person, Nhihad Hassan, in Ontario, Canada. By using it, you agree to these terms.</p>
      <h2>For learning and fun</h2>
      <p>Country names, capitals, borders and facts can be out of date, simplified or disputed. How a place is named or drawn is not a political statement. Do not use GeoMaster for navigation, travel safety, legal or official purposes.</p>
      <h2>Your progress</h2>
      <p>Progress is saved only in your browser. Clearing browser data, changing devices or using private browsing can erase it, and we cannot recover it.</p>
      <h2>Fair use</h2>
      <p>Play, share your results and enjoy it. Do not attack or overload the site, or copy its map access details for use elsewhere.</p>
      <h2>Other people&apos;s work</h2>
      <p>Map data and tiles come from Mapbox and its data sources, credited on the map. Flags come from flagcdn.com, and some photos come from Wikimedia Commons under their own licences. Those rights stay with their owners.</p>
      <h2>Availability</h2>
      <p>GeoMaster is provided as is. It may change, stop working or close, and the map relies on other companies. Nothing here removes rights you have by law.</p>
      <h2>Changes and contact</h2>
      <p>If these terms change, the date at the top will change too. Questions or corrections: <a href="mailto:privacy@nhihadhassan.ca">privacy@nhihadhassan.ca</a>. See also the <Link href="/privacy">privacy page</Link>.</p>
    </PolicyPage>
  );
}
