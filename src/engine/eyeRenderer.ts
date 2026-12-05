import {
  COLOR_PRESETS,
  ColorPresetId,
  DisplayMode,
  EyeRenderFrame,
  MatrixDensity,
} from '../types/roboEyes';

export interface RenderOptions {
  displayMode: DisplayMode;
  matrixDensity: MatrixDensity;
  colorPreset: ColorPresetId;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export class EyeCanvasRenderer {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;

  constructor() {
    this.offscreen = document.createElement('canvas');
    const ctx = this.offscreen.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize offscreen 2D context');
    }
    this.offCtx = ctx;
  }

  public render(
    canvas: HTMLCanvasElement,
    frame: EyeRenderFrame,
    options: RenderOptions
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return;

    const preset =
      COLOR_PRESETS.find((c) => c.id === options.colorPreset) ?? COLOR_PRESETS[0];

    if (options.displayMode === 'oled') {
      this.renderSmoothOLED(ctx, width, height, frame, preset.hex, preset.glow);
    } else {
      this.renderPixelMatrix(
        ctx,
        width,
        height,
        frame,
        preset.hex,
        preset.glow,
        options.matrixDensity
      );
    }
  }

  private drawEyePairShapes(
    ctx: CanvasRenderingContext2D,
    frame: EyeRenderFrame,
    scaleX: number,
    scaleY: number,
    fgColor: string,
    bgColor: string,
    glowColor?: string
  ) {
    const drawSingleEye = (
      eye: { x: number; y: number; w: number; h: number; r: number },
      isLeft: boolean
    ) => {
      const ex = eye.x * scaleX;
      const ey = eye.y * scaleY;
      const ew = eye.w * scaleX;
      const eh = eye.h * scaleY;
      const er = eye.r * Math.min(scaleX, scaleY);

      ctx.save();
      if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = Math.max(10, ew * 0.14);
      }
      ctx.fillStyle = fgColor;
      drawRoundedRectPath(ctx, ex, ey, ew, eh, er);
      ctx.fill();
      ctx.restore();

      // Subtractive eyelid cutouts in bgColor (black)
      ctx.fillStyle = bgColor;

      // Tired eyelids: outer top corners droop downward (matches reference image 1)
      if (frame.eyelidsTiredHeight > 0.5) {
        const lidH = Math.min(eh * 0.72, frame.eyelidsTiredHeight * scaleY);
        ctx.beginPath();
        if (frame.cyclops) {
          // Split roof droop for cyclops
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew / 2, ey - 1);
          ctx.lineTo(ex - 1, ey + lidH);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(ex + ew / 2, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey + lidH);
          ctx.closePath();
        } else if (isLeft) {
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex - 1, ey + lidH);
          ctx.closePath();
        } else {
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey + lidH);
          ctx.closePath();
        }
        ctx.fill();
      }

      // Angry eyelids: inner top corners slant downward toward nose bridge
      if (frame.eyelidsAngryHeight > 0.5) {
        const lidH = Math.min(eh * 0.72, frame.eyelidsAngryHeight * scaleY);
        ctx.beginPath();
        if (frame.cyclops) {
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex + ew / 2, ey + lidH);
          ctx.closePath();
        } else if (isLeft) {
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey + lidH);
          ctx.closePath();
        } else {
          ctx.moveTo(ex - 1, ey - 1);
          ctx.lineTo(ex + ew + 1, ey - 1);
          ctx.lineTo(ex - 1, ey + lidH);
          ctx.closePath();
        }
        ctx.fill();
      }

      // Happy eyelids: rounded cutout rising from the bottom to form smiling arches
      if (frame.eyelidsHappyBottomOffset > 0.5) {
        const offset = Math.min(eh * 0.68, frame.eyelidsHappyBottomOffset * scaleY);
        const maskY = ey + eh - offset;
        const maskH = offset + eh * 0.35;
        drawRoundedRectPath(ctx, ex - 1, maskY, ew + 2, maskH, er);
        ctx.fill();
      }
    };

    drawSingleEye(frame.left, true);
    if (!frame.cyclops) {
      drawSingleEye(frame.right, false);
    }

    // Sweat drops
    if (frame.sweatActive) {
      ctx.save();
      if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = fgColor;
      for (const drop of frame.sweatDrops) {
        const dx = drop.x * scaleX;
        const dy = drop.y * scaleY;
        const dw = Math.max(1, drop.w * scaleX);
        const dh = Math.max(1, drop.h * scaleY);
        drawRoundedRectPath(ctx, dx - dw / 2, dy, dw, dh, dw / 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSmoothOLED(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    frame: EyeRenderFrame,
    fgColor: string,
    glowColor: string
  ) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    const scaleX = width / frame.virtualWidth;
    const scaleY = height / frame.virtualHeight;
    this.drawEyePairShapes(ctx, frame, scaleX, scaleY, fgColor, '#000000', glowColor);
  }

  private renderPixelMatrix(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    frame: EyeRenderFrame,
    fgColor: string,
    glowColor: string,
    density: MatrixDensity
  ) {
    // Determine logical LED grid columns/rows to match reference image proportions
    const rowsTarget = density === 'coarse' ? 32 : density === 'medium' ? 46 : 64;
    const cellSize = height / rowsTarget;
    const cols = Math.ceil(width / cellSize);
    const rows = Math.ceil(height / cellSize);

    if (this.offscreen.width !== cols || this.offscreen.height !== rows) {
      this.offscreen.width = cols;
      this.offscreen.height = rows;
    }

    // Render crisp eye shapes into tiny offscreen grid buffer (no anti-alias blur needed)
    const octx = this.offCtx;
    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, cols, rows);

    const scaleX = cols / frame.virtualWidth;
    const scaleY = rows / frame.virtualHeight;
    this.drawEyePairShapes(octx, frame, scaleX, scaleY, '#FFFFFF', '#000000');

    const imgData = octx.getImageData(0, 0, cols, rows).data;

    // Pure black background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Subtle dark hardware matrix unlit cells (batched in one path)
    const gap = Math.max(1.2, cellSize * 0.16);
    const ledW = Math.max(1, cellSize - gap);
    const ledH = Math.max(1, cellSize - gap);

    ctx.fillStyle = '#0B0D10';
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const py = r * cellSize + gap * 0.5;
      for (let c = 0; c < cols; c++) {
        const px = c * cellSize + gap * 0.5;
        ctx.rect(px, py, ledW, ledH);
      }
    }
    ctx.fill();

    // Lit phosphor LED cells (batched in one path for fast single-pass glow)
    ctx.save();
    ctx.fillStyle = fgColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.max(6, cellSize * 0.65);

    const cellRad = Math.min(1.6, ledW * 0.12);
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const py = r * cellSize + gap * 0.5;
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4;
        if (imgData[idx] > 110) {
          const px = c * cellSize + gap * 0.5;
          if (cellRad > 0.75 && typeof ctx.roundRect === 'function') {
            ctx.roundRect(px, py, ledW, ledH, cellRad);
          } else {
            ctx.rect(px, py, ledW, ledH);
          }
        }
      }
    }
    ctx.fill();
    ctx.restore();
  }
}
