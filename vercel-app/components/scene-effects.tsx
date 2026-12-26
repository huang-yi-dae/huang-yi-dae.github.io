"use client";
import {useEffect} from "react";
import {initSceneEffects} from "@/lib/scene-effects.mjs";
import {initCharacterMotion} from "@/lib/character-motion.mjs";
export default function SceneEffects({kind}: {kind:string}) {
  useEffect(()=>{const scene=initSceneEffects();const character=initCharacterMotion();return ()=>{character();scene();};},[kind]);
  return null;
}
