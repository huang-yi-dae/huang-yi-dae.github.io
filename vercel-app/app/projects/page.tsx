import type { Metadata } from "next";
import ScenePage from "@/components/scene-page";
import "../../../scenes.css";

export const metadata: Metadata = { title: "作品", alternates: { canonical: "/projects" } };

export default function ProjectsPage() {
  return <ScenePage kind="projects" />;
}
