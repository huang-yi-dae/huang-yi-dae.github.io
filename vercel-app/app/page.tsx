import type { Viewport } from "next";
import ScenePage from "@/components/scene-page";
import "../../night.css";

export const revalidate = 3600;
export const viewport: Viewport = { themeColor: "#07122d", colorScheme: "dark" };

export default function HomePage() {
  return (
    <>
      <link rel="preload" as="image" href="/scene-assets/night.webp" fetchPriority="high" />
      <ScenePage kind="home" />
    </>
  );
}
