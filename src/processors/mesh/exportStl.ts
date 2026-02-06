import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";

export function exportStl(sceneObject: THREE.Object3D): Blob {
  const exporter = new STLExporter();
  // Binary export is more compact
  const result = exporter.parse(sceneObject, { binary: true });
  return new Blob([result], { type: 'application/octet-stream' });
}