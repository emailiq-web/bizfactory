import { useEffect, useRef } from "react";

export function GlobeAnalytics() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 400;
    canvas.height = 400;

    let rotation = 0;
    let animId: number;
    let frameCount = 0;
    const particles: { lat: number; lng: number; size: number; speed: number }[] = [];

    for (let i = 0; i < 50; i++) {
      particles.push({
        lat: (Math.random() - 0.5) * Math.PI,
        lng: (Math.random() - 0.5) * Math.PI * 2,
        size: Math.random() * 2 + 1,
        speed: Math.random() * 0.005 + 0.003,
      });
    }

    function animate() {
      if (!ctx || !canvas) return;
      frameCount++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const R = 120;

      // Globe circle
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      grad.addColorStop(0, "rgba(255,255,255,0.03)");
      grad.addColorStop(0.5, "rgba(255,255,255,0.02)");
      grad.addColorStop(1, "rgba(255,255,255,0.01)");
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Grid lines (every other frame)
      if (frameCount % 2 === 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.03)";
        ctx.lineWidth = 0.5;
        for (let i = 0; i < 8; i++) {
          const lat = (i / 8) * Math.PI - Math.PI / 2;
          const y = cy - R * Math.sin(lat);
          const r = R * Math.cos(lat);
          ctx.beginPath();
          ctx.ellipse(cx, y, r, r * 0.3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * Math.PI + rotation;
          ctx.beginPath();
          for (let j = 0; j < 48; j++) {
            const a = (j / 48) * Math.PI * 2;
            const x = cx + R * Math.cos(a) * Math.cos(angle);
            const y = cy + R * Math.sin(a);
            if (j === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        }
      }

      // Particles
      rotation += 0.003;
      particles.forEach((p) => {
        p.lng += p.speed;
        const x = cx + R * Math.cos(p.lat) * Math.sin(p.lng + rotation);
        const y = cy + R * Math.sin(p.lat);
        const z = R * Math.cos(p.lat) * Math.cos(p.lng + rotation);
        if (z > 0) {
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.1})`;
          ctx.fill();
        }
      });

      // Connection lines - rate limited (every 4th frame)
      if (frameCount % 4 === 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.02)";
        ctx.lineWidth = 0.5;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const p1 = particles[i];
            const p2 = particles[j];
            const x1 = cx + R * Math.cos(p1.lat) * Math.sin(p1.lng + rotation);
            const y1 = cy + R * Math.sin(p1.lat);
            const z1 = R * Math.cos(p1.lat) * Math.cos(p1.lng + rotation);
            const x2 = cx + R * Math.cos(p2.lat) * Math.sin(p2.lng + rotation);
            const y2 = cy + R * Math.sin(p2.lat);
            const z2 = R * Math.cos(p2.lat) * Math.cos(p2.lng + rotation);
            if (z1 > 0 && z2 > 0 && Math.hypot(x1 - x2, y1 - y2) < 50) {
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();
            }
          }
        }
      }

      animId = requestAnimationFrame(animate);
    }
    animate();

    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="relative flex items-center justify-center">
      <canvas ref={canvasRef} className="w-[300px] h-[300px] md:w-[400px] md:h-[400px]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center">
          <div className="text-3xl font-heading font-bold text-foreground">$2.4M+</div>
          <div className="text-sm text-foreground/50 mt-1">Revenue Generated</div>
        </div>
      </div>
    </div>
  );
}
