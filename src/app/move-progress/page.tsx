import type { Metadata } from "next";
import { MoveProgress } from "@/components/MoveProgress";
import { PolicyPage } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Move your progress | GeoMaster",
  description: "Carry your GeoMaster progress to another address or browser.",
  alternates: { canonical: "/move-progress" },
  robots: { index: false },
};

export default function MoveProgressPage() {
  return (
    <PolicyPage>
      <h1>Move your progress</h1>
      <MoveProgress />
    </PolicyPage>
  );
}
