"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Building2, House, Minus, Moon, Plus, Server, Sun, Tags, Users } from "lucide-react";

import type { AgentDesk } from "@/lib/office/office-state";
import type { Focus, OfficeWorld } from "./office-world";
import styles from "./office.module.css";

const isDaytime = () => {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18;
};

/**
 * The 3D office and its toolbar. three.js is loaded with the module that draws
 * it, so the page costs nothing until the office is opened; a browser that
 * cannot draw WebGL gets a sentence and keeps the side panel.
 */
export function OfficeScene({
  desks,
  selected,
  onSelect,
}: {
  desks: AgentDesk[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("office");
  const canvas = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const world = useRef<OfficeWorld | null>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(isDaytime);
  const [zoom, setZoom] = useState(100);
  const [focus, setFocus] = useState<Focus>("home");
  const [showLabels, setShowLabels] = useState(true);
  const copy = {
    rooms: {
      kitchen: t("rooms.kitchen"),
      meeting: t("rooms.meeting"),
      lounge: t("rooms.lounge"),
      desks: t("rooms.desks"),
    },
    sandbox: t("sandbox.name"),
    sandboxBusy: t("sandbox.busy"),
    sandboxIdle: t("sandbox.idle"),
  };
  const copyRef = useRef(copy);
  const startDay = useRef(day);
  // Bumped when the world exists, so the effects below run once against it.
  const [ready, setReady] = useState(0);

  useEffect(() => {
    let alive = true;
    const host = canvas.current;
    const over = labels.current;
    if (!host || !over) return;
    import("./office-world")
      .then(({ createOfficeWorld }) => {
        if (!alive) return;
        world.current = createOfficeWorld(host, over, {
          copy: copyRef.current,
          onSelect: (id) => select.current(id),
          onZoom: setZoom,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
        world.current.setMode(startDay.current, true);
        setReady((n) => n + 1);
      })
      .catch(() => setFailed(true));
    return () => {
      alive = false;
      world.current?.dispose();
      world.current = null;
    };
  }, []);
  useEffect(() => {
    world.current?.setDesks(
      desks.map(({ agent, state }) => ({
        id: agent.id,
        name: agent.name,
        state,
        label: state === "idle" ? "" : t(`states.${state}`),
      })),
    );
  }, [desks, ready, t]);
  useEffect(() => world.current?.select(selected), [selected, ready]);
  useEffect(() => world.current?.setMode(day), [day, ready]);
  useEffect(() => world.current?.setLabelsVisible(showLabels), [showLabels, ready]);

  const go = (where: Focus) => {
    setFocus(where);
    world.current?.focus(where);
  };
  const places: { where: Focus; icon: typeof House; label: string }[] = [
    { where: "home", icon: House, label: t("toolbar.home") },
    { where: "desks", icon: Users, label: t("toolbar.desks") },
    { where: "lead", icon: Building2, label: t("toolbar.lead") },
    { where: "sandbox", icon: Server, label: t("toolbar.sandbox") },
  ];

  return (
    <div className={`${styles.stage} h-full`} data-mode={day ? "day" : "night"}>
      <div ref={canvas} className={styles.canvas} aria-hidden />
      <div ref={labels} className={styles.labels} />
      {failed ? <p className={styles.fallback}>{t("fallback")}</p> : null}
      <nav className={styles.toolbar} aria-label={t("toolbar.label")}>
        {places.map(({ where, icon: Icon, label }) => (
          <button
            key={where}
            type="button"
            aria-pressed={focus === where}
            aria-label={label}
            title={label}
            onClick={() => go(where)}
          >
            <Icon className="size-4" aria-hidden />
            {where === "home" ? <span className={styles.wide}>{label}</span> : null}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("toolbar.zoomOut")}
          onClick={() => world.current?.zoomBy(0.8)}
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <span className={styles.zoom} aria-live="polite">
          {zoom}%
        </span>
        <button
          type="button"
          aria-label={t("toolbar.zoomIn")}
          onClick={() => world.current?.zoomBy(1.25)}
        >
          <Plus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setDay(!day)}
          aria-label={day ? t("toolbar.night") : t("toolbar.day")}
        >
          {day ? <Moon className="size-4" aria-hidden /> : <Sun className="size-4" aria-hidden />}
          <span className={styles.wide}>{day ? t("toolbar.night") : t("toolbar.day")}</span>
        </button>
        <button
          type="button"
          className={styles.wide}
          aria-pressed={showLabels}
          aria-label={t("toolbar.labels")}
          title={t("toolbar.labels")}
          onClick={() => setShowLabels(!showLabels)}
        >
          <Tags className="size-4" aria-hidden />
        </button>
      </nav>
    </div>
  );
}
