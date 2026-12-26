import type { Metadata } from "next";
import ScenePage from "@/components/scene-page";
import "../../../scenes.css";

export const metadata: Metadata = { title: "思考与笔记", alternates: { canonical: "/writing" } };

export default function WritingPage() {
  return <ScenePage kind="writing" />;
}
