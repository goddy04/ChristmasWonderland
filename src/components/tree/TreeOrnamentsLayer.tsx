"use client";

import { useMemo } from "react";
import { TreeOrnament3D } from "@/components/tree/TreeOrnament3D";
import { computeTreeSlotPosition } from "@/lib/tree/slot-layout";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

export interface TreeOrnamentsLayerProps {
  readonly ornaments: readonly PublicTreeOrnamentDto[];
  readonly participantLimit: number | null;
  readonly highlightedOrnamentId?: string | null;
  readonly openingOrnamentId?: string | null;
  readonly isRevealAvailable?: boolean;
  readonly reducedMotion?: boolean;
  readonly onSelectOrnament?: (ornament: PublicTreeOrnamentDto) => void;
}

export function TreeOrnamentsLayer({
  ornaments,
  participantLimit,
  highlightedOrnamentId = null,
  openingOrnamentId = null,
  isRevealAvailable = false,
  reducedMotion = false,
  onSelectOrnament,
}: TreeOrnamentsLayerProps) {
  const totalSlots = Math.max(participantLimit ?? 3, ornaments.length, 3);

  const placedItems = useMemo(
    () =>
      ornaments.map((ornament) => ({
        ornament,
        slot: computeTreeSlotPosition(ornament.treeSlotIndex, totalSlots),
      })),
    [ornaments, totalSlots]
  );

  return (
    <group name="tree-ornaments-layer">
      {placedItems.map(({ ornament, slot }) => (
        <TreeOrnament3D
          key={ornament.id}
          ornament={ornament}
          slot={slot}
          isHighlighted={highlightedOrnamentId === ornament.id}
          isOpening={openingOrnamentId === ornament.id}
          isOpenable={isRevealAvailable && highlightedOrnamentId === ornament.id}
          reducedMotion={reducedMotion}
          onSelect={onSelectOrnament}
        />
      ))}
    </group>
  );
}
