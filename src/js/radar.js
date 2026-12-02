/**
 * Six-axis exam radar (SVG string). Grades map to fixed radius fractions so the shape is comparable
 * across cards. Used by the reveal card and the card detail modal.
 */
export function buildRadarSvg(exams) {
  const gradeScore = { '缺陷': 0.22, '普通': 0.4, '标准': 0.58, '优良': 0.78, '卓越': 0.94, '■■': 1.0 };
  const cx = 100, cy = 100, R = 68;
  const pts = (arr) => arr.map((v, i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
    return `${(cx + Math.cos(a) * R * v).toFixed(1)},${(cy + Math.sin(a) * R * v).toFixed(1)}`;
  }).join(' ');
  const vals = exams.map((g) => gradeScore[g] || 0.55);
  const labels = ['物理', '机动', '耐受', '战术', '技巧', '源石'].map((lbl, i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
    return { x: cx + Math.cos(a) * (R + 16), y: cy + Math.sin(a) * (R + 15), lbl };
  });

  return `
    <svg viewBox="0 0 200 200" class="radar-svg">
      ${[0.25, 0.5, 0.75, 1].map((s) => `<polygon points="${pts([s, s, s, s, s, s])}" class="radar-grid"/>`).join('')}
      ${[0, 1, 2, 3, 4, 5].map((i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * R).toFixed(1)}" y2="${(cy + Math.sin(a) * R).toFixed(1)}" class="radar-axis"/>`;
      }).join('')}
      <polygon points="${pts(vals)}" class="radar-poly"/>
      ${labels.map((p) => `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" class="radar-label">${p.lbl}</text>`).join('')}
    </svg>
  `;
}
