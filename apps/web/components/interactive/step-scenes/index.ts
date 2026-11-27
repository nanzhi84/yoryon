import type { StepSceneDefinition } from "../types";
import { mcpSseScene, mcpStatefulScene, mcpStatelessScene, mcpStdioScene } from "./mcp";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const STEP_SCENES: ReadonlyMap<string, StepSceneDefinition<any>> = new Map<string, StepSceneDefinition<any>>([
  [mcpStdioScene.id, mcpStdioScene],
  [mcpSseScene.id, mcpSseScene],
  [mcpStatefulScene.id, mcpStatefulScene],
  [mcpStatelessScene.id, mcpStatelessScene],
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getStepScene(id: string): StepSceneDefinition<any> | null {
  return STEP_SCENES.get(id) ?? null;
}

export function listStepSceneIds(): string[] {
  return Array.from(STEP_SCENES.keys());
}
