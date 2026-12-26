import type { Metadata } from "next";
import ScenePage from "@/components/scene-page";
import "../../../scenes.css";

export const metadata: Metadata = { title: "正在做的事", alternates: { canonical: "/now" } };

export default function NowPage() {
  return <ScenePage kind="now" />;
}
