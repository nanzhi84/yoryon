import type { ArchCompareDiagram } from "../types";
import { createMcpRemoteEvolutionDiagram } from "./mcp-remote-evolution";

const DIAGRAM_FACTORIES: ReadonlyMap<string, (uid: string) => ArchCompareDiagram> = new Map([
  ["mcp-remote-evolution", createMcpRemoteEvolutionDiagram],
]);

export function getArchDiagram(id: string, uid: string): ArchCompareDiagram | null {
  const factory = DIAGRAM_FACTORIES.get(id);
  return factory ? factory(uid) : null;
}

export function listArchDiagramIds(): string[] {
  return Array.from(DIAGRAM_FACTORIES.keys());
}
