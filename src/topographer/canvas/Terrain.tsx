import { useTopographerStore } from "@/store/useTopographerStore";
import { useMemo, useRef } from "react";
import * as THREE from "three";

export function TopographerTerrain() {
  const meshRef = useRef<THREE.Mesh>(null);
  const { elevationData, metadata, settings, visualScale } =
    useTopographerStore();

  const sideTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 1024);
    gradient.addColorStop(0.0, "#6b5444");
    gradient.addColorStop(0.03, "#5c4d3d");
    gradient.addColorStop(0.15, "#4a3a2e");
    gradient.addColorStop(0.4, "#3d342d");
    gradient.addColorStop(0.65, "#2d2824");
    gradient.addColorStop(0.85, "#1e1c1a");
    gradient.addColorStop(1.0, "#0a0a0a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 60; i++) {
      const y = Math.random() * 1024;
      const h = Math.random() * 30;
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
      ctx.fillRect(0, y, 256, h);
    }
    const imageData = ctx.getImageData(0, 0, 256, 1024);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 12;
      data[i] = Math.max(0, Math.min(255, data[i] + noise));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise));
    }
    ctx.putImageData(imageData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 16;
    return tex;
  }, []);

  const { geometry, materials } = useMemo(() => {
    if (!elevationData || !metadata) return { geometry: null, materials: [] };
    const width = metadata.dimensions.width * visualScale;
    const height = metadata.dimensions.height * visualScale;
    const { resolution, exaggeration, verticalExaggeration } = settings;
    const minElevation = metadata.stats.minEle;

    const numVerts = resolution * resolution * 2 + resolution * 8;
    const numIndices =
      (resolution - 1) * (resolution - 1) * 12 + (resolution - 1) * 24;

    const vertices = new Float32Array(numVerts * 3);
    const uvs = new Float32Array(numVerts * 2);
    const indices = new Uint32Array(numIndices);

    let vIdx = 0,
      uvIdx = 0,
      iIdx = 0;

    const stepX = width / (resolution - 1);
    const stepZ = height / (resolution - 1);
    const gridOriginX = -width / 2;
    const gridOriginZ = height / 2;
    const floorY = 0;

    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;
      const rawEle = elevationData[i] || minElevation;
      const y =
        (exaggeration + (rawEle - minElevation) * verticalExaggeration) *
        visualScale;
      vertices[vIdx++] = gridOriginX + col * stepX;
      vertices[vIdx++] = y;
      vertices[vIdx++] = -(gridOriginZ - row * stepZ);
      uvs[uvIdx++] = col / (resolution - 1);
      uvs[uvIdx++] = row / (resolution - 1);
    }

    const bottomOffset = vIdx / 3;

    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;
      vertices[vIdx++] = gridOriginX + col * stepX;
      vertices[vIdx++] = floorY;
      vertices[vIdx++] = -(gridOriginZ - row * stepZ);
      uvs[uvIdx++] = col / (resolution - 1);
      uvs[uvIdx++] = row / (resolution - 1);
    }

    for (let row = 0; row < resolution - 1; row++) {
      for (let col = 0; col < resolution - 1; col++) {
        const a = row * resolution + col;
        const b = (row + 1) * resolution + col;
        const c = (row + 1) * resolution + (col + 1);
        const d = row * resolution + (col + 1);
        indices[iIdx++] = a;
        indices[iIdx++] = b;
        indices[iIdx++] = d;
        indices[iIdx++] = b;
        indices[iIdx++] = c;
        indices[iIdx++] = d;
      }
    }

    const bStart = iIdx;

    for (let row = 0; row < resolution - 1; row++) {
      for (let col = 0; col < resolution - 1; col++) {
        const a = bottomOffset + row * resolution + col;
        const b = bottomOffset + (row + 1) * resolution + col;
        const c = bottomOffset + (row + 1) * resolution + (col + 1);
        const d = bottomOffset + row * resolution + (col + 1);
        indices[iIdx++] = a;
        indices[iIdx++] = d;
        indices[iIdx++] = b;
        indices[iIdx++] = b;
        indices[iIdx++] = d;
        indices[iIdx++] = c;
      }
    }

    const sStart = iIdx;

    const addSide = (
      topIdxs: number[],
      isReverse: boolean,
      uvScaleX: number,
    ) => {
      const sideBase = vIdx / 3;
      topIdxs.forEach((idx, i) => {
        const vx = vertices[idx * 3];
        const vy = vertices[idx * 3 + 1];
        const vz = vertices[idx * 3 + 2];
        vertices[vIdx++] = vx;
        vertices[vIdx++] = vy;
        vertices[vIdx++] = vz;
        uvs[uvIdx++] = i * uvScaleX;
        uvs[uvIdx++] = 0;
        vertices[vIdx++] = vx;
        vertices[vIdx++] = floorY;
        vertices[vIdx++] = vz;
        uvs[uvIdx++] = i * uvScaleX;
        uvs[uvIdx++] = 1;
      });
      for (let i = 0; i < topIdxs.length - 1; i++) {
        const a = sideBase + i * 2;
        const b = sideBase + (i + 1) * 2;
        const c = sideBase + (i + 1) * 2 + 1;
        const d = sideBase + i * 2 + 1;
        if (isReverse) {
          indices[iIdx++] = a;
          indices[iIdx++] = d;
          indices[iIdx++] = b;
          indices[iIdx++] = b;
          indices[iIdx++] = d;
          indices[iIdx++] = c;
        } else {
          indices[iIdx++] = a;
          indices[iIdx++] = b;
          indices[iIdx++] = d;
          indices[iIdx++] = b;
          indices[iIdx++] = c;
          indices[iIdx++] = d;
        }
      }
    };

    const n = [],
      s = [],
      w = [],
      e = [];
    for (let i = 0; i < resolution; i++) {
      n.push(i);
      s.push((resolution - 1) * resolution + i);
      w.push(i * resolution);
      e.push(i * resolution + (resolution - 1));
    }
    const scale = 5 / (resolution - 1);
    addSide(n, false, scale);
    addSide(s, true, scale);
    addSide(w, true, scale);
    addSide(e, false, scale);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.addGroup(0, bStart, 0);
    geo.addGroup(bStart, sStart - bStart, 1);
    geo.addGroup(sStart, iIdx - sStart, 2);
    geo.computeVertexNormals();

    const mats = [
      new THREE.MeshStandardMaterial({
        color: 0x7a5c45,
        roughness: 0.8,
        metalness: 0.1,
      }),
      new THREE.MeshStandardMaterial({ color: 0x050505 }),
      new THREE.MeshStandardMaterial({
        map: sideTexture,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ];
    return { geometry: geo, materials: mats };
  }, [elevationData, metadata, settings, visualScale, sideTexture]);

  if (!geometry) return null;
  return (
    <mesh
      ref={meshRef}
      name="terrain-mesh"
      geometry={geometry}
      material={materials}
      receiveShadow
      castShadow
    />
  );
}
