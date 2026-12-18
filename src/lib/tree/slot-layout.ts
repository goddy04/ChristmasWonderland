export interface TreeSlotPosition3D {
  readonly slotIndex: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly angle: number;
  readonly x2dPercent: number;
  readonly y2dPercent: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const ORNAMENT_Y_MIN = 0.95;
const ORNAMENT_Y_MAX = 4.2;
const TREE_BASE_RADIUS = 1.92;
const TREE_TOP_RADIUS = 0.44;

/**
 * Computes the outer pine-branch radius of the Christmas tree at height `y`.
 * Matches the multi-tier cone silhouette in `ChristmasTree.tsx`.
 */
export function getTreeBranchRadiusAtHeight(y: number): number {
  const normalizedHeight = Math.min(1, Math.max(0, (y - 0.5) / 4.2));
  const linearTaper =
    TREE_BASE_RADIUS * (1 - normalizedHeight) + TREE_TOP_RADIUS * normalizedHeight;
  // Subtle tier ripple so ornaments tuck organically along layered pine boughs
  const tierWave = Math.sin(normalizedHeight * Math.PI * 5) * 0.05;
  return Math.max(0.36, linearTaper + tierWave);
}

/**
 * Deterministically maps a zero-based `slotIndex` within a game of size `totalSlots`
 * onto a non-overlapping golden-spiral branch anchor around the 3D Christmas tree,
 * plus an aligned 2D tree projection for the graceful 2D fallback.
 */
export function computeTreeSlotPosition(slotIndex: number, totalSlots: number): TreeSlotPosition3D {
  const safeTotal = Math.max(3, Math.min(100, Math.floor(totalSlots)));
  const safeIndex = Math.max(0, Math.floor(slotIndex));
  const effectiveIndex = safeIndex % safeTotal;

  // Area-weighted vertical distribution: lower wider tiers comfortably hold more ornaments
  // than narrower upper tiers so spacing stays balanced across N = 3..100.
  const u = (effectiveIndex + 0.5) / safeTotal;
  const heightProgress = 1 - Math.sqrt(1 - u * 0.88);
  const normalizedProgress = Math.min(1, Math.max(0, heightProgress / (1 - Math.sqrt(0.12))));

  const y = ORNAMENT_Y_MIN + normalizedProgress * (ORNAMENT_Y_MAX - ORNAMENT_Y_MIN);
  const radius = getTreeBranchRadiusAtHeight(y) + 0.08;
  const angle = effectiveIndex * GOLDEN_ANGLE + 0.45;

  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  // 2D front-facing tree projection (x: 20%..80%, y: 18%..82%)
  const halfSpan = (radius / (TREE_BASE_RADIUS + 0.1)) * 32;
  const lateralOffset = Math.sin(effectiveIndex * 2.399963) * halfSpan;
  const x2dPercent = Math.round((50 + lateralOffset) * 100) / 100;
  const y2dPercent = Math.round((82 - normalizedProgress * 62) * 100) / 100;

  return {
    slotIndex: safeIndex,
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    z: Math.round(z * 1000) / 1000,
    radius: Math.round(radius * 1000) / 1000,
    angle: Math.round(angle * 1000) / 1000,
    x2dPercent,
    y2dPercent,
  };
}

export function computeAllTreeSlots(totalSlots: number): readonly TreeSlotPosition3D[] {
  const count = Math.max(3, Math.min(100, Math.floor(totalSlots)));
  const positions: TreeSlotPosition3D[] = [];
  for (let i = 0; i < count; i += 1) {
    positions.push(computeTreeSlotPosition(i, count));
  }
  return positions;
}

export function computeMinimumSlotDistance(positions: readonly TreeSlotPosition3D[]): number {
  if (positions.length < 2) {
    return Infinity;
  }

  let minDist = Infinity;
  for (let i = 0; i < positions.length; i += 1) {
    const a = positions[i]!;
    for (let j = i + 1; j < positions.length; j += 1) {
      const b = positions[j]!;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < minDist) {
        minDist = dist;
      }
    }
  }
  return minDist;
}
