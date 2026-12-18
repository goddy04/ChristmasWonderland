import type { PrismaClient } from "@prisma/client";
import { getPrismaClient } from "@/lib/db/prisma";
import type { OrnamentMaterialConfig } from "@/lib/ornaments/catalog";

export interface OrnamentDesignDto {
  readonly id: string;
  readonly name: string;
  readonly assetPath: string;
  readonly thumbnailPath: string;
  readonly description: string;
  readonly materialConfig: OrnamentMaterialConfig;
  readonly sortOrder: number;
}

export interface OrnamentCatalogResponse {
  readonly designs: readonly OrnamentDesignDto[];
}

export async function listActiveOrnamentDesigns(
  prisma: PrismaClient = getPrismaClient()
): Promise<OrnamentCatalogResponse> {
  const rows = await prisma.ornamentDesign.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      assetPath: true,
      thumbnailPath: true,
      description: true,
      materialConfig: true,
      sortOrder: true,
    },
  });

  const designs: OrnamentDesignDto[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    assetPath: row.assetPath,
    thumbnailPath: row.thumbnailPath,
    description: row.description,
    materialConfig: row.materialConfig as unknown as OrnamentMaterialConfig,
    sortOrder: row.sortOrder,
  }));

  return { designs };
}
