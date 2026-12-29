// Lazy-loaded end-of-match Jingchu shareable poster generator (Canvas 2D -> PNG).
import { CHARACTERS, BOARD } from './data.js';
import { ranking } from './game.js';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
const SERIF = '"Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
const fmt = n => n.toLocaleString('en-US');

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderPoster(s) {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Parchment background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fff9e8');
  bg.addColorStop(0.55, '#fdf1d2');
  bg.addColorStop(1, '#f4dfb0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer teal frame & inner gold hairline
  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#144d45';
  ctx.stroke();

  roundRect(ctx, 36, 36, W - 72, H - 72, 20);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c89a4d';
  ctx.stroke();

  // Top header ribbon
  roundRect(ctx, 56, 56, W - 112, 138, 18);
  const topGrad = ctx.createLinearGradient(56, 56, W - 56, 194);
  topGrad.addColorStop(0, '#124e47');
  topGrad.addColorStop(1, '#1d695e');
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Vermilion "湖北" seal
  roundRect(ctx, 78, 84, 58, 58, 10);
  ctx.fillStyle = '#c73a24';
  ctx.fill();
  ctx.strokeStyle = '#ffd888';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff6dc';
  ctx.font = `700 24px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('荆楚', 107, 114);

  // Main title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff5d6';
  ctx.font = `800 44px ${SERIF}`;
  ctx.fillText('荆楚大亨 · 收官战报', 154, 106);

  ctx.fillStyle = '#f8d58a';
  ctx.font = `600 22px ${FONT}`;
  const routeLabel = s.land.length === BOARD.length ? '44 格文化大环线' : '28 格经典线';
  const modeLabel = s.skills ? '荆楚奇才' : '经典均衡';
  const roomTag = s.network?.code ? ` · 桌号 ${s.network.code}` : '';
  ctx.fillText(`第 ${s.round} / ${s.limit} 轮 · ${routeLabel} · ${modeLabel}${roomTag}`, 154, 154);

  // Champion spotlight
  const list = ranking(s);
  const chief = list[0];
  const isTied = p => p.net === chief.net && p.cash === chief.cash && p.plots === chief.plots && !p.out;
  const winners = list.filter(isTied);
  const champNames = winners.map(p => p.name).join('、');

  roundRect(ctx, 56, 214, W - 112, 174, 18);
  const champGrad = ctx.createLinearGradient(56, 214, W - 56, 388);
  champGrad.addColorStop(0, '#d74e2b');
  champGrad.addColorStop(1, '#a92c1b');
  ctx.fillStyle = champGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffd984';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe59c';
  ctx.font = `700 23px ${FONT}`;
  ctx.fillText(winners.length > 1 ? '★ 并列荆楚大亨 ★' : '★ 本局荆楚大亨 ★', W / 2, 252);

  ctx.fillStyle = '#fffdf4';
  ctx.font = `800 46px ${SERIF}`;
  ctx.fillText(champNames, W / 2, 308);

  const heroTitle = winners.length === 1 ? (CHARACTERS[chief.character]?.title || '') + ' · ' : '';
  ctx.fillStyle = '#ffe8b0';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`${heroTitle}总资产 ${fmt(chief.net)} 金币`, W / 2, 358);

  // Standings section
  ctx.textAlign = 'left';
  ctx.fillStyle = '#164d46';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(`玩家战绩排行（共 ${list.length} 人）`, 60, 434);

  const startY = 458;
  const maxTableH = 468;
  const gap = list.length >= 6 ? 10 : 14;
  const rowH = Math.min(82, Math.floor((maxTableH - gap * (list.length - 1)) / list.length));

  list.forEach((p, idx) => {
    const y = startY + idx * (rowH + gap);
    const hero = CHARACTERS[p.character] || CHARACTERS[0];
    roundRect(ctx, 56, y, W - 112, rowH, 14);
    ctx.fillStyle = idx === 0 ? '#fffaf0' : '#fffdf6';
    ctx.fill();
    ctx.lineWidth = idx === 0 ? 2.5 : 1.5;
    ctx.strokeStyle = idx === 0 ? '#d89c3b' : '#dfc592';
    ctx.stroke();

    // Accent strip
    roundRect(ctx, 56, y, 10, rowH, 5);
    ctx.fillStyle = hero.color;
    ctx.fill();

    // Rank badge
    const rankNo = isTied(p) ? 1 : idx + 1;
    ctx.beginPath();
    ctx.arc(104, y + rowH / 2, 20, 0, Math.PI * 2);
    ctx.fillStyle = rankNo === 1 ? '#d44928' : rankNo === 2 ? '#1c6b60' : '#d6b67d';
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rankNo), 104, y + rowH / 2 + 1);

    // Player name & metadata
    ctx.textAlign = 'left';
    ctx.fillStyle = p.out ? '#8a7a64' : '#24201b';
    ctx.font = `800 ${rowH < 72 ? 23 : 26}px ${FONT}`;
    const skillTag = s.skills && hero.skill ? ` · ${hero.skill}` : '';
    ctx.fillText(`${p.name}`, 140, y + rowH * 0.36);

    ctx.fillStyle = '#735a38';
    ctx.font = `600 ${rowH < 72 ? 17 : 19}px ${FONT}`;
    const sub = p.out
      ? `已出局 · ${hero.title}${skillTag}`
      : `现金 ${fmt(p.cash)} · ${p.plots} 处地盘 · 答对 ${p.correct} 题${p.stamps?.length ? ` · ${p.stamps.length} 枚印记` : ''}`;
    ctx.fillText(sub, 140, y + rowH * 0.72);

    // Net worth on right
    ctx.textAlign = 'right';
    ctx.fillStyle = p.out ? '#8a7a64' : '#b8351c';
    ctx.font = `800 ${rowH < 72 ? 24 : 28}px ${FONT}`;
    ctx.fillText(`${fmt(p.net)}`, W - 82, y + rowH * 0.42);
    ctx.fillStyle = '#7c6240';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('总资产', W - 82, y + rowH * 0.75);
  });

  // Highlight awards row
  const awardsY = 958;
  const topRent = [...list].sort((a, b) => b.income - a.income)[0];
  const topQuiz = [...list].sort((a, b) => b.correct - a.correct)[0];
  const topStamp = [...list].sort((a, b) => (b.stamps?.length || 0) - (a.stamps?.length || 0))[0];
  const awards = [
    { title: '收租大户', winner: topRent.income > 0 ? topRent.name : '暂无', stat: `${fmt(topRent.income)} 金币` },
    { title: '文化状元', winner: topQuiz.correct > 0 ? topQuiz.name : '暂无', stat: `答对 ${topQuiz.correct} 题` },
    { title: '图鉴达人', winner: (topStamp.stamps?.length || 0) > 0 ? topStamp.name : '暂无', stat: `${topStamp.stamps?.length || 0} / 16 印记` }
  ];

  const cardW = (W - 112 - 28) / 3;
  awards.forEach((a, i) => {
    const x = 56 + i * (cardW + 14);
    roundRect(ctx, x, awardsY, cardW, 122, 14);
    ctx.fillStyle = '#fff9ea';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#d3b273';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#175a51';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(a.title, x + cardW / 2, awardsY + 32);

    ctx.fillStyle = '#b9361c';
    ctx.font = `800 25px ${FONT}`;
    ctx.fillText(a.winner, x + cardW / 2, awardsY + 68);

    ctx.fillStyle = '#6f5534';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(a.stat, x + cardW / 2, awardsY + 100);
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#685032';
  ctx.font = `600 20px ${FONT}`;
  const stampDate = new Date().toLocaleDateString('zh-CN');
  ctx.fillText(`jingchu-arena.cloud.run · 武汉话 3D 荆楚文化经营棋 · ${stampDate}`, W / 2, 1128);

  return canvas;
}

export function exportPoster(s) {
  const canvas = renderPoster(s);
  const filename = `荆楚大亨-第${s.round}轮战报.png`;
  const trigger = href => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
  };
  if (canvas.toBlob) {
    canvas.toBlob(blob => {
      if (!blob) return trigger(canvas.toDataURL('image/png'));
      const url = URL.createObjectURL(blob);
      trigger(url);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'image/png');
  } else {
    trigger(canvas.toDataURL('image/png'));
  }
}
