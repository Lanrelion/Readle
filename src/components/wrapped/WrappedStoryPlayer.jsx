import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Books, Export, Eye, EyeSlash, SpeakerHigh, SpeakerSlash, Square, X } from '@phosphor-icons/react';
import { gsap, prefersReducedMotion } from '../../utils/gsapSetup';
import { createWrappedAudio, getStoredMuted, setStoredMuted } from '../../utils/wrappedAudio';
import { WRAPPED_COPY } from '../../utils/wrappedCopy';
import { wrappedCounters } from '../../utils/wrappedCounters';
import { WRAPPED_MOTION } from '../../utils/wrappedMotion';
import { buildQuoteSlides } from '../../utils/wrappedQuotes';
import { paginateRecapBooks } from '../../utils/wrappedRecap';
import { renderNodeToPngFile, shareOrDownloadFiles } from '../../utils/wrappedShare';
import { getVisibleWrappedSlides } from '../../utils/wrappedSlides';
import { WrappedRecapPage, WrappedStorySlide } from './WrappedStorySlides';

function detectLandscape() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > window.innerHeight;
}

export function WrappedStoryPlayer({ data, onClose }) {
  const slides = useMemo(() => getVisibleWrappedSlides(data), [data]);
  const quoteSlides = useMemo(() => buildQuoteSlides(data?.quotes || []), [data]);
  const recapPages = useMemo(() => paginateRecapBooks(data?.recapBooks || []), [data]);
  const [index, setIndex] = useState(0);
  const [quoteSubIndex, setQuoteSubIndex] = useState(0);
  const [recapSubIndex, setRecapSubIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showTitles, setShowTitles] = useState(true);
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(getStoredMuted);
  const [audioError, setAudioError] = useState(null);
  const audioDebugEnabled = useMemo(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('audiodebug') === '1',
    []
  );
  const [audioDebug, setAudioDebug] = useState(null);
  const [startFired, setStartFired] = useState(false);
  const [isLandscape, setIsLandscape] = useState(detectLandscape);
  const [exportJob, setExportJob] = useState(null); // { format: 'story' | 'square' }
  const [shareError, setShareError] = useState(null);

  const stageRef = useRef(null);
  const viewportRef = useRef(null);
  const exportContainerRef = useRef(null);
  const inkWipeRef = useRef(null);
  const paperWipeRef = useRef(null);
  const shareBtnRef = useRef(null);
  const prevSlideIdRef = useRef(null);
  const slideTlRef = useRef(null);
  const audioRef = useRef(null);
  const sfxTimersRef = useRef([]);
  const directionRef = useRef(1);
  const holdTimerRef = useRef(null);
  const didHoldRef = useRef(false);
  const reduceMotion = prefersReducedMotion();

  const clearSfxTimers = useCallback(() => {
    sfxTimersRef.current.forEach((id) => window.clearTimeout(id));
    sfxTimersRef.current = [];
  }, []);

  const handleClose = useCallback(() => {
    clearSfxTimers();
    audioRef.current?.fadeOutAndClose();
    audioRef.current = null;
    onClose?.();
  }, [clearSfxTimers, onClose]);

  const toggleMute = useCallback(() => {
    setAudioError(null);
    setIsMuted((prev) => {
      const next = !prev;
      setStoredMuted(next);
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleStart = useCallback(() => {
    setStartFired(true);
    setAudioError(null);
    wrappedCounters.record('wrapped_opened');
    if (!audioRef.current) {
      audioRef.current = createWrappedAudio({
        onError: (msg) => setAudioError(msg),
        onDebug: audioDebugEnabled ? (state) => setAudioDebug(state) : undefined,
      });
    }
    audioRef.current.unlockAndStart(isMuted);
    if (audioDebugEnabled) {
      window.__garderWrappedAudio = audioRef.current;
      setAudioDebug(audioRef.current.getDebugState());
    }
    setHasStarted(true);
  }, [audioDebugEnabled, isMuted]);

  useEffect(() => {
    if (!audioDebugEnabled) return undefined;
    const id = window.setInterval(() => {
      if (audioRef.current) {
        setAudioDebug(audioRef.current.getDebugState());
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [audioDebugEnabled]);

  useEffect(() => () => {
    clearSfxTimers();
    audioRef.current?.fadeOutAndClose();
    audioRef.current = null;
  }, [clearSfxTimers]);

  // Pause music bed when tab is hidden, resume when visible
  useEffect(() => {
    const onVisibility = () => {
      audioRef.current?.setHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const safeIndex = Math.min(index, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIndex];
  const isEmptyState = activeSlide?.id === 'empty';
  const isQuotesActive = Boolean(activeSlide?.isQuotesSegment);
  const isRecapActive = activeSlide?.id === 'recap';
  const safeQuoteIndex = Math.min(quoteSubIndex, Math.max(0, quoteSlides.length - 1));
  const safeRecapIndex = Math.min(recapSubIndex, Math.max(0, recapPages.length - 1));
  const isFinalRecapPage = isRecapActive && safeRecapIndex >= recapPages.length - 1;
  const activeQuoteSlide = isQuotesActive ? quoteSlides[safeQuoteIndex] : null;
  const activeRecapPage = isRecapActive ? recapPages[safeRecapIndex] : null;

  // Flush queued anonymous counters on mount and whenever connectivity returns
  useEffect(() => {
    void wrappedCounters.flush();
    const onOnline = () => {
      void wrappedCounters.flush();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Record wrapped_completed once per day when the reader reaches the last slide
  useEffect(() => {
    if (hasStarted && isFinalRecapPage) {
      wrappedCounters.record('wrapped_completed');
    }
  }, [hasStarted, isFinalRecapPage]);

  const variant = isLandscape ? 'landscape' : 'portrait';

  const skipActiveAnimation = useCallback(() => {
    const tl = slideTlRef.current;
    if (tl && tl.progress() < 1) {
      tl.progress(1);
      return true;
    }
    return false;
  }, []);

  const goNextSegment = useCallback(() => {
    directionRef.current = 1;
    setProgress(0);
    setQuoteSubIndex(0);
    setRecapSubIndex(0);
    setIndex((curr) => (curr >= slides.length - 1 ? curr : curr + 1));
  }, [slides.length]);

  const goNext = useCallback((skipFirst = false) => {
    if (skipFirst && skipActiveAnimation()) {
      return;
    }
    directionRef.current = 1;
    if (isQuotesActive && safeQuoteIndex < quoteSlides.length - 1) {
      setProgress(0);
      setQuoteSubIndex((curr) => Math.min(quoteSlides.length - 1, curr + 1));
      return;
    }
    if (isRecapActive && safeRecapIndex < recapPages.length - 1) {
      setProgress(0);
      setRecapSubIndex((curr) => Math.min(recapPages.length - 1, curr + 1));
      return;
    }
    goNextSegment();
  }, [skipActiveAnimation, isQuotesActive, safeQuoteIndex, quoteSlides.length, isRecapActive, safeRecapIndex, recapPages.length, goNextSegment]);

  const goPrev = useCallback(() => {
    directionRef.current = -1;
    if (isQuotesActive && safeQuoteIndex > 0) {
      setProgress(0);
      setQuoteSubIndex((curr) => Math.max(0, curr - 1));
      return;
    }
    if (isRecapActive && safeRecapIndex > 0) {
      setProgress(0);
      setRecapSubIndex((curr) => Math.max(0, curr - 1));
      return;
    }
    setProgress(0);
    setIndex((curr) => {
      const prevIdx = Math.max(0, curr - 1);
      if (slides[prevIdx]?.isQuotesSegment) {
        setQuoteSubIndex(Math.max(0, quoteSlides.length - 1));
      } else {
        setQuoteSubIndex(0);
      }
      if (slides[prevIdx]?.id === 'recap') {
        setRecapSubIndex(Math.max(0, recapPages.length - 1));
      } else {
        setRecapSubIndex(0);
      }
      return prevIdx;
    });
  }, [isQuotesActive, safeQuoteIndex, isRecapActive, safeRecapIndex, slides, quoteSlides.length, recapPages.length]);

  // Lock body scroll & track container aspect ratio for portrait/landscape variant
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const el = viewportRef.current;

    const updateOrientation = () => {
      if (el) {
        setIsLandscape(el.clientWidth > el.clientHeight);
      } else {
        setIsLandscape(detectLandscape());
      }
    };

    updateOrientation();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && el) {
      ro = new ResizeObserver(updateOrientation);
      ro.observe(el);
    }
    window.addEventListener('resize', updateOrientation);

    return () => {
      document.body.style.overflow = '';
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateOrientation);
    };
  }, []);

  // Keyboard navigation: ArrowRight, ArrowLeft, Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (!hasStarted && !isEmptyState) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStart();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext(true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, handleClose, handleStart, hasStarted, isEmptyState]);

  // Lower music volume during quote slides and duck while user holds to pause
  useEffect(() => {
    if (!hasStarted) return;
    audioRef.current?.setContextLevel({ isQuote: isQuotesActive, isPaused });
  }, [hasStarted, isQuotesActive, isPaused]);

  // Auto-advance timer (holds on start screen, final recap frame, empty state, pause, export, or reduced motion)
  // Uses a ref-based elapsed tracker so React StrictMode never double-advances slides.
  const isSharing = Boolean(exportJob);
  const goNextRef = useRef(goNext);
  useEffect(() => {
    goNextRef.current = goNext;
  }, [goNext]);

  useEffect(() => {
    if (!hasStarted || reduceMotion || isPaused || isSharing || isEmptyState || isQuotesActive || isFinalRecapPage || !activeSlide) return undefined;

    const durationMs = WRAPPED_MOTION.story.slideDurationMs;

    let elapsed = 0;
    let lastTime = performance.now();
    let advanced = false;

    const timer = window.setInterval(() => {
      if (advanced) return;
      const now = performance.now();
      elapsed += now - lastTime;
      lastTime = now;
      const ratio = Math.min(1, elapsed / durationMs);
      setProgress(ratio);

      if (ratio >= 1) {
        advanced = true;
        window.clearInterval(timer);
        goNextRef.current(false);
      }
    }, WRAPPED_MOTION.story.tickIntervalMs);

    return () => window.clearInterval(timer);
  }, [hasStarted, activeSlide, safeQuoteIndex, safeRecapIndex, isPaused, isSharing, isEmptyState, isQuotesActive, isFinalRecapPage, reduceMotion]);

  // Execute client-side PNG export from the static offscreen 1080x1920 / 1080x1080 portrait stage
  useEffect(() => {
    if (!exportJob) return undefined;
    let cancelled = false;

    const runExport = async () => {
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (cancelled || !exportContainerRef.current) return;

        const nodes = [...exportContainerRef.current.querySelectorAll('[data-export-frame]')];
        const width = WRAPPED_MOTION.story.canvasWidth;
        const height = exportJob.format === 'square'
          ? WRAPPED_MOTION.story.canvasWidth
          : WRAPPED_MOTION.story.canvasHeight;

        const files = [];
        for (let i = 0; i < nodes.length; i += 1) {
          const node = nodes[i];
          const frameName = node.getAttribute('data-export-name') || `${data.year}-wrapped.png`;
          const file = await renderNodeToPngFile(node, { width, height, fileName: frameName });
          if (cancelled) return;
          files.push(file);
        }

        await shareOrDownloadFiles(files, {
          title: `${data.year} ${WRAPPED_COPY.brand} Wrapped`,
        });
      } catch (err) {
        console.error('[Wrapped] Export failed:', err);
        if (!cancelled) {
          setShareError(WRAPPED_COPY.share.error);
        }
      } finally {
        if (!cancelled) {
          setExportJob(null);
        }
      }
    };

    runExport();
    return () => {
      cancelled = true;
    };
  }, [exportJob, data]);

  const handleShare = (format = 'story') => {
    if (exportJob || isEmptyState || !activeSlide) return;
    setShareError(null);
    wrappedCounters.record(isRecapActive ? 'share_recap' : 'share_slide');
    skipActiveAnimation();
    setExportJob({ format });
  };

  // Unified config-driven slide entrance timeline + Web Audio SFX (no SFX on quote slides)
  useLayoutEffect(() => {
    clearSfxTimers();
    if (!hasStarted) return undefined;
    const stage = stageRef.current;
    if (!stage) return undefined;

    const countEls = [...stage.querySelectorAll('[data-motion="count"]')];
    const audio = audioRef.current;
    const cfg = WRAPPED_MOTION.story;
    const audioCfg = WRAPPED_MOTION.audio;

    // Schedule SFX synced with the same motion config (skipped on quote slides)
    if (audio && !isQuotesActive && !isEmptyState) {
      audio.playPageTurn();

      if (isRecapActive && safeRecapIndex === 0) {
        const id = window.setTimeout(() => audio.playBookmarkClick(), Math.round(cfg.elementEnterDuration * 600));
        sfxTimersRef.current.push(id);
      }

      if (!reduceMotion) {
        const coverCount = Math.min(stage.querySelectorAll('[data-motion="cover"]').length, audioCfg.maxCoverTaps);
        for (let i = 0; i < coverCount; i += 1) {
          const delayMs = Math.round((cfg.elementStagger + i * cfg.coverStagger) * 1000);
          const id = window.setTimeout(() => audio.playCoverTap(i, coverCount), delayMs);
          sfxTimersRef.current.push(id);
        }

        if (countEls.length > 0) {
          const tickSteps = audioCfg.maxCountTicks;
          for (let i = 0; i < tickSteps; i += 1) {
            const ratio = i / tickSteps;
            const delayMs = Math.round((cfg.countUpStartAt + ratio * cfg.countUpDuration * 0.85) * 1000);
            const id = window.setTimeout(() => audio.playCountTick(ratio), delayMs);
            sfxTimersRef.current.push(id);
          }
          const chimeMs = Math.round((cfg.countUpStartAt + cfg.countUpDuration) * 1000);
          const chimeId = window.setTimeout(() => audio.playLandingChime(), chimeMs);
          sfxTimersRef.current.push(chimeId);
        }
      }
    }

    if (reduceMotion) {
      countEls.forEach((el) => {
        el.textContent = String(el.dataset.target ?? el.textContent);
      });
      slideTlRef.current = null;
      prevSlideIdRef.current = activeSlide?.id || null;
      return () => clearSfxTimers();
    }

    const prevId = prevSlideIdRef.current;
    const currId = activeSlide?.id || null;
    const isQuoteToQuote = prevId === 'quotes' && currId === 'quotes';
    const isTypeChange = prevId !== null && prevId !== currId;
    prevSlideIdRef.current = currId;

    const shiftX = directionRef.current * (isQuoteToQuote ? cfg.quoteDriftX : cfg.transitionShiftX);
    const inkEl = inkWipeRef.current;
    const paperEl = paperWipeRef.current;
    const shareEl = shareBtnRef.current;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      slideTlRef.current = tl;

      // 1. Signature ink-and-paper wipe between slide types (transform + opacity only);
      //    crossfade with small drift between quote slides.
      if (isTypeChange && inkEl && paperEl) {
        const enterOrigin = directionRef.current >= 0 ? 'left center' : 'right center';
        const exitOrigin = directionRef.current >= 0 ? 'right center' : 'left center';

        gsap.set([inkEl, paperEl], { opacity: 1, scaleX: 0, transformOrigin: enterOrigin });
        tl.to(inkEl, { scaleX: 1, duration: cfg.inkWipeDuration * 0.48, ease: cfg.inkWipeEase }, 0)
          .to(paperEl, { scaleX: 1, duration: cfg.inkWipeDuration * 0.48, ease: cfg.inkWipeEase }, 0.05)
          .set([inkEl, paperEl], { transformOrigin: exitOrigin }, cfg.inkWipeDuration * 0.55)
          .to(paperEl, { scaleX: 0, duration: cfg.inkWipeDuration * 0.45, ease: cfg.inkWipeEase }, cfg.inkWipeDuration * 0.55)
          .to(inkEl, { scaleX: 0, duration: cfg.inkWipeDuration * 0.45, ease: cfg.inkWipeEase }, cfg.inkWipeDuration * 0.6)
          .set([inkEl, paperEl], { opacity: 0 });
      }

      const contentOffset = isTypeChange ? cfg.inkWipeDuration * 0.35 : 0;

      tl.fromTo(
        stage,
        { opacity: 0, x: shiftX },
        {
          opacity: 1,
          x: 0,
          duration: isQuoteToQuote ? cfg.quoteCrossfadeDuration : cfg.transitionDuration,
          ease: cfg.transitionEase,
        },
        contentOffset
      );

      // Standard element rise
      const riseEls = gsap.utils.toArray('[data-motion="rise"]', stage);
      if (riseEls.length) {
        tl.fromTo(
          riseEls,
          { opacity: 0, y: cfg.elementEnterRiseY },
          {
            opacity: 1,
            y: 0,
            duration: cfg.elementEnterDuration,
            stagger: cfg.elementStagger,
            ease: cfg.elementEase,
          },
          contentOffset
        );
      }

      // 2. Number slide sequential word reveal
      const wordEls = gsap.utils.toArray('[data-motion="word"]', stage);
      if (wordEls.length) {
        tl.fromTo(
          wordEls,
          { opacity: 0, yPercent: 100 },
          {
            opacity: 1,
            yPercent: 0,
            duration: cfg.wordRevealDuration,
            stagger: cfg.wordRevealStagger,
            ease: cfg.wordRevealEase,
          },
          contentOffset + cfg.elementStagger
        );
      }

      // 4. Quotes: masked line-by-line rise
      const quoteLines = gsap.utils.toArray('[data-motion="quote-line"]', stage);
      if (quoteLines.length) {
        tl.fromTo(
          quoteLines,
          { opacity: 0, yPercent: 100 },
          {
            opacity: 1,
            yPercent: 0,
            duration: cfg.quoteLineDuration,
            stagger: cfg.quoteLineStagger,
            ease: cfg.quoteLineEase,
          },
          contentOffset + 0.08
        );
      }

      // 3. Covers deal in with slight rotation, staggered, with soft settle
      const coverEls = gsap.utils.toArray('[data-motion="cover"]', stage);
      let coversEndAt = contentOffset + cfg.elementStagger;
      if (coverEls.length) {
        const isRecap = currId === 'recap';
        tl.fromTo(
          coverEls,
          {
            opacity: 0,
            scale: cfg.coverStartScale,
            y: isRecap ? cfg.recapCoverDropY : cfg.coverStartY,
            rotation: (idx) => (idx % 2 === 0 ? -1 : 1) * (isRecap ? cfg.recapCoverRotate : cfg.coverStartRotate),
          },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            rotation: 0,
            duration: cfg.coverEnterDuration,
            stagger: cfg.coverStagger,
            ease: cfg.coverEase,
          },
          contentOffset + cfg.elementStagger
        );
        coversEndAt = contentOffset + cfg.elementStagger + (coverEls.length - 1) * cfg.coverStagger + cfg.coverEnterDuration;
      }

      // 3b. Recap finale: total drops in last -> card lifts & settles -> Share pulses once
      if (currId === 'recap') {
        const recapTotal = stage.querySelector('[data-motion="recap-total"]');
        const recapCard = stage.querySelector('[data-motion="recap-card"]');
        let t = coversEndAt - 0.12;

        if (recapTotal) {
          tl.fromTo(
            recapTotal,
            { opacity: 0, y: cfg.recapTotalDropY },
            { opacity: 1, y: 0, duration: cfg.recapTotalDuration, ease: cfg.recapTotalEase },
            t
          );
          t += cfg.recapTotalDuration;
        }

        if (recapCard) {
          tl.to(
            recapCard,
            { y: cfg.recapLiftY, duration: cfg.recapLiftDuration, ease: cfg.elementEase },
            t
          ).to(
            recapCard,
            { y: 0, duration: cfg.recapSettleDuration, ease: cfg.elementEase },
            t + cfg.recapLiftDuration
          );
          t += cfg.recapLiftDuration + cfg.recapSettleDuration;
        }

        if (shareEl) {
          tl.to(
            shareEl,
            { scale: cfg.sharePulseScale, duration: cfg.sharePulseDuration, ease: cfg.elementEase },
            t
          ).to(
            shareEl,
            { scale: 1, duration: cfg.sharePulseDuration, ease: cfg.elementEase },
            t + cfg.sharePulseDuration
          );
        }
      }

      // 2b. Odometer count-up with small overshoot and settle
      countEls.forEach((el) => {
        const target = Number(el.dataset.target || 0);
        const counter = { value: 0 };
        el.textContent = '0';
        const overshootTarget = target > 1 ? Math.round(target * cfg.countUpOvershoot) : target;

        tl.to(
          counter,
          {
            value: overshootTarget,
            duration: cfg.countUpDuration,
            ease: cfg.countUpEase,
            onUpdate: () => {
              el.textContent = String(Math.round(counter.value));
            },
          },
          contentOffset + cfg.countUpStartAt
        );
        if (overshootTarget !== target) {
          tl.to(
            counter,
            {
              value: target,
              duration: cfg.countUpSettleDuration,
              ease: cfg.elementEase,
              onUpdate: () => {
                el.textContent = String(Math.round(counter.value));
              },
            },
            contentOffset + cfg.countUpStartAt + cfg.countUpDuration
          );
        }
      });
    }, stageRef);

    return () => {
      clearSfxTimers();
      slideTlRef.current = null;
      ctx.revert();
    };
  }, [hasStarted, activeSlide?.id, safeIndex, safeQuoteIndex, safeRecapIndex, variant, reduceMotion, isQuotesActive, isEmptyState, isRecapActive, clearSfxTimers]);

  useEffect(() => () => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
  }, []);

  const handlePointerDown = (e) => {
    if (!hasStarted || e.target.closest('button')) return;
    didHoldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      setIsPaused(true);
    }, WRAPPED_MOTION.story.holdToPauseMs);
  };

  const handlePointerUp = (e) => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!hasStarted || e.target.closest('button')) return;

    if (didHoldRef.current) {
      setIsPaused(false);
      didHoldRef.current = false;
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < WRAPPED_MOTION.story.tapLeftRatio) {
      goPrev();
    } else {
      goNext(true);
    }
  };

  const handlePointerCancel = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (didHoldRef.current) {
      setIsPaused(false);
      didHoldRef.current = false;
    }
  };

  const { canvasWidth, canvasHeight, safeTop, safeBottom, safeSide } = WRAPPED_MOTION.story;

  const controlButtonBase = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    padding: '0 14px',
    border: '1px solid var(--border)',
    backgroundColor: 'var(--background-secondary)',
    color: 'var(--foreground)',
    fontFamily: 'var(--font-sans)',
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  };

  const sharePrimaryLabel = exportJob?.format === 'story'
    ? WRAPPED_COPY.share.preparing
    : isRecapActive
      ? (recapPages.length > 1
          ? WRAPPED_COPY.share.recapAll(recapPages.length)
          : WRAPPED_COPY.share.recapPrimary)
      : WRAPPED_COPY.share.button;

  const shareSquareLabel = exportJob?.format === 'square'
    ? WRAPPED_COPY.share.preparing
    : recapPages.length > 1
      ? WRAPPED_COPY.share.squareAll(recapPages.length)
      : WRAPPED_COPY.share.square;

  return (
    <div
      ref={viewportRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${data.year} Reading Wrapped`}
      data-wrapped-variant={variant}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        width: '100vw',
        height: '100dvh',
        backgroundColor: 'var(--background)',
        color: 'var(--foreground)',
        fontFamily: 'var(--font-sans)',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'manipulation',
      }}
    >
      {/* Main Story Area (progress bars across top + responsive slide stage) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Top Progress Bars + Brand Lockup */}
        <header
          style={{
            flexShrink: 0,
            padding: isLandscape
              ? '16px clamp(16px, 3vw, 40px) 8px'
              : '16px clamp(12px, 4vw, 28px) 8px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 6, width: '100%' }}>
            {slides.map((slide, idx) => {
              const segmentFill = slide.isQuotesSegment
                ? (safeQuoteIndex + progress) / Math.max(1, quoteSlides.length)
                : slide.id === 'recap' && recapPages.length > 1
                  ? (safeRecapIndex + progress) / recapPages.length
                  : progress;
              const fill =
                idx < safeIndex
                  ? 1
                  : idx === safeIndex
                    ? (reduceMotion || isEmptyState || isFinalRecapPage ? 1 : segmentFill)
                    : 0;
              return (
                <div
                  key={slide.id}
                  style={{
                    flex: 1,
                    height: 3,
                    backgroundColor: 'color-mix(in srgb, var(--foreground) 16%, transparent)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, fill * 100))}%`,
                      height: '100%',
                      backgroundColor: 'var(--color-indigo)',
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Books size={18} weight="light" style={{ color: 'var(--color-indigo)' }} aria-hidden="true" />
              <span
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 20,
                  letterSpacing: '-0.02em',
                  color: 'var(--foreground)',
                }}
              >
                {WRAPPED_COPY.brand}
              </span>
            </div>

            {!isLandscape && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? WRAPPED_COPY.startScreen.soundOff : WRAPPED_COPY.startScreen.soundOn}
                  aria-pressed={!isMuted}
                  style={{
                    ...controlButtonBase,
                    width: 36,
                    height: 36,
                    padding: 0,
                    backgroundColor: 'transparent',
                  }}
                >
                  {isMuted ? <SpeakerSlash size={18} weight="light" /> : <SpeakerHigh size={18} weight="light" />}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close story"
                  style={{
                    ...controlButtonBase,
                    width: 36,
                    height: 36,
                    padding: 0,
                    backgroundColor: 'transparent',
                  }}
                >
                  <X size={18} weight="light" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Fluid Container-Query Stage */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            width: '100%',
            position: 'relative',
            containerType: 'size',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            padding: isLandscape
              ? 'clamp(8px, 2vh, 24px) clamp(16px, 3vw, 48px) clamp(16px, 3vh, 32px)'
              : 'clamp(8px, 1.5vh, 20px) clamp(12px, 4vw, 32px)',
            boxSizing: 'border-box',
          }}
        >
          {/* Signature ink-and-paper wipe overlays (transform + opacity only) */}
          <div
            ref={inkWipeRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--foreground)',
              opacity: 0,
              transform: 'scaleX(0)',
              pointerEvents: 'none',
              zIndex: 15,
            }}
          />
          <div
            ref={paperWipeRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--background-secondary)',
              opacity: 0,
              transform: 'scaleX(0)',
              pointerEvents: 'none',
              zIndex: 16,
            }}
          />
          <div
            ref={stageRef}
            style={{
              width: '100%',
              height: '100%',
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {!hasStarted && !isEmptyState ? (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 'clamp(1.25rem, 3.5cqmin, 2.5rem)',
                  textAlign: 'center',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
                  <Books
                    style={{
                      width: 'clamp(2.25rem, 6cqmin, 4rem)',
                      height: 'clamp(2.25rem, 6cqmin, 4rem)',
                      color: 'var(--color-indigo)',
                    }}
                    weight="light"
                    aria-hidden="true"
                  />
                  <span
                    style={{
                      fontFamily: 'var(--font-serif)',
                      fontSize: 'clamp(2.4rem, 7cqmin, 4.75rem)',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: 'var(--foreground)',
                    }}
                  >
                    {WRAPPED_COPY.brand}
                  </span>
                </div>

                <h1
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 'clamp(2rem, 6.5cqmin, 4.5rem)',
                    fontWeight: 700,
                    lineHeight: 1.05,
                    color: 'var(--foreground)',
                    margin: 0,
                  }}
                >
                  {WRAPPED_COPY.open.headline(data.year)}
                </h1>

                <button
                  type="button"
                  onClick={handleStart}
                  style={{
                    ...controlButtonBase,
                    height: 52,
                    padding: '0 32px',
                    fontSize: 13,
                    fontWeight: 600,
                    border: 'none',
                    backgroundColor: 'var(--color-indigo)',
                    color: 'white',
                  }}
                >
                  {WRAPPED_COPY.startScreen.button}
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={!isMuted}
                  style={{
                    ...controlButtonBase,
                    height: 40,
                    padding: '0 18px',
                    backgroundColor: 'transparent',
                    color: 'var(--foreground)',
                  }}
                >
                  {isMuted ? <SpeakerSlash size={16} weight="light" /> : <SpeakerHigh size={16} weight="light" />}
                  {isMuted ? WRAPPED_COPY.startScreen.soundOff : WRAPPED_COPY.startScreen.soundOn}
                </button>

                <p
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'clamp(0.72rem, 1.8cqmin, 0.88rem)',
                    lineHeight: 1.45,
                    color: 'var(--foreground-tertiary)',
                    maxWidth: '38ch',
                    margin: '0 auto',
                  }}
                >
                  {WRAPPED_COPY.startScreen.privacy}
                </p>
              </div>
            ) : (
              <WrappedStorySlide
                slide={activeSlide}
                data={data}
                showTitles={showTitles}
                quoteSlide={activeQuoteSlide}
                recapPage={activeRecapPage}
                onSkipQuotes={goNextSegment}
                hideControls
                variant={variant}
                fluid
                isPaused={isPaused}
                reduceMotion={reduceMotion}
                frozen={false}
              />
            )}
          </div>
        </div>
      </div>

      {/* Adaptive Controls Bar: Side Column on Landscape, Bottom Bar on Portrait */}
      <aside
        data-wrapped-controls={variant}
        style={
          isLandscape
            ? {
                width: 'clamp(168px, 15vw, 224px)',
                flexShrink: 0,
                borderLeft: '1px solid var(--border)',
                backgroundColor: 'var(--background-secondary)',
                padding: '20px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'stretch',
                gap: 12,
                boxSizing: 'border-box',
              }
            : {
                flexShrink: 0,
                borderTop: '1px solid var(--border)',
                backgroundColor: 'var(--background-secondary)',
                padding: '10px clamp(12px, 4vw, 24px) max(12px, env(safe-area-inset-bottom))',
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxSizing: 'border-box',
              }
        }
      >
        {isLandscape && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close story"
              style={{
                ...controlButtonBase,
                width: '100%',
                backgroundColor: 'var(--background)',
              }}
            >
              <X size={16} weight="light" />
              Close
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={!isMuted}
              style={{
                ...controlButtonBase,
                width: '100%',
                backgroundColor: 'var(--background)',
                color: 'var(--foreground-secondary)',
              }}
            >
              {isMuted ? <SpeakerSlash size={16} weight="light" /> : <SpeakerHigh size={16} weight="light" />}
              {isMuted ? WRAPPED_COPY.startScreen.soundOff : WRAPPED_COPY.startScreen.soundOn}
            </button>

            {!isEmptyState && (
              <button
                type="button"
                onClick={() => setShowTitles((v) => !v)}
                aria-pressed={!showTitles}
                style={{
                  ...controlButtonBase,
                  width: '100%',
                  backgroundColor: 'var(--background)',
                  color: 'var(--foreground-secondary)',
                }}
              >
                {showTitles ? <EyeSlash size={16} weight="light" /> : <Eye size={16} weight="light" />}
                {showTitles ? WRAPPED_COPY.hideTitles : WRAPPED_COPY.showTitles}
              </button>
            )}
          </div>
        )}

        {!isEmptyState && activeSlide && (
          <div
            style={{
              display: 'flex',
              flexDirection: isLandscape ? 'column' : 'row',
              flexWrap: isLandscape ? 'nowrap' : 'wrap',
              alignItems: isLandscape ? 'stretch' : 'center',
              justifyContent: 'center',
              gap: 8,
              width: isLandscape ? '100%' : 'auto',
            }}
          >
            {audioError && (
              <span
                role="alert"
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: 11,
                  color: 'var(--color-clay)',
                  textAlign: 'center',
                }}
              >
                {audioError}
              </span>
            )}

            {shareError && (
              <span
                role="alert"
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: 11,
                  color: 'var(--color-clay)',
                  textAlign: 'center',
                }}
              >
                {shareError}
              </span>
            )}

            {!isLandscape && (
              <button
                type="button"
                onClick={() => setShowTitles((v) => !v)}
                aria-pressed={!showTitles}
                style={{
                  ...controlButtonBase,
                  height: 36,
                  padding: '0 10px',
                  fontSize: 11,
                  backgroundColor: 'var(--background)',
                  color: 'var(--foreground-secondary)',
                }}
              >
                {showTitles ? <EyeSlash size={15} weight="light" /> : <Eye size={15} weight="light" />}
                {showTitles ? WRAPPED_COPY.hideTitles : WRAPPED_COPY.showTitles}
              </button>
            )}

            {isQuotesActive && (
              <button
                type="button"
                onClick={goNextSegment}
                style={{
                  ...controlButtonBase,
                  height: isLandscape ? 40 : 36,
                  padding: isLandscape ? '0 14px' : '0 10px',
                  fontSize: isLandscape ? 12 : 11,
                  backgroundColor: 'var(--background)',
                  color: 'var(--foreground-secondary)',
                }}
              >
                {WRAPPED_COPY.skipQuotes}
              </button>
            )}

            <button
              ref={shareBtnRef}
              type="button"
              disabled={isSharing}
              onClick={() => handleShare('story')}
              style={{
                ...controlButtonBase,
                height: isLandscape ? (isRecapActive ? 44 : 40) : 36,
                padding: isLandscape ? '0 14px' : '0 14px',
                fontSize: isLandscape ? 12 : 11,
                border: isRecapActive ? 'none' : '1px solid var(--border)',
                backgroundColor: isRecapActive ? 'var(--color-indigo)' : 'var(--background)',
                color: isRecapActive ? 'white' : 'var(--foreground)',
                fontWeight: isRecapActive ? 600 : 500,
                cursor: isSharing ? 'wait' : 'pointer',
                opacity: isSharing ? 0.7 : 1,
              }}
            >
              <Export size={15} weight={isRecapActive ? 'regular' : 'light'} />
              {sharePrimaryLabel}
            </button>

            {isRecapActive && (
              <button
                type="button"
                disabled={isSharing}
                onClick={() => handleShare('square')}
                style={{
                  ...controlButtonBase,
                  height: isLandscape ? 40 : 36,
                  padding: isLandscape ? '0 14px' : '0 10px',
                  fontSize: isLandscape ? 12 : 11,
                  backgroundColor: 'var(--background)',
                  cursor: isSharing ? 'wait' : 'pointer',
                  opacity: isSharing ? 0.7 : 1,
                }}
              >
                <Square size={14} weight="light" />
                {shareSquareLabel}
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Optional ?audiodebug=1 readout */}
      {audioDebugEnabled && (
        <pre
          data-audio-debug
          style={{
            position: 'fixed',
            top: 8,
            left: 8,
            zIndex: 200,
            maxWidth: 'min(92vw, 420px)',
            maxHeight: '42vh',
            overflow: 'auto',
            margin: 0,
            padding: '8px 10px',
            backgroundColor: 'rgba(15, 15, 15, 0.88)',
            color: '#e6f4ea',
            fontFamily: 'monospace',
            fontSize: 10,
            lineHeight: 1.35,
            border: '1px solid #4a5a73',
            pointerEvents: 'auto',
            userSelect: 'text',
            WebkitUserSelect: 'text',
            whiteSpace: 'pre-wrap',
          }}
        >
          {JSON.stringify(
            {
              startFired,
              isMuted,
              storedMuted: getStoredMuted(),
              ...(audioDebug || {}),
            },
            null,
            2
          )}
        </pre>
      )}

      {/* Offscreen static export stage: unchanged 1080x1920 & 1080x1080 portrait variant, no chrome */}
      {exportJob && activeSlide && (
        <div
          ref={exportContainerRef}
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-10000px',
            top: 0,
            pointerEvents: 'none',
            zIndex: -1,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          {isRecapActive ? (
            recapPages.map((page) => {
              const isSquare = exportJob.format === 'square';
              const width = canvasWidth;
              const height = isSquare ? canvasWidth : canvasHeight;
              const suffix = recapPages.length > 1 ? `-p${page.pageIndex + 1}` : '';
              const ratioSuffix = isSquare ? '-square' : '';
              const fileName = `garder-wrapped-${data.year}-recap${suffix}${ratioSuffix}.png`;

              return (
                <div
                  key={page.pageIndex}
                  data-export-frame
                  data-export-name={fileName}
                  style={{
                    width,
                    height,
                    backgroundColor: 'var(--background)',
                    color: 'var(--foreground)',
                    fontFamily: 'var(--font-sans)',
                    paddingTop: isSquare ? 48 : safeTop,
                    paddingBottom: isSquare ? 48 : safeBottom,
                    paddingLeft: isSquare ? 48 : safeSide,
                    paddingRight: isSquare ? 48 : safeSide,
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <WrappedRecapPage data={data} page={page} showTitles={showTitles} variant="portrait" fluid={false} />
                </div>
              );
            })
          ) : (
            <div
              data-export-frame
              data-export-name={`garder-wrapped-${data.year}-${activeSlide.id}${isQuotesActive ? `-${safeQuoteIndex + 1}` : ''}.png`}
              style={{
                width: canvasWidth,
                height: canvasHeight,
                backgroundColor: 'var(--background)',
                color: 'var(--foreground)',
                fontFamily: 'var(--font-sans)',
                paddingTop: safeTop,
                paddingBottom: safeBottom,
                paddingLeft: safeSide,
                paddingRight: safeSide,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                overflow: 'hidden',
              }}
            >
              <WrappedStorySlide
                slide={activeSlide}
                data={data}
                showTitles={showTitles}
                quoteSlide={activeQuoteSlide}
                recapPage={activeRecapPage}
                hideControls
                variant="portrait"
                fluid={false}
                isPaused
                reduceMotion
                frozen
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
