import {renderScene} from "@/lib/scene-pages.mjs";
import SceneEffects from "@/components/scene-effects";
import projects from "../../content/projects.json";
import posts from "../../content/posts.json";
import about from "../../content/about.json";

export default function ScenePage({kind}:{kind:"home"|"projects"|"writing"|"now"}) {
  const html=renderScene(kind,{projects,posts,about,updated:new Date().toISOString().slice(0,10),links:{projects:"/projects",writing:"/writing",now:"/now",article:(slug:string)=>`/writing/${slug}`}});
  return <main className="scene-main"><div dangerouslySetInnerHTML={{__html:html}}/><SceneEffects kind={kind}/></main>;
}
