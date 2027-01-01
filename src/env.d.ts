/// <reference types="@rsbuild/core/types" />

interface ImportMetaEnv {
  /** XYZ template of Terrarium-encoded PNG elevation tiles. */
  readonly PUBLIC_TERRAIN_TILES_URL?: string;
  /** TileJSON URL or XYZ template of vector tiles. */
  readonly PUBLIC_VECTOR_TILES_URL?: string;
}
