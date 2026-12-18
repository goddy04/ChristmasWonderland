"use client";

import { useEffect, useState } from "react";
import { GameConfiguration } from "@/components/admin/GameConfiguration";
import { GameStatus } from "@/components/admin/GameStatus";
import { ResetGameDialog } from "@/components/admin/ResetGameDialog";
import type { AdminGameSummary } from "@/services/admin/game-config-service";

export interface AdminDashboardClientProps {
  readonly initialGame: AdminGameSummary;
  readonly shareBaseUrl: string;
}

export function AdminDashboardClient({ initialGame, shareBaseUrl }: AdminDashboardClientProps) {
  const [game, setGame] = useState<AdminGameSummary>(initialGame);

  useEffect(() => {
    setGame(initialGame);
  }, [initialGame]);

  return (
    <div className="space-y-6">
      <GameStatus game={game} shareBaseUrl={shareBaseUrl} onGameUpdated={setGame} />
      <GameConfiguration initialGame={game} onConfigured={setGame} />
      <ResetGameDialog onGameReset={setGame} />
    </div>
  );
}
