import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cinematicMotion } from '../../lib/designSystem';

export interface TransitionConfig {
  type: 'fade' | 'slide' | 'push' | 'dissolve' | 'morph' | 'depth' | 'split' | 'reveal';
  duration: number;
  ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'circIn' | 'circOut' | 'circInOut' | 'backIn' | 'backOut' | 'backInOut';
  delay?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  depth?: number;
}

export const transitionPresets: Record<string, TransitionConfig> = {
  cinematic: { type: 'depth', duration: 800, ease: 'easeInOut' },
  smooth: { type: 'slide', duration: 400, ease: 'easeOut' },
  snappy: { type: 'push', duration: 250, ease: 'easeOut' },
  epic: { type: 'morph', duration: 1200, ease: 'easeInOut' },
  dissolve: { type: 'dissolve', duration: 600, ease: 'easeOut' },
  split: { type: 'split', duration: 700, ease: 'easeInOut' },
  reveal: { type: 'reveal', duration: 500, ease: 'easeOut' },
};

const getVariants = (config: TransitionConfig, isEntering: boolean) => {
  const { type, duration, ease, direction = 'up', delay = 0, depth = 100 } = config;
  const d = isEntering ? 1 : -1;

  const baseTransition = { duration: duration / 1000, ease, delay: delay / 1000 };

  switch (type) {
    case 'fade':
      return {
        initial: { opacity: 0 },
        enter: { opacity: 1, transition: baseTransition },
        exit: { opacity: 0, transition: baseTransition },
      };

    case 'slide':
      return {
        initial: { opacity: 0, y: d * 50 },
        enter: { opacity: 1, y: 0, transition: baseTransition },
        exit: { opacity: 0, y: -d * 50, transition: baseTransition },
      };

    case 'push':
      return {
        initial: { opacity: 0, x: d * 60 },
        enter: { opacity: 1, x: 0, transition: baseTransition },
        exit: { opacity: 0, x: -d * 60, transition: baseTransition },
      };

    case 'dissolve':
      return {
        initial: { opacity: 0, scale: 0.95, filter: 'blur(10px)' },
        enter: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: baseTransition },
        exit: { opacity: 0, scale: 1.05, filter: 'blur(10px)', transition: baseTransition },
      };

    case 'morph':
      return {
        initial: { opacity: 0, scale: 0.8, rotateX: d * 15, rotateY: d * 10 },
        enter: { opacity: 1, scale: 1, rotateX: 0, rotateY: 0, transition: { ...baseTransition, duration: (duration * 1.2) / 1000 } },
        exit: { opacity: 0, scale: 0.8, rotateX: -d * 15, rotateY: -d * 10, transition: baseTransition },
      };

    case 'depth':
      return {
        initial: { opacity: 0, z: -d * depth, scale: 0.9, filter: 'blur(8px)' },
        enter: { opacity: 1, z: 0, scale: 1, filter: 'blur(0px)', transition: { ...baseTransition, duration: (duration * 1.5) / 1000 } },
        exit: { opacity: 0, z: d * depth, scale: 1.1, filter: 'blur(8px)', transition: baseTransition },
      };

    case 'split':
      return {
        initial: { opacity: 0, clipPath: 'inset(50% 0 50% 0)' },
        enter: { opacity: 1, clipPath: 'inset(0% 0 0% 0)', transition: { ...baseTransition, duration: (duration * 1.3) / 1000 } },
        exit: { opacity: 0, clipPath: 'inset(50% 0 50% 0)', transition: baseTransition },
      };

    case 'reveal':
      return {
        initial: { opacity: 0, height: 0, overflow: 'hidden' },
        enter: { opacity: 1, height: 'auto', overflow: 'visible', transition: { ...baseTransition, duration: (duration * 1.2) / 1000 } },
        exit: { opacity: 0, height: 0, overflow: 'hidden', transition: baseTransition },
      };

    default:
      return {
        initial: { opacity: 0 },
        enter: { opacity: 1, transition: baseTransition },
        exit: { opacity: 0, transition: baseTransition },
      };
  }
};

export interface CinematicTransitionProps {
  children: React.ReactNode;
  config?: string | TransitionConfig;
  key?: string;
  onEnter?: () => void;
  onExit?: () => void;
  mode?: 'wait' | 'popLayout';
}

export const CinematicTransition: React.FC<CinematicTransitionProps> = ({
  children,
  config = 'cinematic',
  key,
  onEnter,
  onExit,
  mode = 'wait',
}) => {
  const resolvedConfig = typeof config === 'string' ? transitionPresets[config] : config;
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    if (key && !hasEntered) {
      setHasEntered(true);
      onEnter?.();
    }
  }, [key, hasEntered, onEnter]);

  const variants = getVariants(resolvedConfig, true);

  return (
    <AnimatePresence mode={mode} onExitComplete={onExit}>
      <motion.div
        key={key}
        initial={variants.initial}
        animate={variants.enter}
        exit={variants.exit}
        style={{ width: '100%' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

export interface PageTransitionProps {
  children: React.ReactNode;
  currentPath: string;
  config?: string | TransitionConfig;
  className?: string;
}

export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  currentPath,
  config = 'cinematic',
  className = '',
}) => {
  return (
    <CinematicTransition key={currentPath} config={config} mode="wait">
      <div className={className}>{children}</div>
    </CinematicTransition>
  );
};

export interface ScrollRevealProps {
  children: React.ReactNode;
  threshold?: number;
  rootMargin?: string;
  triggerOnce?: boolean;
  config?: string | TransitionConfig;
  delay?: number;
  className?: string;
  as?: React.ElementType;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  threshold = 0.1,
  rootMargin = '0px 0px -50px 0px',
  triggerOnce = true,
  config = 'smooth',
  delay = 0,
  className = '',
  as: Component = 'div',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const resolvedConfig = typeof config === 'string' ? transitionPresets[config] : config;

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (triggerOnce && ref.current) {
            observer.unobserve(ref.current);
          }
        } else if (!triggerOnce) {
          setIsVisible(false);
        }
      },
      { threshold, rootMargin }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold, rootMargin, triggerOnce]);

  const variants = getVariants(resolvedConfig, isVisible);

  return (
    <Component
      ref={ref}
      className={className}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
        transition: isVisible
          ? `${resolvedConfig.duration}ms ${resolvedConfig.ease} ${delay}ms`
          : undefined,
      }}
    >
      {children}
    </Component>
  );
};

export interface StaggerContainerProps {
  children: React.ReactNode;
  config?: string | TransitionConfig;
  staggerDelay?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  className?: string;
  as?: React.ElementType;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  config = 'smooth',
  staggerDelay = 40,
  direction = 'up',
  className = '',
  as: Component = 'div',
}) => {
  const resolvedConfig = typeof config === 'string' ? transitionPresets[config] : config;
  const childRefs = useRef<HTMLDivElement[]>([]);
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          const index = childRefs.current.indexOf(entry.target as HTMLDivElement);
          if (index >= 0) {
            setVisibleIndices(prev => new Set([...prev, index]));
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    childRefs.current.forEach(ref => ref && observer.observe(ref));
    return () => observer.disconnect();
  }, []);

  return (
    <Component className={className}>
      {React.Children.map(children, (child, index) => {
        if (!React.isValidElement(child)) return child;

        const isVisible = visibleIndices.has(index);
        const variants = getVariants(resolvedConfig, isVisible);
        const childDelay = index * staggerDelay;

        const childProps = child.props as React.HTMLAttributes<HTMLDivElement>;
        return React.cloneElement(child as React.ReactElement<any>, {
          ref: (el: HTMLDivElement | null) => {
            if (el) childRefs.current[index] = el;
          },
          style: {
            ...(childProps.style || {}),
            opacity: isVisible ? 1 : 0,
            transform: isVisible
              ? 'translateY(0)'
              : `translateY(${variants.initial.y || 0}px)`,
            transition: isVisible
              ? `${resolvedConfig.duration}ms ${resolvedConfig.ease} ${childDelay}ms`
              : undefined,
          } as React.CSSProperties,
        });
      })}
    </Component>
  );
};

export interface ParallaxProps {
  children: React.ReactNode;
  speed?: number;
  direction?: 'vertical' | 'horizontal' | 'both';
  className?: string;
  style?: React.CSSProperties;
}

export const Parallax: React.FC<ParallaxProps> = ({
  children,
  speed = 0.3,
  direction = 'vertical',
  className = '',
  style = {},
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleScroll = () => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const scrollY = window.scrollY;
      const elementTop = rect.top + scrollY;
      const viewportCenter = scrollY + window.innerHeight / 2;
      const distanceFromCenter = viewportCenter - (elementTop + rect.height / 2);

      if (direction === 'vertical' || direction === 'both') {
        setOffset(prev => ({ ...prev, y: distanceFromCenter * speed }));
      }
      if (direction === 'horizontal' || direction === 'both') {
        setOffset(prev => ({ ...prev, x: distanceFromCenter * speed }));
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [speed, direction]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};

export interface MouseParallaxProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const MouseParallax: React.FC<MouseParallaxProps> = ({
  children,
  strength = 20,
  className = '',
  style = {},
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const deltaX = (e.clientX - centerX) / (rect.width / 2);
    const deltaY = (e.clientY - centerY) / (rect.height / 2);
    setOffset({ x: deltaX * strength, y: deltaY * strength });
  }, [strength]);

  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.addEventListener('mousemove', handleMouseMove);
      return () => el.removeEventListener('mousemove', handleMouseMove);
    }
  }, [handleMouseMove]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        transform: `perspective(1000px) rotateY(${offset.x * 0.5}deg) rotateX(${-offset.y * 0.5}deg) translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transformStyle: 'preserve-3d',
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};

export interface MagneticHoverProps {
  children: React.ReactNode;
  strength?: number;
  radius?: number;
  className?: string;
}

export const MagneticHover: React.FC<MagneticHoverProps> = ({
  children,
  strength = 0.3,
  radius = 100,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!ref.current || !isHovering) return;
    const rect = ref.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const deltaX = (e.clientX - centerX) * strength;
    const deltaY = (e.clientY - centerY) * strength;
    const distance = Math.sqrt(deltaX ** 2 + deltaY ** 2);
    if (distance <= radius) {
      setOffset({ x: deltaX, y: deltaY });
    }
  }, [strength, radius, isHovering]);

  const handleMouseLeave = useCallback(() => {
    setOffset({ x: 0, y: 0 });
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => {
        setIsHovering(false);
        handleMouseLeave();
      }}
      onMouseMove={handleMouseMove}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: isHovering ? 'transform 0.1s ease-out' : 'transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1)',
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};

export interface TextRevealProps {
  text: string;
  config?: string | TransitionConfig;
  delay?: number;
  staggerBy?: 'word' | 'char' | 'line';
  className?: string;
  as?: React.ElementType;
}

export const TextReveal: React.FC<TextRevealProps> = ({
  text,
  config = 'smooth',
  delay = 0,
  staggerBy = 'word',
  className = '',
  as: Component = 'p',
}) => {
  const resolvedConfig = typeof config === 'string' ? transitionPresets[config] : config;
  const [isVisible, setIsVisible] = useState(false);

  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const splitText = () => {
    switch (staggerBy) {
      case 'word':
        return text.split(' ').map((word, i) => (
          <span key={i} className="inline-block">{word} </span>
        ));
      case 'char':
        return text.split('').map((char, i) => (
          <span key={i} className="inline-block">{char}</span>
        ));
      case 'line':
        return text.split('\n').map((line, i) => (
          <span key={i} className="block">{line}</span>
        ));
      default:
        return [text];
    }
  };

  const words = splitText();
  const staggerDelay = 40;

  return (
    <Component ref={ref} className={className}>
      {words.map((word, index) => (
        <span
          key={index}
          className="inline-block"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: isVisible
              ? `${resolvedConfig.duration}ms ${resolvedConfig.ease} ${delay + index * staggerDelay}ms`
              : undefined,
            display: 'inline-block',
          } as React.CSSProperties
        }
        >
          {word}
        </span>
      ))}
    </Component>
  );
};

export interface SectionTransitionProps {
  children: React.ReactNode;
  id: string;
  isActive: boolean;
  config?: string | TransitionConfig;
  onTransitionStart?: () => void;
  onTransitionEnd?: () => void;
}

export const SectionTransition: React.FC<SectionTransitionProps> = ({
  children,
  id,
  isActive,
  config = 'cinematic',
  onTransitionStart,
  onTransitionEnd,
}) => {
  const resolvedConfig = typeof config === 'string' ? transitionPresets[config] : config;
  const [hasAnimatedIn, setHasAnimatedIn] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (isActive && !hasAnimatedIn) {
      onTransitionStart?.();
      const timer = setTimeout(() => {
        setHasAnimatedIn(true);
        onTransitionEnd?.();
      }, resolvedConfig.duration);
      return () => clearTimeout(timer);
    } else if (!isActive && hasAnimatedIn) {
      setIsExiting(true);
      setHasAnimatedIn(false);
    }
  }, [isActive, hasAnimatedIn, resolvedConfig.duration, onTransitionStart, onTransitionEnd]);

  const variants = getVariants(resolvedConfig, isActive && !isExiting);

  return (
    <motion.div
      initial={variants.initial}
      animate={isExiting ? variants.exit : variants.enter}
      exit={variants.exit}
      onAnimationComplete={() => {
        if (isExiting) {
          setIsExiting(false);
        }
      }}
      style={{ width: '100%' }}
    >
      {children}
    </motion.div>
  );
}

// Re-export motion for convenience
export { motion };