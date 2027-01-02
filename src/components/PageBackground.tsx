import { useEffect, useRef, useState } from 'react';
import { useBackgroundChoice, type AnimatedBackground } from './background';
import { createPainter } from './backgroundPainter';
import styles from './PageBackground.module.scss';
import { useTheme } from './theme';

/** Длинная сторона холста. Он растянут на весь экран, поэтому рисунок мягкий, а телефон не греется */
const CANVAS_SIDE = 420;
const FRAME_MS = 1000 / 30;

/** Анимированный фон, если его выбрали в настройках. */
export function PageBackground() {
  const choice = useBackgroundChoice();
  return choice === 'plain' ? null : <AnimatedLayer key={choice} kind={choice} />;
}

function AnimatedLayer({ kind }: { kind: AnimatedBackground }) {
  const theme = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isFailed, setIsFailed] = useState(false);
  // Браузер может отобрать видеокарту у страницы, а потом вернуть: тогда рисуем заново
  const [restored, setRestored] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paint = createPainter(canvas);
    if (!paint) {
      // Останется обычный фон
      setIsFailed(true);
      return;
    }

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const target = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0 };
    let frame = 0;
    let last = -FRAME_MS;

    const draw = (now: number) => {
      pointer.x += (target.x - pointer.x) * 0.05;
      pointer.y += (target.y - pointer.y) * 0.05;
      const time = calm.matches ? 12 : now / 1000;
      paint({ kind, theme, time, pointer: [pointer.x, pointer.y] });
    };
    // Когда вкладка скрыта, браузер сам не вызывает кадры
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 4) return;
      last = now;
      draw(now);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (calm.matches) draw(0);
      else frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      const scale = CANVAS_SIDE / Math.max(window.innerWidth, window.innerHeight);
      const width = Math.max(1, Math.round(window.innerWidth * scale));
      const height = Math.max(1, Math.round(window.innerHeight * scale));
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      // Новый размер стирает холст
      draw(performance.now());
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      target.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.y = 1 - (event.clientY / window.innerHeight) * 2;
    };
    const lose = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
    };
    const restore = () => setRestored((count) => count + 1);

    resize();
    start();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', follow, { passive: true });
    calm.addEventListener('change', start);
    canvas.addEventListener('webglcontextlost', lose);
    canvas.addEventListener('webglcontextrestored', restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', follow);
      calm.removeEventListener('change', start);
      canvas.removeEventListener('webglcontextlost', lose);
      canvas.removeEventListener('webglcontextrestored', restore);
    };
  }, [kind, theme, restored]);

  if (isFailed) return null;
  return (
    <div className={`${styles.layer} ${styles[kind] ?? ''}`} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
