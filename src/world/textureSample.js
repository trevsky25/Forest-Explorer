import * as THREE from 'three';

export function getImageData(texture) {
  if (!texture) return null;
  if (texture._fxCachedImageData !== undefined) return texture._fxCachedImageData;
  const img = texture.image;
  if (!img || !img.width || !img.height) {
    texture._fxCachedImageData = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    texture._fxCachedImageData = data;
    return data;
  } catch (e) {
    texture._fxCachedImageData = null;
    return null;
  }
}

export function sampleLinear(imgData, u, v) {
  if (!imgData) return null;
  let x = Math.floor(u * imgData.width);
  let y = Math.floor((1 - v) * imgData.height);
  x = Math.max(0, Math.min(imgData.width - 1, x));
  y = Math.max(0, Math.min(imgData.height - 1, y));
  const i = (y * imgData.width + x) * 4;
  return [
    imgData.data[i] / 255,
    imgData.data[i + 1] / 255,
    imgData.data[i + 2] / 255
  ];
}

export function bakeVertexColors(geometry, material) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat.attributes.color) return flat;

  const count = flat.attributes.position.count;
  const colors = new Float32Array(count * 3);

  const mat = Array.isArray(material) ? material[0] : material;
  const fallback = mat && mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.8, 0.8, 0.8];
  const imgData = mat ? getImageData(mat.map) : null;
  const uv = flat.attributes.uv;

  for (let i = 0; i < count; i++) {
    let c = null;
    if (imgData && uv) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      c = sampleLinear(imgData, u, v);
    }
    if (!c) c = fallback;
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }

  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}
