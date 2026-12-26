import type {Viewport} from "next";
import ScenePage from "@/components/scene-page";
export const revalidate=3600;
export const viewport:Viewport={themeColor:'#07122d',colorScheme:'dark'};
export default function HomePage(){return <ScenePage kind="home"/>;}
