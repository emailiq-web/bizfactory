import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import "./PaymentSuccessAnimation.css";

export type PaymentSuccessAnimationProps = {
  /** Nom du plan ou du pack acheté. */
  planName: string;
  /** Montant payé, en euros. */
  amount: number;
  /** Moyen de paiement choisi sur la page checkout. */
  paymentMethod: "card" | "paypal" | "crypto";
  /** Référence de la commande / de la clé de licence. */
  reference: string;
  /** Date affichée sur le reçu (format libre). */
  date?: string;
  /** Appelé lorsque l'utilisateur clique sur « Continuer vers ma licence ». */
  onComplete: () => void;
};

const STAGE_W = 1600;
const STAGE_H = 900;
const CX = 910;
const CY = 430;

const SPENT = [3.2, 4.1, 3.6, 5.2, 4.4, 6.1, 5.0, 7.4, 6.2, 5.5, 7.9, 6.8, 8.6, 7.1, 9.4, 8.2, 10.6, 9.1, 8.0, 10.2, 9.6, 11.8, 10.4, 12.6, 11.1, 9.8, 12.9, 11.7, 13.4, 12.2, 13.9];
const RECEIVED = [1.4, 1.6, 1.5, 2.2, 2.0, 2.6, 2.3, 3.0, 2.7, 2.4, 3.4, 3.1, 3.6, 3.2, 4.1, 3.8, 4.4, 4.0, 3.7, 4.6, 4.3, 5.0, 4.7, 5.4, 5.0, 4.6, 5.6, 5.2, 5.9, 5.5, 6.1];

const CHART_L = 46;
const CHART_R = 6;
const CHART_T = 8;
const CHART_B = 30;
const CHART_W = 932;
const CHART_H = 206;
const CHART_PW = CHART_W - CHART_L - CHART_R;
const CHART_PH = CHART_H - CHART_T - CHART_B;
const Y_MAX = 16;

const chartX = (i: number) => CHART_L + (CHART_PW * i) / 30;
const chartY = (v: number) => CHART_T + CHART_PH * (1 - v / Y_MAX);

function smoothPath(points: Array<[number, number]>): string {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    d +=
      `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ` +
      `${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ` +
      `${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const SPENT_POINTS = SPENT.map((v, i): [number, number] => [chartX(i), chartY(v)]);
const RECEIVED_POINTS = RECEIVED.map((v, i): [number, number] => [chartX(i), chartY(v)]);
const SPENT_PATH = smoothPath(SPENT_POINTS);
const RECEIVED_PATH = smoothPath(RECEIVED_POINTS);
const SPENT_AREA = `${SPENT_PATH}L${chartX(30)} ${chartY(0)}L${chartX(0)} ${chartY(0)}Z`;

const TEAR_CLIP = (() => {
  const points = ["0 0"];
  for (let k = 0; k < 25; k++) {
    points.push(`${16 * k + 8}px 12px`);
    points.push(`${16 * k + 16}px 0`);
  }
  return `polygon(${points.join(",")})`;
})();

const euro = (value: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(value);

const methodLabel: Record<PaymentSuccessAnimationProps["paymentMethod"], string> = {
  card: "Carte bancaire",
  paypal: "PayPal",
  crypto: "Crypto",
};

type CSSVars = CSSProperties & { "--d"?: string };
const delay = (value: string) => ({ "--d": value } as CSSVars);

/** Classes appliquées instantanément quand l'utilisateur préfère réduire les animations. */
const REDUCED_CLASSES = [
  "s-click", "s-ring", "s-tilt", "s-morph", "s-paper", "s-rows",
  "s-check", "s-msg", "s-stamp", "s-impact", "s-done", "reduced",
];

/** Timeline unique, partagée entre le montage et le bouton « Revoir ». */
const TIMELINE: Array<[number, string]> = [
  [60, "s-click"],
  [700, "s-ring"],
  [2400, "s-tilt"],
  [3150, "s-morph"],
  [4350, "s-paper"],
  [4450, "s-rows"],
  [6650, "s-check"],
  [7500, "s-msg"],
  [8200, "s-stamp"],
  [8490, "s-impact"],
  [9700, "s-done"],
];

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Graphe d'arrière-plan, rendu en JSX (aucune injection HTML). */
function ActivityChart() {
  return (
    <svg id="psa-act" width="932" height="206" viewBox="0 0 932 206" aria-hidden="true">
      <defs>
        <linearGradient id="psa-ag" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f8cff" stopOpacity=".34" />
          <stop offset="1" stopColor="#4f8cff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 4, 8, 12, 16].map((v) => (
        <g key={`y-${v}`}>
          <line x1={CHART_L} x2={CHART_W - CHART_R} y1={chartY(v)} y2={chartY(v)} stroke="rgba(150,180,255,.12)" />
          <text x={CHART_L - 10} y={chartY(v) + 4} textAnchor="end" fontFamily="DM Mono, monospace" fontSize="11" fill="#6a7594">
            {v ? `${v}k€` : "0€"}
          </text>
        </g>
      ))}
      {[0, 5, 10, 15, 20, 25, 30].map((i) => (
        <text key={`x-${i}`} x={chartX(i)} y={CHART_H - 8} textAnchor="middle" fontFamily="DM Sans, sans-serif" fontSize="11" fill="#6a7594">
          J{i + 1}
        </text>
      ))}
      <path d={SPENT_AREA} fill="url(#psa-ag)" />
      <path d={RECEIVED_PATH} fill="none" stroke="#c4cbe0" strokeWidth="2" strokeOpacity=".7" />
      <path d={SPENT_PATH} fill="none" stroke="#6ea2ff" strokeWidth="2.5" />
      <circle cx={chartX(30)} cy={chartY(13.9)} r="5" fill="#dbe8ff" stroke="#4f8cff" strokeWidth="2" />
    </svg>
  );
}

function Tick() {
  return (
    <i className="tick">
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2.5 6.4 5 8.8 9.6 3.6" />
      </svg>
    </i>
  );
}

type GatherParticle = {
  kind: "g";
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  life: number;
  age: number;
  sw: number;
  r: number;
  sprite: HTMLCanvasElement;
};
type DotParticle = {
  kind: "b";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  r: number;
  sprite: HTMLCanvasElement;
};
type ConfettiParticle = Omit<DotParticle, "kind"> & {
  kind: "c";
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
};
type Particle = GatherParticle | DotParticle | ConfettiParticle;

/** Portée TypeScript du canvas de particules (guardée pour jsdom / navigateurs sans 2D). */
function createParticleEngine(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let resolution = 1;
  let parts: Particle[] = [];
  let gathering = false;
  let accumulator = 0;
  let last = 0;
  let raf = 0;

  const sprite = (rgb: string): HTMLCanvasElement => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, `rgba(${rgb},1)`);
      gradient.addColorStop(0.22, `rgba(${rgb},.6)`);
      gradient.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gradient;
      g.fillRect(0, 0, 64, 64);
    }
    return c;
  };

  const sprites = {
    blue: sprite("120,172,255"),
    white: sprite("238,244,255"),
    emerald: sprite("48,232,168"),
    silver: sprite("196,203,224"),
  };
  const colors = ["#1fdb9c", "#eef4ff", "#6ea2ff", "#c4cbe0"];
  const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  const edgePoint = (perimeter: number, width: number, height: number) => {
    let t = Math.random() * perimeter;
    let x: number;
    let y: number;
    let nx: number;
    let ny: number;
    if (t < width) {
      x = -width / 2 + t;
      y = -height / 2;
      nx = 0;
      ny = -1;
    } else if ((t -= width) < height) {
      x = width / 2;
      y = -height / 2 + t;
      nx = 1;
      ny = 0;
    } else if ((t -= height) < width) {
      x = width / 2 - t;
      y = height / 2;
      nx = 0;
      ny = 1;
    } else {
      t -= width;
      x = -width / 2;
      y = height / 2 - t;
      nx = -1;
      ny = 0;
    }
    return { x, y, nx, ny };
  };

  const spawnGather = () => {
    const { x, y, nx, ny } = edgePoint(2 * (480 + 300), 480, 300);
    const offset = Math.random() * 38;
    parts.push({
      kind: "g",
      x0: CX + x + nx * offset,
      y0: CY + y + ny * offset,
      tx: CX + (Math.random() - 0.5) * 12,
      ty: CY + (Math.random() - 0.5) * 12,
      life: 1000 + Math.random() * 500,
      age: 0,
      sw: (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 34),
      r: 5 + Math.random() * 6,
      sprite: Math.random() < 0.62 ? sprites.blue : sprites.white,
    });
  };

  const burst = () => {
    for (let i = 0; i < 150; i++) {
      const { x, y, nx, ny } = edgePoint(2 * (400 + 500), 400, 500);
      const speed = 90 + Math.random() * 250;
      const base = {
        x: CX + x + nx * 6,
        y: CY + y + ny * 6,
        vx: nx * speed + (Math.random() - 0.5) * 70,
        vy: ny * speed - 50 - Math.random() * 90,
        life: 1700 + Math.random() * 1400,
        age: 0,
        r: 4 + Math.random() * 7,
        sprite: [sprites.emerald, sprites.white, sprites.blue, sprites.silver][i % 4],
      };
      if (Math.random() < 0.4) {
        parts.push({
          ...base,
          kind: "c",
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 3,
          color: colors[i % colors.length],
          angle: Math.random() * 6.28,
          spin: (Math.random() - 0.5) * 8,
        });
      } else {
        parts.push({ ...base, kind: "b" });
      }
    }
    kick();
  };

  const gatherPosition = (q: GatherParticle, progress: number) => {
    const e = ease(Math.max(0, Math.min(1, progress)));
    const dx = q.tx - q.x0;
    const dy = q.ty - q.y0;
    const length = Math.sqrt(dx * dx + dy * dy) || 1;
    const offset = q.sw * Math.sin(Math.PI * e);
    return [q.x0 + dx * e + (-dy / length) * offset, q.y0 + dy * e + (dx / length) * offset];
  };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (gathering) {
      accumulator += dt * 100;
      while (accumulator >= 1) {
        spawnGather();
        accumulator--;
      }
    }
    ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    ctx.globalCompositeOperation = "lighter";

    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.age += dt * 1000;
      const p = q.age / q.life;
      if (p >= 1) {
        parts.splice(i, 1);
        continue;
      }
      if (q.kind === "g") {
        const fade = Math.min(1, p / 0.15) * Math.min(1, (1 - p) / 0.18);
        for (let j = 0; j < 4; j++) {
          const pp = p - j * 0.035;
          if (pp < 0) break;
          const [gx, gy] = gatherPosition(q, pp);
          ctx.globalAlpha = fade * (j ? 0.5 / j : 1);
          const rr = q.r * (1 - j * 0.18);
          ctx.drawImage(q.sprite, gx - rr, gy - rr, rr * 2, rr * 2);
        }
      } else {
        q.vx *= Math.pow(0.3, dt);
        q.vy = q.vy * Math.pow(0.3, dt) + 150 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        const alpha = Math.min(1, q.age / 120) * (1 - p * p);
        if (q.kind === "b") {
          ctx.globalAlpha = alpha;
          ctx.drawImage(q.sprite, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
        } else {
          q.angle += q.spin * dt;
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = alpha * 0.9;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.angle);
          ctx.scale(1, Math.abs(Math.cos(q.angle * 1.3)) * 0.8 + 0.2);
          ctx.fillStyle = q.color;
          ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
          ctx.restore();
          ctx.globalCompositeOperation = "lighter";
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    raf = parts.length || gathering ? requestAnimationFrame(frame) : 0;
  };

  function kick() {
    if (!raf) {
      last = typeof performance !== "undefined" ? performance.now() : Date.now();
      raf = requestAnimationFrame(frame);
    }
  }

  return {
    setResolution(value: number) {
      resolution = value;
    },
    startGather() {
      gathering = true;
      kick();
    },
    stopGather() {
      gathering = false;
    },
    burst,
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      parts = [];
      gathering = false;
      raf = 0;
    },
  };
}

export function PaymentSuccessAnimation({
  planName,
  amount,
  paymentMethod,
  reference,
  date,
  onComplete,
}: PaymentSuccessAnimationProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const replayTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => () => replayTimersRef.current.forEach(clearTimeout), []);

  const formattedAmount = useMemo(() => euro(amount), [amount]);
  const method = methodLabel[paymentMethod] ?? "Carte bancaire";
  const displayDate = date ?? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
  const shortDate = displayDate.toUpperCase();
  const cardEnding = reference.replace(/[^0-9A-Za-z]/g, "").slice(-4) || "0000";

  useEffect(() => {
    const stage = stageRef.current;
    const fitEl = fitRef.current;
    const canvas = canvasRef.current;
    if (!stage || !fitEl) return;

    const engine = canvas ? createParticleEngine(canvas) : null;
    let resolution = 1;

    const fit = () => {
      const width = fitEl.clientWidth;
      let height = fitEl.clientHeight;
      if (!width || !height) return;
      if (height < 240) {
        height = Math.round((width * 9) / 16);
        fitEl.style.height = `${height}px`;
      }
      let scale: number;
      let x: number;
      let y: number;
      if (width / height >= 1.15) {
        scale = Math.min(width / STAGE_W, height / STAGE_H);
        x = (width - STAGE_W * scale) / 2;
        y = (height - STAGE_H * scale) / 2;
      } else {
        scale = Math.min(width / 700, height / 800);
        x = width / 2 - CX * scale;
        y = height / 2 - 440 * scale;
      }
      stage.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      const next = Math.min(2, Math.max(1, scale * (window.devicePixelRatio || 1)));
      if (canvas && (next !== resolution || canvas.width !== Math.round(STAGE_W * next))) {
        resolution = next;
        canvas.width = Math.round(STAGE_W * next);
        canvas.height = Math.round(STAGE_H * next);
        engine?.setResolution(next);
      }
    };

    // Le redimensionnement reste observé dans TOUS les cas (y compris reduced-motion).
    let disconnectResize: () => void;
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(fit);
      observer.observe(fitEl);
      fit();
      disconnectResize = () => observer.disconnect();
    } else {
      window.addEventListener("resize", fit);
      fit();
      disconnectResize = () => window.removeEventListener("resize", fit);
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(setTimeout(fn, ms));
    };

    if (prefersReducedMotion()) {
      REDUCED_CLASSES.forEach((name) => stage.classList.add(name));
      setDone(true);
    } else {
      TIMELINE.forEach(([ms, name]) => {
        at(ms, () => {
          stage.classList.add(name);
          if (name === "s-ring") engine?.startGather();
          if (name === "s-tilt") engine?.stopGather();
          if (name === "s-impact") engine?.burst();
          if (name === "s-done") setDone(true);
        });
      });
    }

    return () => {
      timers.forEach(clearTimeout);
      disconnectResize();
      engine?.destroy();
    };
  }, []);

  const replay = () => {
    const stage = stageRef.current;
    if (!stage) return;
    replayTimersRef.current.forEach(clearTimeout);
    replayTimersRef.current = [];
    const later = (ms: number, fn: () => void) => {
      replayTimersRef.current.push(setTimeout(fn, ms));
    };
    stage.className = "stage reset";
    void stage.offsetWidth;
    stage.className = "stage";
    setDone(false);
    later(200, () => {
      const target = stageRef.current;
      if (!target) return;
      if (prefersReducedMotion()) {
        REDUCED_CLASSES.forEach((name) => target.classList.add(name));
        setDone(true);
        return;
      }
      TIMELINE.forEach(([ms, name]) => {
        later(ms, () => {
          target.classList.add(name);
          if (name === "s-done") setDone(true);
        });
      });
    });
  };

  return (
    <div className="psa-root" ref={rootRef} role="dialog" aria-modal="true" aria-label="Paiement réussi">
      <h2 className="sr">Paiement réussi pour le plan {planName}, {formattedAmount}, référence {reference}</h2>

      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
        <defs>
          <filter id="psa-rough" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
          </filter>
          <symbol id="psa-i-dash" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></symbol>
          <symbol id="psa-i-tx" viewBox="0 0 24 24"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></symbol>
          <symbol id="psa-i-card" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></symbol>
          <symbol id="psa-i-pay" viewBox="0 0 24 24"><path d="M4 12 20 4l-6 16-3-6.5L4 12z" /></symbol>
          <symbol id="psa-i-chart" viewBox="0 0 24 24"><path d="M5 20v-8M12 20V5M19 20v-5" /></symbol>
          <symbol id="psa-i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" /></symbol>
          <symbol id="psa-i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></symbol>
          <symbol id="psa-i-bell" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2zM10 21h4" /></symbol>
          <symbol id="psa-i-nfc" viewBox="0 0 24 24"><path d="M8 8.5a5 5 0 0 1 0 7M11.5 6a8.5 8.5 0 0 1 0 12M15 3.5a12 12 0 0 1 0 17" /></symbol>
          <symbol id="psa-i-replay" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></symbol>
        </defs>
      </svg>

      <div className="fit" id="psa-fit" ref={fitRef}>
        <div className="stage" id="psa-stage" ref={stageRef}>
          <div className="bg" aria-hidden="true">
            <aside className="side">
              <div className="brand"><span className="mark" />bizfactory</div>
              <div className="nav on"><svg className="i"><use href="#psa-i-dash" /></svg>Tableau de bord</div>
              <div className="nav"><svg className="i"><use href="#psa-i-tx" /></svg>Transactions</div>
              <div className="nav"><svg className="i"><use href="#psa-i-card" /></svg>Cartes</div>
              <div className="nav"><svg className="i"><use href="#psa-i-pay" /></svg>Paiements</div>
              <div className="nav"><svg className="i"><use href="#psa-i-chart" /></svg>Analytics</div>
              <div className="nav"><svg className="i"><use href="#psa-i-gear" /></svg>Paramètres</div>
              <div className="plan"><b>{planName}</b><span>Renouvelé le {displayDate}</span></div>
            </aside>
            <header className="top">
              <div className="ttl"><h1>Tableau de bord</h1><span>{displayDate}</span></div>
              <div className="tools">
                <span className="ib"><svg className="i"><use href="#psa-i-search" /></svg></span>
                <span className="ib"><svg className="i"><use href="#psa-i-bell" /></svg><i className="dot" /></span>
                <span className="user"><i className="av">BF</i>BizFactory</span>
              </div>
            </header>
            <div className="grid">
              <section className="panel" style={{ gridColumn: 1, gridRow: 1 }}>
                <span className="lab">Solde total</span>
                <div className="big">{euro(84520)}</div>
                <span className="chip">+4,2 % vs mois dernier</span>
                <svg className="spark" viewBox="0 0 170 70" fill="none" aria-hidden="true">
                  <defs><linearGradient id="psa-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4f8cff" stopOpacity=".4" /><stop offset="1" stopColor="#4f8cff" stopOpacity="0" /></linearGradient></defs>
                  <path d="M0 56 C16 52 24 38 44 42 S72 54 94 34 S132 14 170 8 V70 H0Z" fill="url(#psa-sg)" />
                  <path d="M0 56 C16 52 24 38 44 42 S72 54 94 34 S132 14 170 8" stroke="#8bb6ff" strokeWidth="2" />
                  <circle cx="170" cy="8" r="3.5" fill="#cfe0ff" />
                </svg>
              </section>
              <section className="panel" style={{ gridColumn: 2, gridRow: 1 }}>
                <span className="lab">Ce mois-ci</span>
                <div className="big">{euro(32480)}</div>
                <div className="bar"><i /></div>
                <span className="sub">72 % du budget mensuel</span>
              </section>
              <section className="panel cards" style={{ gridColumn: 3, gridRow: "1 / 3" }}>
                <div className="row"><span className="h">Mes cartes</span><span className="sub">2 actives</span></div>
                <div className="mc v"><div className="t"><i className="chipx" /><span className="vs">BIZ</span></div><div className="n">•••• {cardEnding}</div><div className="b"><span>BIZFACTORY</span><span>ACTIF</span></div></div>
                <div className="mc m"><div className="t"><i className="chipx" /><span className="circ"><i /><i /></span></div><div className="n">•••• {cardEnding}</div><div className="b"><span>BIZFACTORY</span><span>ACTIF</span></div></div>
              </section>
              <section className="panel" style={{ gridColumn: "1 / 3", gridRow: 2 }}>
                <div className="row"><span className="h">Activité des paiements</span>
                  <span className="legend"><span><i />Dépensé</span><span><i className="s" />Reçu</span></span>
                  <span className="seg"><span>Semaine</span><span className="on">Mois</span><span>Année</span></span>
                </div>
                <ActivityChart />
              </section>
              <section className="panel" style={{ gridColumn: "1 / 3", gridRow: 3 }}>
                <div className="row"><span className="h">Transactions récentes</span><span className="sub">Tout voir</span></div>
                <div className="txs">
                  <div className="tx"><i className="ico">C</i><span><b>Commande</b><small>Boutique</small></span><span className="m">Aujourd'hui</span><span className="m">Carte</span><span className="a">+{euro(486)}</span></div>
                  <div className="tx"><i className="ico">A</i><span><b>Abonnement</b><small>Logiciel</small></span><span className="m">Aujourd'hui</span><span className="m">PayPal</span><span className="a">+{euro(1849)}</span></div>
                  <div className="tx"><i className="ico">P</i><span><b>Pack</b><small>Produits</small></span><span className="m">Hier</span><span className="m">Carte</span><span className="a">+{euro(312)}</span></div>
                  <div className="tx"><i className="ico">S</i><span><b>Service</b><small>Souscription</small></span><span className="m">Récent</span><span className="m">Crypto</span><span className="a">+{euro(119)}</span></div>
                  <div className="tx"><i className="ico">V</i><span><b>Vente</b><small>Revenu</small></span><span className="m">Récent</span><span className="m">Virement</span><span className="a">+{euro(45000)}</span></div>
                </div>
              </section>
              <section className="panel" style={{ gridColumn: 3, gridRow: 3 }}>
                <span className="h">Répartition</span>
                <div className="sp-top"><div className="donut" />
                  <div className="dl">
                    <div><span><i style={{ background: "#4f8cff" }} />Boutique</span><b>{euro(12600)}</b></div>
                    <div><span><i style={{ background: "#8bb6ff" }} />Abonnements</span><b>{euro(8490)}</b></div>
                    <div><span><i style={{ background: "#c4cbe0" }} />Packs</span><b>{euro(8240)}</b></div>
                    <div><span><i style={{ background: "#5e6a8c" }} />Autres</span><b>{euro(3150)}</b></div>
                  </div>
                </div>
                <div className="sp-foot"><span className="sub">Moyenne journalière<b>{euro(1048)}</b></span><span className="sub" style={{ textAlign: "right" }}>Transactions<b>64</b></span></div>
              </section>
            </div>
          </div>

          <div className="scrim" />
          <div className="halo bl" />
          <div className="halo em" />

          <svg className="ring" viewBox="0 0 640 640" aria-hidden="true" fill="none">
            <defs><linearGradient id="psa-rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#bcd5ff" /><stop offset="1" stopColor="#4f8cff" stopOpacity="0" /></linearGradient></defs>
            <circle cx="320" cy="320" r="304" stroke="rgba(130,170,255,.16)" strokeWidth="1.5" />
            <g className="arc"><circle cx="320" cy="320" r="304" stroke="url(#psa-rg)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="520 1390" style={{ filter: "drop-shadow(0 0 8px rgba(110,165,255,.9))" }} /></g>
          </svg>

          <div className="floor" />

          <div className="float">
            <div className="sheet" id="psa-sheet">
              <div className="face card">
                <div className="card-in">
                  <div className="c-top"><div style={{ display: "flex" }}><i className="chipc" /><svg className="i nfc"><use href="#psa-i-nfc" /></svg></div><span className="vs">BIZ</span></div>
                  <div className="c-num">•••• •••• •••• {cardEnding}</div>
                  <div className="c-bot"><div><small>TITULAIRE</small><b>BIZFACTORY</b></div><div style={{ textAlign: "right" }}><small>STATUT</small><b>ACTIF</b></div></div>
                </div>
                <div className="sheen" />
              </div>
              <div className="face paper">
                <div className="paper-in">
                  <div className="rh r" style={delay("0s")}><span className="nm"><i className="mk" />BizFactory</span><span className="tag">REÇU</span></div>
                  <div className="meta r" style={delay(".15s")}><b>Réf. {reference}</b><span>{displayDate}</span></div>
                  <div className="dash r" style={delay(".2s")} />
                  <div className="li r" style={delay(".4s")}><Tick />{planName}<span className="q">×1</span></div>
                  <div className="li r" style={delay(".75s")}><Tick />Sous-total<span className="v">{euro(amount)}</span></div>
                  <div className="li r" style={delay("1.1s")}><Tick />Taxes<span className="v">Incluses</span></div>
                  <div className="li tot r" style={delay("1.45s")}><Tick />Total<span className="v">{euro(amount)}</span></div>
                  <div className="dash r" style={delay("1.8s")} />
                  <div className="pw r" style={delay("1.8s")}><span>Payé avec<b>{method}</b></span><span className="id">RÉF<br />{reference}</span></div>
                  <div className="barcode r" style={delay("2s")} />
                </div>
                <div className="psheen" />
              </div>
              <i className="seam t" /><i className="seam b" />
              <div className="tear" id="psa-tear" style={{ clipPath: TEAR_CLIP }} />
              <i className="impact" />
              <div className="stamp" aria-hidden="true"><b>PAYÉ</b><small>{shortDate}</small></div>
            </div>
          </div>

          <div className="order"><div><small>RÉF. {reference}</small><b>{planName}</b></div><div className="amt">{formattedAmount}</div></div>

          <div className="check" aria-hidden="true"><i className="glow" />
            <svg viewBox="0 0 80 80" fill="none">
              <circle className="ck-f" cx="40" cy="40" r="34" fill="rgba(31,219,156,.14)" />
              <circle className="ck-c" cx="40" cy="40" r="34" stroke="#1fdb9c" strokeWidth="3.5" strokeLinecap="round" transform="rotate(-90 40 40)" />
              <path className="ck-t" d="M25 41 35 51 56 28" stroke="#6af0c4" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="msg" role="status"><b>PAIEMENT RÉUSSI</b><span>{formattedAmount} payés avec {method} · {reference}</span></div>

          <button className="replay" id="psa-replay" type="button" onClick={replay}>
            <svg className="i"><use href="#psa-i-replay" /></svg>Revoir l'animation
          </button>
          <button
            className="psa-continue"
            type="button"
            onClick={onComplete}
            style={{ opacity: done ? 1 : 0, pointerEvents: done ? "auto" : "none" }}
            tabIndex={done ? 0 : -1}
          >
            Continuer vers ma licence
          </button>

          <canvas id="psa-fx" ref={canvasRef} width="1600" height="900" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export default PaymentSuccessAnimation;
