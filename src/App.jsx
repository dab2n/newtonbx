import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* ---------------------------------------------------------------------- */
/* Config — add new shapes / states / motions / ground types here         */
/* ---------------------------------------------------------------------- */

const SHAPE_TYPES = [
  { id: "oval", label: "Oval Zone" },
  { id: "capsule", label: "Capsule Zone" },
  { id: "ring", label: "Ring Zone" },
  { id: "ghost", label: "Ghost Cue" },
  { id: "footprint", label: "Footprint" },
  { id: "trail", label: "Gradient Trail" },
];

const UI_STATES = [
  { id: "ready", label: "Ready" },
  { id: "active", label: "Active" },
  { id: "correct", label: "Correct" },
  { id: "missed", label: "Missed" },
  { id: "hold", label: "Hold" },
  { id: "complete", label: "Complete" },
];

const MOTION_EFFECTS = [
  { id: "none", label: "None" },
  { id: "pulse", label: "Pulse" },
  { id: "ripple", label: "Ripple" },
  { id: "fill", label: "Fill" },
  { id: "nudge", label: "Nudge" },
  { id: "glow", label: "Glow" },
  { id: "fade", label: "Fade" },
];

const GROUND_TYPES = [
  { id: "stretch", label: "Stretch Type" },
  { id: "step", label: "Step Type" },
  { id: "prediction", label: "Prediction Type" },
];

const FLOOR_MATERIALS = [
  { id: "light", label: "Light floor" },
  { id: "concrete", label: "Gray concrete" },
  { id: "asphalt", label: "Dark asphalt" },
  { id: "gym", label: "Indoor gym floor" },
  { id: "wood", label: "Wood floor" },
];

const DIRECTIONS = ["0deg", "45deg", "90deg", "135deg", "radial"];

const NEWTON_COLORS = ["#FA3030", "#FE6E3C", "#FEC389", "#D1FEFF"];

const VIEW_MODE_INFO = {
  graphic: {
    title: "Graphic Mode",
    description:
      "Top-down, undistorted view for checking shape, color and motion clarity as a design system.",
    question: "Is the ground graphic visually clear as a design system?",
  },
  projection: {
    title: "Projection View",
    description:
      "First-person simulation of a wearable projector looking down at the floor, including blur, brightness loss and perspective.",
    question: "Can the user understand where to step within 1 second?",
  },
};

const GROUND_TYPE_INFO = {
  stretch: "Two stable landing zones for left/right foot alignment, Hold-centric feedback.",
  step: "One clear current step plus a faint preview of the next step, learning-mode style.",
  prediction: "A single, small, low-opacity Ghost Cue hinting at the next step without distraction.",
};

const DEFAULT_STOPS = { c0: 0, c1: 35, c2: 72, c3: 100 };

function buildGradientCss(stops, direction) {
  const entries = [
    { color: NEWTON_COLORS[0], value: stops.c0 },
    { color: NEWTON_COLORS[1], value: stops.c1 },
    { color: NEWTON_COLORS[2], value: stops.c2 },
    { color: NEWTON_COLORS[3], value: stops.c3 },
  ].sort((a, b) => a.value - b.value);

  const stopStr = entries.map((e) => `${e.color} ${e.value}%`).join(", ");

  if (direction === "radial") {
    return `radial-gradient(circle, ${stopStr})`;
  }
  return `linear-gradient(${direction}, ${stopStr})`;
}

function buildStepSequence(count) {
  const steps = [];
  let leg = "L";
  let num = 1;
  for (let i = 0; i < count - 1; i++) {
    steps.push(`${leg}${num}`);
    if (leg === "L") {
      leg = "R";
    } else {
      leg = "L";
      num += 1;
    }
  }
  steps.push("Hold");
  return steps;
}

/* ---------------------------------------------------------------------- */
/* Shape renderer                                                          */
/* ---------------------------------------------------------------------- */

function GroundShape({ shapeType, state, motion, gradient, durationMs, faint, small }) {
  const className = [
    "ground-shape",
    `shape-${shapeType}`,
    `state-${state}`,
    `motion-${motion}`,
    faint ? "ground-shape--faint" : "",
    small ? "ground-shape--small" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const style = { "--motion-duration": `${durationMs}ms`, "--zone-gradient": gradient };

  switch (shapeType) {
    case "ring":
      return (
        <div className={className} style={style}>
          <div className="ring-outer" />
          <div className="ring-inner" />
        </div>
      );
    case "capsule":
      return (
        <div className={className} style={style}>
          <div className="capsule-body" />
        </div>
      );
    case "ghost":
      return (
        <div className={className} style={style}>
          <div className="ghost-body" />
        </div>
      );
    case "footprint":
      return (
        <div className={className} style={style}>
          <svg viewBox="0 0 100 160" className="footprint-svg">
            <ellipse cx="50" cy="110" rx="28" ry="42" className="footprint-heel" />
            <circle cx="32" cy="34" r="11" className="footprint-toe" />
            <circle cx="50" cy="24" r="13" className="footprint-toe" />
            <circle cx="68" cy="32" r="10" className="footprint-toe" />
          </svg>
        </div>
      );
    case "trail":
      return (
        <div className={className} style={style}>
          <div className="trail-dot trail-dot-1" />
          <div className="trail-dot trail-dot-2" />
          <div className="trail-dot trail-dot-3" />
        </div>
      );
    case "oval":
    default:
      return (
        <div className={className} style={style}>
          <div className="oval-body" />
        </div>
      );
  }
}

/* ---------------------------------------------------------------------- */
/* App                                                                      */
/* ---------------------------------------------------------------------- */

export default function App() {
  const [viewMode, setViewMode] = useState("graphic");
  const [shapeType, setShapeType] = useState("oval");
  const [uiState, setUiState] = useState("ready");
  const [motionEffect, setMotionEffect] = useState("pulse");
  const [motionSpeed, setMotionSpeed] = useState(1);
  const [groundType, setGroundType] = useState("step");

  const [stops, setStops] = useState(DEFAULT_STOPS);
  const [direction, setDirection] = useState("90deg");

  const [floorMaterial, setFloorMaterial] = useState("light");
  const [blur, setBlur] = useState(2);
  const [brightnessLoss, setBrightnessLoss] = useState(15);
  const [perspective, setPerspective] = useState(55);
  const [shake, setShake] = useState(false);
  const [footOcclusion, setFootOcclusion] = useState(true);

  const [stepCount, setStepCount] = useState(5);
  const [bpm, setBpm] = useState(60);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [marker, setMarker] = useState(null);

  const stageRef = useRef(null);
  const playTimer = useRef(null);

  const sequence = useMemo(() => buildStepSequence(stepCount), [stepCount]);
  const gradient = useMemo(() => buildGradientCss(stops, direction), [stops, direction]);
  const motionDurationMs = useMemo(() => Math.round(1000 / motionSpeed), [motionSpeed]);

  /* --- step sequence playback --- */
  useEffect(() => {
    if (!isPlaying) {
      if (playTimer.current) clearInterval(playTimer.current);
      return;
    }
    const intervalMs = (60 / bpm) * 1000;
    playTimer.current = setInterval(() => {
      setStepIndex((i) => (i + 1) % sequence.length);
    }, intervalMs);
    return () => clearInterval(playTimer.current);
  }, [isPlaying, bpm, sequence.length]);

  useEffect(() => {
    if (stepIndex >= sequence.length) setStepIndex(0);
  }, [sequence, stepIndex]);

  const goNextStep = useCallback(() => {
    setStepIndex((i) => (i + 1) % sequence.length);
  }, [sequence.length]);

  const goPrevStep = useCallback(() => {
    setStepIndex((i) => (i - 1 + sequence.length) % sequence.length);
  }, [sequence.length]);

  /* --- keyboard interaction --- */
  useEffect(() => {
    function handleKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        setUiState("correct");
      } else if (e.key === "x" || e.key === "X") {
        setUiState("missed");
      } else if (e.key === "h" || e.key === "H") {
        setUiState("hold");
      } else if (e.key === "ArrowRight") {
        goNextStep();
      } else if (e.key === "ArrowLeft") {
        goPrevStep();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNextStep, goPrevStep]);

  /* --- click-to-test interaction --- */
  function handleStageClick(e) {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dist = Math.hypot(x - cx, y - cy);
    const radius = Math.min(rect.width, rect.height) * 0.22;

    setMarker({ x, y });
    setUiState(dist <= radius ? "correct" : "missed");
  }

  function handleReset() {
    setShapeType("oval");
    setUiState("ready");
    setMotionEffect("pulse");
    setMotionSpeed(1);
    setGroundType("step");
    setStops(DEFAULT_STOPS);
    setDirection("90deg");
    setFloorMaterial("light");
    setBlur(2);
    setBrightnessLoss(15);
    setPerspective(55);
    setShake(false);
    setFootOcclusion(true);
    setStepCount(5);
    setBpm(60);
    setStepIndex(0);
    setIsPlaying(false);
    setMarker(null);
  }

  async function handleCopyGradient() {
    const css = `background: ${gradient};`;
    try {
      await navigator.clipboard.writeText(css);
    } catch {
      /* clipboard unavailable, fail silently in MVP */
    }
  }

  const currentLeg = sequence[stepIndex] || "";

  return (
    <div className="app-shell">
      <TopBar
        viewMode={viewMode}
        setViewMode={setViewMode}
        onCopyGradient={handleCopyGradient}
        onReset={handleReset}
      />

      <div className="app-body">
        <LeftPanel viewMode={viewMode} groundType={groundType} />

        <CenterPreview
          viewMode={viewMode}
          shapeType={shapeType}
          uiState={uiState}
          motionEffect={motionEffect}
          motionDurationMs={motionDurationMs}
          groundType={groundType}
          gradient={gradient}
          floorMaterial={floorMaterial}
          blur={blur}
          brightnessLoss={brightnessLoss}
          perspective={perspective}
          shake={shake}
          footOcclusion={footOcclusion}
          marker={marker}
          stageRef={stageRef}
          onStageClick={handleStageClick}
          sequence={sequence}
          stepIndex={stepIndex}
          currentLeg={currentLeg}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          setStepIndex={setStepIndex}
          stepCount={stepCount}
          setStepCount={setStepCount}
          bpm={bpm}
          setBpm={setBpm}
          goNextStep={goNextStep}
          goPrevStep={goPrevStep}
        />

        <RightPanel
          shapeType={shapeType}
          setShapeType={setShapeType}
          uiState={uiState}
          setUiState={setUiState}
          motionEffect={motionEffect}
          setMotionEffect={setMotionEffect}
          motionSpeed={motionSpeed}
          setMotionSpeed={setMotionSpeed}
          groundType={groundType}
          setGroundType={setGroundType}
          stops={stops}
          setStops={setStops}
          direction={direction}
          setDirection={setDirection}
          gradient={gradient}
          onCopyGradient={handleCopyGradient}
          floorMaterial={floorMaterial}
          setFloorMaterial={setFloorMaterial}
          blur={blur}
          setBlur={setBlur}
          brightnessLoss={brightnessLoss}
          setBrightnessLoss={setBrightnessLoss}
          perspective={perspective}
          setPerspective={setPerspective}
          shake={shake}
          setShake={setShake}
          footOcclusion={footOcclusion}
          setFootOcclusion={setFootOcclusion}
        />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Top Bar                                                                  */
/* ---------------------------------------------------------------------- */

function TopBar({ viewMode, setViewMode, onCopyGradient, onReset }) {
  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <span className="logo-dot" />
        <span className="logo-text">NEWTON Ground UI Lab</span>
      </div>

      <div className="view-toggle" role="tablist" aria-label="View Mode">
        <button
          className={`view-toggle-btn ${viewMode === "graphic" ? "is-active" : ""}`}
          onClick={() => setViewMode("graphic")}
        >
          Graphic Mode
        </button>
        <button
          className={`view-toggle-btn ${viewMode === "projection" ? "is-active" : ""}`}
          onClick={() => setViewMode("projection")}
        >
          Projection View
        </button>
      </div>

      <div className="top-bar-right">
        <button className="btn btn-secondary" onClick={onCopyGradient}>
          Copy Gradient CSS
        </button>
        <button className="btn btn-ghost" onClick={onReset}>
          Reset
        </button>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------------- */
/* Left Panel                                                               */
/* ---------------------------------------------------------------------- */

function LeftPanel({ viewMode, groundType }) {
  const info = VIEW_MODE_INFO[viewMode];
  return (
    <aside className="left-panel">
      <Panel title="View Mode">
        <div className="panel-heading">{info.title}</div>
        <p className="panel-text">{info.description}</p>
      </Panel>

      <Panel title="Ground UI Type">
        <div className="panel-heading">
          {GROUND_TYPES.find((g) => g.id === groundType)?.label}
        </div>
        <p className="panel-text">{GROUND_TYPE_INFO[groundType]}</p>
      </Panel>

      <Panel title="Test Question">
        <p className="panel-text panel-text--emphasis">{info.question}</p>
      </Panel>

      <Panel title="Controls">
        <ul className="shortcut-list">
          <li><kbd>Space</kbd><span>Correct</span></li>
          <li><kbd>X</kbd><span>Missed</span></li>
          <li><kbd>H</kbd><span>Hold</span></li>
          <li><kbd>&rarr;</kbd><span>Next step</span></li>
          <li><kbd>&larr;</kbd><span>Previous step</span></li>
        </ul>
      </Panel>
    </aside>
  );
}

/* ---------------------------------------------------------------------- */
/* Center Preview                                                           */
/* ---------------------------------------------------------------------- */

function CenterPreview(props) {
  const {
    viewMode,
    shapeType,
    uiState,
    motionEffect,
    motionDurationMs,
    groundType,
    gradient,
    floorMaterial,
    blur,
    brightnessLoss,
    perspective,
    shake,
    footOcclusion,
    marker,
    stageRef,
    onStageClick,
    sequence,
    stepIndex,
    currentLeg,
    isPlaying,
    setIsPlaying,
    setStepIndex,
    stepCount,
    setStepCount,
    bpm,
    setBpm,
    goNextStep,
    goPrevStep,
  } = props;

  const isProjection = viewMode === "projection";

  const floorStyle = {
    filter: isProjection ? `blur(${blur}px) brightness(${100 - brightnessLoss}%)` : "none",
    transform: isProjection
      ? `perspective(900px) rotateX(${perspective * 0.6}deg) scale(${1 - perspective * 0.002})`
      : "none",
  };

  const renderZones = () => {
    const main = (
      <div className="zone-slot zone-slot--main" key="main">
        <GroundShape
          shapeType={shapeType}
          state={uiState}
          motion={motionEffect}
          gradient={gradient}
          durationMs={motionDurationMs}
        />
      </div>
    );

    if (groundType === "stretch") {
      return (
        <>
          <div className="zone-slot zone-slot--left">
            <GroundShape shapeType={shapeType} state={uiState} motion={motionEffect} gradient={gradient} durationMs={motionDurationMs} />
          </div>
          <div className="zone-slot zone-slot--right">
            <GroundShape shapeType={shapeType} state={uiState} motion={motionEffect} gradient={gradient} durationMs={motionDurationMs} />
          </div>
        </>
      );
    }

    if (groundType === "step") {
      return (
        <>
          {main}
          <div className="zone-slot zone-slot--next">
            <GroundShape shapeType={shapeType} state="ready" motion="none" gradient={gradient} durationMs={motionDurationMs} faint />
          </div>
        </>
      );
    }

    // prediction
    return (
      <div className="zone-slot zone-slot--ghost">
        <GroundShape shapeType="ghost" state="ready" motion="fade" gradient={gradient} durationMs={motionDurationMs} faint small />
      </div>
    );
  };

  return (
    <main className="center-preview">
      <div
        ref={stageRef}
        className={[
          "preview-stage",
          isProjection ? "preview-stage--projection" : "preview-stage--graphic",
          shake ? "preview-stage--shake" : "",
        ].join(" ")}
        onClick={onStageClick}
      >
        {!isProjection && <div className="grid-overlay" />}

        <div
          className={`floor-plane floor-${floorMaterial}`}
          style={floorStyle}
        >
          {renderZones()}
        </div>

        {isProjection && footOcclusion && (
          <div className="foot-occlusion">
            <div className="foot foot-left" />
            <div className="foot foot-right" />
          </div>
        )}

        {marker && (
          <div className="click-marker" style={{ left: marker.x, top: marker.y }} />
        )}
      </div>

      <StepSequencePlayer
        sequence={sequence}
        stepIndex={stepIndex}
        currentLeg={currentLeg}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        setStepIndex={setStepIndex}
        stepCount={stepCount}
        setStepCount={setStepCount}
        bpm={bpm}
        setBpm={setBpm}
        goNextStep={goNextStep}
        goPrevStep={goPrevStep}
      />
    </main>
  );
}

function StepSequencePlayer({
  sequence,
  stepIndex,
  currentLeg,
  isPlaying,
  setIsPlaying,
  setStepIndex,
  stepCount,
  setStepCount,
  bpm,
  setBpm,
  goNextStep,
  goPrevStep,
}) {
  return (
    <div className="sequence-player panel">
      <div className="sequence-player-row">
        <button className="btn btn-secondary" onClick={goPrevStep}>&larr;</button>
        <button className="btn btn-primary" onClick={() => setIsPlaying((p) => !p)}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button className="btn btn-secondary" onClick={goNextStep}>&rarr;</button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            setIsPlaying(false);
            setStepIndex(0);
          }}
        >
          Reset
        </button>

        <div className="sequence-readout">
          <span className="sequence-leg">{currentLeg}</span>
          <span className="sequence-index">
            Step {stepIndex + 1} / {sequence.length}
          </span>
        </div>
      </div>

      <div className="sequence-row">
        {sequence.map((step, i) => (
          <div
            key={`${step}-${i}`}
            className={`sequence-chip ${i === stepIndex ? "is-current" : ""}`}
          >
            {step}
          </div>
        ))}
      </div>

      <div className="sequence-player-row sequence-player-row--controls">
        <label className="field-label">
          Step Count
          <input
            type="range"
            min={3}
            max={8}
            value={stepCount}
            onChange={(e) => setStepCount(Number(e.target.value))}
          />
          <span className="field-value">{stepCount}</span>
        </label>

        <label className="field-label">
          BPM
          <input
            type="range"
            min={30}
            max={150}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
          />
          <span className="field-value">{bpm}</span>
        </label>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Right Panel                                                              */
/* ---------------------------------------------------------------------- */

function RightPanel(props) {
  const {
    shapeType, setShapeType,
    uiState, setUiState,
    motionEffect, setMotionEffect,
    motionSpeed, setMotionSpeed,
    groundType, setGroundType,
    stops, setStops,
    direction, setDirection,
    gradient, onCopyGradient,
    floorMaterial, setFloorMaterial,
    blur, setBlur,
    brightnessLoss, setBrightnessLoss,
    perspective, setPerspective,
    shake, setShake,
    footOcclusion, setFootOcclusion,
  } = props;

  return (
    <aside className="right-panel">
      <Panel title="Shape Type">
        <SegmentedList options={SHAPE_TYPES} value={shapeType} onChange={setShapeType} />
      </Panel>

      <Panel title="UI State">
        <SegmentedList options={UI_STATES} value={uiState} onChange={setUiState} />
      </Panel>

      <Panel title="Motion Effect">
        <SegmentedList options={MOTION_EFFECTS} value={motionEffect} onChange={setMotionEffect} />
        <label className="field-label field-label--block">
          Motion Speed
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={motionSpeed}
            onChange={(e) => setMotionSpeed(Number(e.target.value))}
          />
          <span className="field-value">{motionSpeed.toFixed(1)}x</span>
        </label>
      </Panel>

      <Panel title="Ground UI Type">
        <SegmentedList options={GROUND_TYPES} value={groundType} onChange={setGroundType} />
      </Panel>

      <Panel title="Gradient Controls">
        <div className="gradient-preview" style={{ background: gradient }} />
        <StopSlider label="Red" colorHex={NEWTON_COLORS[0]} value={stops.c0} onChange={(v) => setStops((s) => ({ ...s, c0: v }))} />
        <StopSlider label="Orange" colorHex={NEWTON_COLORS[1]} value={stops.c1} onChange={(v) => setStops((s) => ({ ...s, c1: v }))} />
        <StopSlider label="Peach" colorHex={NEWTON_COLORS[2]} value={stops.c2} onChange={(v) => setStops((s) => ({ ...s, c2: v }))} />
        <StopSlider label="Cyan" colorHex={NEWTON_COLORS[3]} value={stops.c3} onChange={(v) => setStops((s) => ({ ...s, c3: v }))} />

        <div className="direction-row">
          {DIRECTIONS.map((d) => (
            <button
              key={d}
              className={`chip-btn ${direction === d ? "is-active" : ""}`}
              onClick={() => setDirection(d)}
            >
              {d}
            </button>
          ))}
        </div>

        <button className="btn btn-secondary btn-block" onClick={onCopyGradient}>
          Copy Gradient CSS
        </button>
      </Panel>

      <Panel title="Environment Controls">
        <label className="field-label field-label--block">
          Floor Material
          <select value={floorMaterial} onChange={(e) => setFloorMaterial(e.target.value)}>
            {FLOOR_MATERIALS.map((f) => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
        </label>

        <label className="field-label field-label--block">
          Projection Blur
          <input type="range" min={0} max={20} value={blur} onChange={(e) => setBlur(Number(e.target.value))} />
          <span className="field-value">{blur}px</span>
        </label>

        <label className="field-label field-label--block">
          Brightness Loss
          <input type="range" min={0} max={80} value={brightnessLoss} onChange={(e) => setBrightnessLoss(Number(e.target.value))} />
          <span className="field-value">{brightnessLoss}%</span>
        </label>

        <label className="field-label field-label--block">
          Perspective
          <input type="range" min={0} max={100} value={perspective} onChange={(e) => setPerspective(Number(e.target.value))} />
          <span className="field-value">{perspective}</span>
        </label>

        <label className="toggle-row">
          <input type="checkbox" checked={shake} onChange={(e) => setShake(e.target.checked)} />
          Shake
        </label>

        <label className="toggle-row">
          <input type="checkbox" checked={footOcclusion} onChange={(e) => setFootOcclusion(e.target.checked)} />
          Foot Occlusion
        </label>
      </Panel>
    </aside>
  );
}

function StopSlider({ label, colorHex, value, onChange }) {
  return (
    <label className="field-label field-label--block">
      <span className="stop-label">
        <span className="stop-swatch" style={{ background: colorHex }} />
        {label}
      </span>
      <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="field-value">{value}%</span>
    </label>
  );
}

function SegmentedList({ options, value, onChange }) {
  return (
    <div className="segmented-list">
      {options.map((opt) => (
        <button
          key={opt.id}
          className={`chip-btn ${value === opt.id ? "is-active" : ""}`}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <section className="panel">
      <h3 className="panel-title">{title}</h3>
      {children}
    </section>
  );
}
