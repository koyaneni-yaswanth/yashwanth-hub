/**
 * Generates an Open Graph-style (1200x630) editorial milestone card PNG
 * on an offscreen canvas and triggers a local download.
 */
export function downloadMilestoneCard(opts: {
  goalTitle: string;
  milestoneTitle: string;
  area?: string;
  dateLabel: string;
}): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm field-paper background
  ctx.fillStyle = '#f5f2eb';
  ctx.fillRect(0, 0, 1200, 630);

  // Fine 1px drafting border
  ctx.strokeStyle = '#dcd5c7';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 1104, 534);

  // Teal accent rule
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(48, 48, 10, 534);

  // Monospace header
  ctx.fillStyle = '#0f766e';
  ctx.font = '600 20px monospace';
  ctx.fillText(`MILESTONE COMPLETED  /  ${(opts.area || 'YASHWANTH HUB').toUpperCase()}`, 96, 126);

  // Goal title
  ctx.fillStyle = '#575d66';
  ctx.font = '500 28px sans-serif';
  ctx.fillText(opts.goalTitle, 96, 198, 1000);

  // Milestone headline (wrapped cleanly)
  ctx.fillStyle = '#16191d';
  ctx.font = '700 54px sans-serif';
  const words = opts.milestoneTitle.split(/\s+/);
  let line = '';
  let y = 290;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 980) {
      ctx.fillText(line, 96, y);
      line = w;
      y += 68;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 96, y);

  // Footer rule & stamp
  ctx.strokeStyle = '#dcd5c7';
  ctx.beginPath();
  ctx.moveTo(96, 510);
  ctx.lineTo(1104, 510);
  ctx.stroke();

  ctx.fillStyle = '#575d66';
  ctx.font = '500 20px monospace';
  ctx.fillText(`YASHWANTH HUB  •  ${opts.dateLabel}`, 96, 550);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `milestone-${opts.dateLabel.replace(/\s+/g, '-').toLowerCase()}.png`;
  a.click();
}
