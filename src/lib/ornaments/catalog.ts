export type OrnamentShape = "sphere" | "teardrop" | "medallion" | "finial" | "filigree-orb";

export type OrnamentPattern =
  | "gold-bands"
  | "velvet-ribbon"
  | "filigree-lattice"
  | "crystal-facets"
  | "snowflake-emboss"
  | "pearl-lustre"
  | "starlight-flutes"
  | "constellation-dots";

export interface OrnamentMaterialConfig {
  readonly shape: OrnamentShape;
  readonly color: string;
  readonly accent: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly clearcoat: number;
  readonly transmission: number;
  readonly pattern: OrnamentPattern;
  readonly emissiveIntensity: number;
}

export interface LuxuryOrnamentDesignSeed {
  readonly id: string;
  readonly name: string;
  readonly assetPath: string;
  readonly thumbnailPath: string;
  readonly description: string;
  readonly materialConfig: OrnamentMaterialConfig;
  readonly active: boolean;
  readonly sortOrder: number;
}

export const LUXURY_ORNAMENT_CATALOG: readonly LuxuryOrnamentDesignSeed[] = [
  {
    id: "crimson-gold-bauble",
    name: "Royal Crimson & Gold Glass Bauble",
    assetPath: "/ornaments/crimson-gold-bauble.glb",
    thumbnailPath: "/ornaments/thumbs/crimson-gold-bauble.svg",
    description:
      "Hand-blown ruby red glass bauble adorned with brushed gold bands and a warm crown cap.",
    materialConfig: {
      shape: "sphere",
      color: "#8B1122",
      accent: "#D4AF37",
      roughness: 0.12,
      metalness: 0.22,
      clearcoat: 1.0,
      transmission: 0.18,
      pattern: "gold-bands",
      emissiveIntensity: 0.14,
    },
    active: true,
    sortOrder: 1,
  },
  {
    id: "emerald-velvet-sphere",
    name: "Deep Emerald Ribbon Glass Sphere",
    assetPath: "/ornaments/emerald-velvet-sphere.glb",
    thumbnailPath: "/ornaments/thumbs/emerald-velvet-sphere.svg",
    description: "Rich evergreen emerald glass wrapped in delicate antique gold ribbon tracery.",
    materialConfig: {
      shape: "sphere",
      color: "#0D5C43",
      accent: "#E5C158",
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.95,
      transmission: 0.15,
      pattern: "velvet-ribbon",
      emissiveIntensity: 0.12,
    },
    active: true,
    sortOrder: 2,
  },
  {
    id: "golden-filigree-orb",
    name: "Imperial Golden Filigree Orb",
    assetPath: "/ornaments/golden-filigree-orb.glb",
    thumbnailPath: "/ornaments/thumbs/golden-filigree-orb.svg",
    description:
      "Warm candlelight gold metallic orb sculpted with intricate holiday filigree lattice.",
    materialConfig: {
      shape: "filigree-orb",
      color: "#D4AF37",
      accent: "#FFF1C1",
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.75,
      transmission: 0.0,
      pattern: "filigree-lattice",
      emissiveIntensity: 0.2,
    },
    active: true,
    sortOrder: 3,
  },
  {
    id: "frost-crystal-teardrop",
    name: "Frosted Crystal Icicle Teardrop",
    assetPath: "/ornaments/frost-crystal-teardrop.glb",
    thumbnailPath: "/ornaments/thumbs/frost-crystal-teardrop.svg",
    description:
      "Faceted winter crystal teardrop that catches warm tree lights with icy brilliance.",
    materialConfig: {
      shape: "teardrop",
      color: "#DCEEFB",
      accent: "#FFFFFF",
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      transmission: 0.72,
      pattern: "crystal-facets",
      emissiveIntensity: 0.18,
    },
    active: true,
    sortOrder: 4,
  },
  {
    id: "silver-snowflake-medallion",
    name: "Winter Silver Snowflake Medallion",
    assetPath: "/ornaments/silver-snowflake-medallion.glb",
    thumbnailPath: "/ornaments/thumbs/silver-snowflake-medallion.svg",
    description:
      "Polished sterling-silver snowflake medallion embossed with shimmering frost highlights.",
    materialConfig: {
      shape: "medallion",
      color: "#CFD8E3",
      accent: "#F8FAFC",
      roughness: 0.18,
      metalness: 0.85,
      clearcoat: 0.8,
      transmission: 0.05,
      pattern: "snowflake-emboss",
      emissiveIntensity: 0.16,
    },
    active: true,
    sortOrder: 5,
  },
  {
    id: "champagne-pearl-bauble",
    name: "Champagne Pearl Lustre Bauble",
    assetPath: "/ornaments/champagne-pearl-bauble.glb",
    thumbnailPath: "/ornaments/thumbs/champagne-pearl-bauble.svg",
    description: "Luminous champagne-ivory pearl ornament finished with satin gold accents.",
    materialConfig: {
      shape: "sphere",
      color: "#F3E5CE",
      accent: "#D4AF37",
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 1.0,
      transmission: 0.08,
      pattern: "pearl-lustre",
      emissiveIntensity: 0.14,
    },
    active: true,
    sortOrder: 6,
  },
  {
    id: "ruby-starlight-finial",
    name: "Ruby & Gold Starlight Finial",
    assetPath: "/ornaments/ruby-starlight-finial.glb",
    thumbnailPath: "/ornaments/thumbs/ruby-starlight-finial.svg",
    description:
      "Heirloom fluted ruby-glass finial ornament inspired by classic European Christmas markets.",
    materialConfig: {
      shape: "finial",
      color: "#A3162B",
      accent: "#F3D98B",
      roughness: 0.14,
      metalness: 0.3,
      clearcoat: 1.0,
      transmission: 0.2,
      pattern: "starlight-flutes",
      emissiveIntensity: 0.18,
    },
    active: true,
    sortOrder: 7,
  },
  {
    id: "midnight-sapphire-globe",
    name: "Midnight Sapphire Starry Globe",
    assetPath: "/ornaments/midnight-sapphire-globe.glb",
    thumbnailPath: "/ornaments/thumbs/midnight-sapphire-globe.svg",
    description:
      "Deep winter-night sapphire glass globe dusted with tiny golden Christmas constellations.",
    materialConfig: {
      shape: "sphere",
      color: "#142B5E",
      accent: "#E8C96D",
      roughness: 0.13,
      metalness: 0.28,
      clearcoat: 1.0,
      transmission: 0.16,
      pattern: "constellation-dots",
      emissiveIntensity: 0.15,
    },
    active: true,
    sortOrder: 8,
  },
] as const;
