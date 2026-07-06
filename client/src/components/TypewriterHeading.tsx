import { useEffect, useRef, useState } from "react";

interface TypewriterHeadingProps {
  text: string;
  mode?: "fall-in" | "typewriter" | "scramble" | "combined";
  className?: string;
  tag?: "h1" | "h2" | "h3" | "h4" | "span" | "p";
  delay?: number; // ms before starting
  stagger?: number; // ms between characters/words
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*";

function randomGlyph() {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
}

// ── FALL-IN MODE ─────────────────────────────────────────────────────────────
function FallInHeading({
  text,
  className,
  tag: Tag = "h1",
  delay = 0,
  stagger = 80,
}: Omit<TypewriterHeadingProps, "mode">) {
  const words = text.split(" ");
  const [visible, setVisible] = useState<boolean[]>(
    Array(words.length).fill(false)
  );

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    words.forEach((_, i) => {
      timers.push(
        setTimeout(
          () => {
            setVisible((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
          },
          delay + i * stagger
        )
      );
    });
    return () => timers.forEach(clearTimeout);
  }, [text, delay, stagger]);

  return (
    <Tag
      className={className}
      style={{
        perspective: "600px",
        color: "white",
      }}
    >
      {words.map((word, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            marginRight: "0.35em",
            transformStyle: "preserve-3d",
            transform: visible[i]
              ? "translateY(0) rotateX(0deg)"
              : "translateY(-48px) rotateX(-90deg)",
            opacity: visible[i] ? 1 : 0,
            transition: `transform 0.55s cubic-bezier(0.23,1,0.32,1) ${i * 10}ms, opacity 0.45s ease ${i * 10}ms`,
          }}
        >
          {word}
        </span>
      ))}
    </Tag>
  );
}

// ── TYPEWRITER MODE ───────────────────────────────────────────────────────────
function TypewriterText({
  text,
  className,
  tag: Tag = "h1",
  delay = 0,
  stagger = 40,
}: Omit<TypewriterHeadingProps, "mode">) {
  const [displayed, setDisplayed] = useState("");
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    let i = 0;
    const timer = setTimeout(() => {
      const interval = setInterval(() => {
        setDisplayed(text.slice(0, i + 1));
        i++;
        if (i >= text.length) {
          clearInterval(interval);
          setTimeout(() => setShowCursor(false), 2000);
        }
      }, stagger);
      return () => clearInterval(interval);
    }, delay);
    return () => clearTimeout(timer);
  }, [text, delay, stagger]);

  return (
    <Tag className={className}>
      {displayed}
      {showCursor && (
        <span className="cursor-blink" style={{ verticalAlign: "text-bottom" }} />
      )}
    </Tag>
  );
}

// ── SCRAMBLE MODE ─────────────────────────────────────────────────────────────
function ScrambleHeading({
  text,
  className,
  tag: Tag = "h1",
  delay = 0,
}: Omit<TypewriterHeadingProps, "mode">) {
  const [chars, setChars] = useState<string[]>(text.split("").map(() => randomGlyph()));
  const revealed = useRef<boolean[]>(Array(text.length).fill(false));

  useEffect(() => {
    let frameId: number;
    let tick = 0;

    const animate = () => {
      tick++;
      setChars((prev) => {
        const next = [...prev];
        for (let i = 0; i < text.length; i++) {
          if (revealed.current[i]) {
            next[i] = text[i];
            continue;
          }
          // Reveal left to right, faster as we go
          const revealThreshold = delay / 16 + i * 3;
          if (tick > revealThreshold) {
            revealed.current[i] = true;
            next[i] = text[i];
          } else if (text[i] === " ") {
            next[i] = " ";
          } else {
            next[i] = randomGlyph();
          }
        }
        return next;
      });

      if (!revealed.current.every(Boolean)) {
        frameId = requestAnimationFrame(animate);
      }
    };

    const startTimer = setTimeout(() => {
      frameId = requestAnimationFrame(animate);
    }, delay);

    return () => {
      clearTimeout(startTimer);
      cancelAnimationFrame(frameId);
    };
  }, [text, delay]);

  return (
    <Tag className={className}>
      {chars.map((ch, i) => (
        <span
          key={i}
          style={{
            color: revealed.current[i] ? undefined : "rgba(6,248,255,0.5)",
            transition: "color 0.1s ease",
          }}
        >
          {ch}
        </span>
      ))}
    </Tag>
  );
}

// ── COMBINED MODE (scramble → then fall-in) ───────────────────────────────────
function CombinedHeading({
  text,
  className,
  tag: Tag = "h1",
  delay = 0,
  stagger = 80,
}: Omit<TypewriterHeadingProps, "mode">) {
  const words = text.split(" ");
  const [phase, setPhase] = useState<"scramble" | "fall">("scramble");
  const [wordVisible, setWordVisible] = useState<boolean[]>(
    Array(words.length).fill(false)
  );
  const [scrambledWords, setScrambledWords] = useState<string[]>(
    words.map((w) => w.split("").map(() => randomGlyph()).join(""))
  );

  useEffect(() => {
    // Phase 1: scramble for ~800ms then transition
    const scrambleInterval = setInterval(() => {
      setScrambledWords(
        words.map((w) => w.split("").map((c) => (c === " " ? " " : randomGlyph())).join(""))
      );
    }, 60);

    const switchTimer = setTimeout(() => {
      clearInterval(scrambleInterval);
      setPhase("fall");

      // Phase 2: fall in each word
      words.forEach((_, i) => {
        setTimeout(() => {
          setWordVisible((prev) => {
            const next = [...prev];
            next[i] = true;
            return next;
          });
        }, i * stagger);
      });
    }, delay + 800);

    return () => {
      clearInterval(scrambleInterval);
      clearTimeout(switchTimer);
    };
  }, [text]);

  return (
    <Tag
      className={className}
      style={{
        perspective: "600px",
        color: "white",
      }}
    >
      {words.map((word, i) => {
        const displayWord = phase === "scramble" ? scrambledWords[i] : word;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              marginRight: "0.35em",
              transformStyle: "preserve-3d",
              transform:
                phase === "fall"
                  ? wordVisible[i]
                    ? "translateY(0) rotateX(0deg)"
                    : "translateY(-48px) rotateX(-80deg)"
                  : "none",
              opacity: phase === "fall" ? (wordVisible[i] ? 1 : 0) : 0.8,
              transition:
                phase === "fall"
                  ? `transform 0.6s cubic-bezier(0.23,1,0.32,1) ${i * 20}ms, opacity 0.5s ease ${i * 20}ms`
                  : "none",
              color:
                phase === "scramble" ? "rgba(6,248,255,0.7)" : undefined,
            }}
          >
            {displayWord}
          </span>
        );
      })}
    </Tag>
  );
}

// ── MAIN EXPORT ───────────────────────────────────────────────────────────────
export default function TypewriterHeading({
  mode = "fall-in",
  ...props
}: TypewriterHeadingProps) {
  if (mode === "typewriter") return <TypewriterText {...props} />;
  if (mode === "scramble") return <ScrambleHeading {...props} />;
  if (mode === "combined") return <CombinedHeading {...props} />;
  return <FallInHeading {...props} />;
}
