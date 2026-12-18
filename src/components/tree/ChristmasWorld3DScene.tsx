"use client";

import { ChristmasWorldCanvas } from "@/components/tree/ChristmasWorldCanvas";
import { TreeOrnamentsLayer } from "@/components/tree/TreeOrnamentsLayer";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

export interface ChristmasWorld3DSceneProps {
  readonly ornaments: readonly PublicTreeOrnamentDto[];
  readonly participantLimit: number | null;
  readonly highlightedOrnamentId?: string | null;
  readonly openingOrnamentId?: string | null;
  readonly isRevealAvailable?: boolean;
  readonly reducedMotion?: boolean;
  readonly isCompact?: boolean;
  readonly onContextLost?: () => void;
  readonly onSelectOrnament?: (ornament: PublicTreeOrnamentDto) => void;
}

export default function ChristmasWorld3DScene({
  ornaments,
  participantLimit,
  highlightedOrnamentId,
  openingOrnamentId,
  isRevealAvailable,
  reducedMotion,
  isCompact,
  onContextLost,
  onSelectOrnament,
}: ChristmasWorld3DSceneProps) {
  return (
    <ChristmasWorldCanvas
      reducedMotion={reducedMotion}
      isCompact={isCompact}
      onContextLost={onContextLost}
    >
      <TreeOrnamentsLayer
        ornaments={ornaments}
        participantLimit={participantLimit}
        highlightedOrnamentId={highlightedOrnamentId}
        openingOrnamentId={openingOrnamentId}
        isRevealAvailable={isRevealAvailable}
        reducedMotion={reducedMotion}
        onSelectOrnament={onSelectOrnament}
      />
    </ChristmasWorldCanvas>
  );
}
