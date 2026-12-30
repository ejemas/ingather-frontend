// Draws "I'll be attending" flyers on the device (Dec 2026). The organiser's preview and the guest's
// finished image use the same code, so what the organiser sets up is what guests get.
// Guests' photos stay in the browser: nothing here uploads them.

export const DESIGN_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const NAME_MAX = 30;
// The size we recommend to designers. The starting boxes are 500 x 500 and 580 x 104 at this size.
export const GUIDE_SIZE = { w: 1080, h: 1350 };
export const DEFAULT_CONFIG = {
  photo: { x: 0.2685, y: 0.436, w: 0.46296, h: 0.37037, shape: 'rounded', behind: false },
  name: { x: 0.2315, y: 0.78, w: 0.53704, h: 0.07704, textColor: '#111111', barColor: '#FFE2B8' }
};

// A box in the designer's own pixels.
export const boxSize = (box, size) => ({ w: Math.round(box.w * size.w), h: Math.round(box.h * size.h) });

// The message organisers send to their designer.
export const designerSizes = (config = DEFAULT_CONFIG, size = GUIDE_SIZE) => {
  const photo = boxSize(config.photo, size);
  const name = boxSize(config.name, size);
  return [
    `Flyer size: ${size.w} × ${size.h} px${size.w * 5 === size.h * 4 ? ' (portrait, 4:5)' : ''}`,
    `Photo space: ${photo.w} × ${photo.h} px`,
    `Name space: ${name.w} × ${name.h} px`,
    "Leave both spaces empty. Each guest's photo and name go there.",
    'Export as PNG or JPEG.'
  ].join('\n');
};

const MAX_DESIGN_SIDE = 1600;
const DESIGN_TARGET_BYTES = 250 * 1024;
const PNG_MAX_BYTES = 2.8 * 1024 * 1024;
const MAX_PHOTO_SIDE = 1800;

const imageFrom = (src, crossOrigin) => new Promise((resolve, reject) => {
  const image = new Image();
  if (crossOrigin) image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('That image could not be opened.'));
  image.src = src;
});

export const loadDesign = (url) => imageFrom(url, !/^(data|blob):/.test(url));

const imageFromFile = async (file) => {
  const url = URL.createObjectURL(file);
  try { return await imageFrom(url); } finally { URL.revokeObjectURL(url); }
};

const toCanvas = (image, maxSide) => {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
};

// A guest's photo, brought down to a size any phone can handle.
export const loadPhoto = async (file) => {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('Choose a photo from your phone.');
  let image;
  try { image = await imageFromFile(file); } catch (error) {
    throw new Error('We could not open that photo. Try a JPEG or PNG, or take a new one.');
  }
  return toCanvas(image, MAX_PHOTO_SIDE);
};

export const canvasBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be made.'))), type, quality);
});

const hasTransparency = (canvas) => {
  // Checked on a small copy: a cut-out big enough for a photo always shows up here.
  const small = document.createElement('canvas');
  small.width = 80;
  small.height = Math.max(1, Math.round((canvas.height / canvas.width) * 80));
  const ctx = small.getContext('2d');
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  const { data } = ctx.getImageData(0, 0, small.width, small.height);
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear += 1;
  return clear > (data.length / 4) * 0.01;
};

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('That design could not be read.'));
  reader.readAsDataURL(blob);
});

// The organiser's design, compressed for upload. Transparent cut-outs are kept.
export const prepareDesign = async (file) => {
  if (!file || !DESIGN_TYPES.includes(file.type)) throw new Error('Use a JPEG, PNG or WebP image for your design.');
  let image;
  try { image = await imageFromFile(file); } catch (error) { throw new Error('That design could not be opened. Try exporting it again.'); }
  if (Math.min(image.naturalWidth, image.naturalHeight) < 400) {
    throw new Error('That design is small and would look blurry. Use at least 1080 pixels wide.');
  }
  let side = MAX_DESIGN_SIDE;
  let canvas = toCanvas(image, side);
  const transparent = file.type !== 'image/jpeg' && hasTransparency(canvas);
  let blob = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    for (const quality of [0.92, 0.85, 0.78, 0.7]) {
      // eslint-disable-next-line no-await-in-loop
      blob = await canvasBlob(canvas, transparent ? 'image/webp' : 'image/jpeg', quality);
      if (blob.size <= DESIGN_TARGET_BYTES) break;
      if (blob.type === 'image/png') break; // browsers that can't write WebP send PNG, which has no quality setting
    }
    if (blob.size <= (blob.type === 'image/png' ? PNG_MAX_BYTES : DESIGN_TARGET_BYTES) || side <= 1080) break;
    side = Math.max(1080, Math.round(side * 0.85));
    canvas = toCanvas(image, side);
  }
  return {
    dataUrl: await blobToDataUrl(blob),
    originalName: file.name,
    width: canvas.width,
    height: canvas.height,
    source: { w: image.naturalWidth, h: image.naturalHeight },
    size: blob.size,
    transparent
  };
};

const tracePhotoShape = (ctx, shape, x, y, w, h) => {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'rounded') {
    const r = Math.min(w, h) * 0.11;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.closePath();
};

const drawPersonIcon = (ctx, x, y, w, h) => {
  ctx.fillStyle = '#D5D8D6';
  ctx.fillRect(x, y, w, h);
  const s = Math.min(w, h);
  const cx = x + w / 2;
  const top = y + (h - s) / 2;
  ctx.fillStyle = '#8D9692';
  ctx.beginPath();
  ctx.arc(cx, top + s * 0.38, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, top + s * 1.04, s * 0.34, s * 0.43, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(cx + s * 0.34, y + h);
  ctx.lineTo(cx - s * 0.34, y + h);
  ctx.fill();
};

// How the photo sits in its window. zoom 1 just fills it; x and y run from -1 to 1 across the spare room,
// so the window is always covered and the photo is never stretched.
export const photoPlacement = (photo, box, view = {}) => {
  const zoom = Math.min(4, Math.max(1, view.zoom || 1));
  const scale = Math.max(box.w / photo.width, box.h / photo.height) * zoom;
  const w = photo.width * scale;
  const h = photo.height * scale;
  const spareX = (w - box.w) / 2;
  const spareY = (h - box.h) / 2;
  const clamp = (value) => Math.min(1, Math.max(-1, value || 0));
  return { w, h, spareX, spareY, scale, x: box.x - spareX + clamp(view.x) * spareX, y: box.y - spareY + clamp(view.y) * spareY };
};

export const cleanName = (value) => String(value || '').replace(/\s+/g, ' ').slice(0, NAME_MAX);

// A name from the RSVP: too long, and whole words are dropped instead of cutting one in half.
export const startingName = (value) => {
  const full = String(value || '').replace(/\s+/g, ' ').trim();
  if (full.length <= NAME_MAX) return full;
  const cut = full.slice(0, NAME_MAX + 1);
  const space = cut.lastIndexOf(' ');
  return space > 0 ? cut.slice(0, space) : full.slice(0, NAME_MAX);
};

const drawName = (ctx, name, cfg, box) => {
  if (cfg.barColor) {
    ctx.fillStyle = cfg.barColor;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  const text = cleanName(name).trim();
  if (!text) return;
  const maxW = box.w * 0.92;
  let size = box.h * 0.52;
  const font = (px) => `700 ${px}px Inter, Arial, sans-serif`;
  ctx.font = font(size);
  const width = ctx.measureText(text).width;
  // Long names get smaller so they always fit inside the box.
  if (width > maxW) { size *= maxW / width; ctx.font = font(size); }
  ctx.fillStyle = cfg.textColor || '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + size * 0.04);
};

export const boxPixels = (box, W, H) => ({ x: box.x * W, y: box.y * H, w: box.w * W, h: box.h * H });

export const drawFlyer = (canvas, { design, config, photo, view, name, width }) => {
  const designW = design.naturalWidth || design.width;
  const designH = design.naturalHeight || design.height;
  const W = Math.round(width || designW);
  const H = Math.round((W * designH) / designW);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const window = boxPixels(config.photo, W, H);
  const paintPhoto = () => {
    ctx.save();
    tracePhotoShape(ctx, config.photo.shape, window.x, window.y, window.w, window.h);
    ctx.clip();
    if (photo) {
      const at = photoPlacement(photo, window, view);
      ctx.drawImage(photo, at.x, at.y, at.w, at.h);
    } else {
      drawPersonIcon(ctx, window.x, window.y, window.w, window.h);
    }
    ctx.restore();
  };

  if (config.photo.behind) paintPhoto();
  ctx.drawImage(design, 0, 0, W, H);
  if (!config.photo.behind) paintPhoto();
  drawName(ctx, name, config.name, boxPixels(config.name, W, H));
  return canvas;
};

// Makes sure the name is drawn in Inter, not a fallback font.
export const fontsReady = async () => {
  try {
    await Promise.race([
      document.fonts.load('700 48px Inter', 'Name').then(() => document.fonts.ready),
      new Promise((resolve) => setTimeout(resolve, 2500))
    ]);
  } catch (error) { /* the fallback font is fine */ }
};

// True when the photo has too few pixels for its window and would look blurry.
export const photoLooksSmall = (photo, config, designW, designH, view) => {
  const at = photoPlacement(photo, boxPixels(config.photo, designW, designH), view);
  return at.scale > 1.8;
};

export const flyerFileName = (name, title) => {
  const part = (value, fallback) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;
  return `${part(name, 'my')}-${part(title, 'event')}-flyer.jpg`;
};

export const makeFlyerFile = async (options, title) => {
  await fontsReady();
  const canvas = drawFlyer(document.createElement('canvas'), options);
  const blob = await canvasBlob(canvas, 'image/jpeg', 0.92);
  return new File([blob], flyerFileName(options.name, title), { type: 'image/jpeg' });
};

export const saveFile = (file) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
