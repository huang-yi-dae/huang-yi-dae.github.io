"use client";
import {useEffect} from "react";
import {initSceneEffects} from "@/lib/scene-effects.mjs";
export default function SceneEffects({kind}: {kind:string}) {
  useEffect(()=>initSceneEffects(),[kind]);
  return null;
}
