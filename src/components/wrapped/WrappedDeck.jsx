import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { gsap, prefersReducedMotion } from '../../utils/gsapSetup';
import { WRAPPED_MOTION } from '../../utils/wrappedMotion';
import { WrappedCard, WrappedMonthPage } from './WrappedCard';

/**
 * Renders a single- or multi-page Wrapped card set with 400ms crossfade between pages,
 * tap-to-skip to final frame, Replay button, and prefers-reduced-motion support.
 */
export function WrappedDeck({
  data,
  size = 'story',
  showTitles = true,
  url = 'garder-alpha.vercel.app',
  animate = true,
  scale = 1,
}) {
  const continuationMonths = useMemo(
    () => data.months.filter((m) => m.books.length > 4),
    [data]
  );

  const pages = useMemo(() => {
    const list = [{ id: 'main', label: 'Year' }];
    for (const m of continuationMonths) {
      list.push({ id: `month-${m.month}`, label: m.shortName, monthEntry: m });
    }
    return list;
  }, [continuationMonths]);

  const [pageIndex, setPageIndex] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const stageRef = useRef(null);

  useLayoutEffect(() => {
    if (!stageRef.current || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: WRAPPED_MOTION.crossfade.duration,
          ease: WRAPPED_MOTION.crossfade.ease,
        }
      );
    }, stageRef);
    return () => ctx.revert();
  }, [pageIndex]);

  const goToPage = (nextIndex) => {
    if (nextIndex === pageIndex || nextIndex < 0 || nextIndex >= pages.length) return;
    if (prefersReducedMotion() || !stageRef.current) {
      setPageIndex(nextIndex);
      return;
    }
    gsap.to(stageRef.current, {
      opacity: 0,
      duration: WRAPPED_MOTION.crossfade.duration,
      ease: WRAPPED_MOTION.crossfade.ease,
      onComplete: () => setPageIndex(nextIndex),
    });
  };

  const handleReplay = () => {
    setPageIndex(0);
    setReplayKey((k) => k + 1);
  };

  const activePage = pages[pageIndex] || pages[0];
  const rawWidth = 1080;
  const rawHeight = size === 'story' ? 1920 : 1080;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <div
        style={{
          width: rawWidth * scale,
          height: rawHeight * scale,
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <div
          ref={stageRef}
          style={{
            width: rawWidth,
            height: rawHeight,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: 'top left',
            cursor: animate ? 'pointer' : 'default',
          }}
        >
          {activePage.id === 'main' ? (
            <WrappedCard
              data={data}
              size={size}
              showTitles={showTitles}
              url={url}
              animate={animate}
              replayKey={replayKey}
              onComplete={() => {
                if (pages.length > 1) {
                  goToPage(1);
                }
              }}
            />
          ) : (
            <WrappedMonthPage
              year={data.year}
              monthEntry={activePage.monthEntry}
              size={size}
              showTitles={showTitles}
              url={url}
            />
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleReplay}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-foreground-tertiary/30 text-foreground hover:border-indigo cursor-pointer"
        >
          <ArrowCounterClockwise size={14} weight="light" />
          Replay
        </button>

        {pages.length > 1 && pages.map((page, idx) => (
          <button
            key={page.id}
            type="button"
            onClick={() => goToPage(idx)}
            className={`px-3 py-1.5 text-xs border transition cursor-pointer ${
              idx === pageIndex
                ? 'bg-indigo text-white border-indigo'
                : 'border-foreground-tertiary/30 text-foreground-secondary hover:border-indigo'
            }`}
          >
            {page.label}
          </button>
        ))}
      </div>
    </div>
  );
}
