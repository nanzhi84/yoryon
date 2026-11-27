import type { ArchCompareDiagram } from "../types";
import { createMcpFullStack2026Diagram } from "./mcp-full-stack-2026";
import { createMcpRemoteEvolutionDiagram } from "./mcp-remote-evolution";
import { createMcpRuntimeEvolutionDiagram } from "./mcp-runtime-evolution";

const DIAGRAM_FACTORIES: ReadonlyMap<string, (uid: string) => ArchCompareDiagram> = new Map([
  ["mcp-remote-evolution", createMcpRemoteEvolutionDiagram],
  ["mcp-runtime-evolution", createMcpRuntimeEvolutionDiagram],
  ["mcp-full-stack-2026", createMcpFullStack2026Diagram],
]);

export function getArchDiagram(id: string, uid: string): ArchCompareDiagram | null {
  const factory = DIAGRAM_FACTORIES.get(id);
  return factory ? factory(uid) : null;
}

export function listArchDiagramIds(): string[] {
  return Array.from(DIAGRAM_FACTORIES.keys());
}
