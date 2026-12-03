import * as THREE from 'three';

/**
 * Generates a linear brushed-metal roughness & bump texture via offscreen canvas.
 * Kept in NoColorSpace (linear) because it drives roughness/bump calculations.
 */
export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, width, height);

    // Fine directional micro-scratches for satin titanium sheen
    for (let y = 0; y < height; y++) {
      const lum = 112 + Math.floor(Math.sin(y * 0.37) * 14 + (Math.random() - 0.5) * 34);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, y, width, 1);
    }

    for (let i = 0; i < 420; i++) {
      const y = Math.random() * height;
      const x = Math.random() * width;
      const len = 40 + Math.random() * 180;
      const shade = Math.random() > 0.5 ? 168 : 88;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
      ctx.fillRect(x, y, len, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an engraved precision degree-scale chapter ring texture (sRGB).
 */
export function createChapterDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;

    // Subtle concentric engraved hairlines
    ctx.strokeStyle = 'rgba(218, 230, 255, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 230, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
    ctx.stroke();

    // 120 precision horological tick marks
    for (let i = 0; i < 120; i++) {
      const angle = (i / 120) * Math.PI * 2;
      const isMajor = i % 10 === 0;
      const isMid = i % 5 === 0 && !isMajor;
      const rOuter = size * 0.456;
      const rInner = isMajor ? size * 0.412 : isMid ? size * 0.428 : size * 0.44;

      ctx.strokeStyle = isMajor
        ? 'rgba(236, 214, 170, 0.85)'
        : isMid
          ? 'rgba(205, 221, 252, 0.55)'
          : 'rgba(182, 200, 236, 0.28)';
      ctx.lineWidth = isMajor ? 2.5 : isMid ? 1.5 : 1;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an architectural concentric floor reticle texture for subtle studio grounding.
 */
export function createFloorReticleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;

    const rings = [0.16, 0.28, 0.39, 0.48];
    rings.forEach((ratio, idx) => {
      ctx.strokeStyle =
        idx === 1 ? 'rgba(138, 174, 255, 0.22)' : 'rgba(188, 204, 236, 0.11)';
      ctx.lineWidth = idx === 1 ? 1.6 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, size * ratio, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Subtle cardinal crosshair segments
    ctx.strokeStyle = 'rgba(188, 204, 236, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * size * 0.18, cy + Math.sin(a) * size * 0.18);
      ctx.lineTo(cx + Math.cos(a) * size * 0.49, cy + Math.sin(a) * size * 0.49);
      ctx.stroke();
    }

    // 72 fine perimeter ticks
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = size * (major ? 0.372 : 0.382);
      const r1 = size * 0.39;
      ctx.strokeStyle = major ? 'rgba(223, 202, 160, 0.28)' : 'rgba(188, 204, 236, 0.14)';
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft radial ambient-occlusion contact shadow texture beneath the sculpture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(2, 4, 10, 0.85)');
    grad.addColorStop(0.45, 'rgba(3, 6, 14, 0.42)');
    grad.addColorStop(0.8, 'rgba(5, 8, 16, 0.10)');
    grad.addColorStop(1, 'rgba(5, 8, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
