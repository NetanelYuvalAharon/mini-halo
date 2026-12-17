import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Game, Moment } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import { api } from "../session";
import { useTeamNames } from "../useTeamNames";

type MyMoment = Moment & { game: Game };

/** Every moment I scored or assisted, played back to back as a reel. */
export function MyMomentsPage() {
  const teamName = useTeamNames();
  const q = useQuery({ queryKey: ["myMoments"], queryFn: () => api.get<MyMoment[]>("/me/moments") });
  const list = q.data ?? [];
  const [i, setI] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const current = list[i];

  // seek to the current clip; when it ends, go to the next one
  useEffect(() => {
    const v = video.current;
    if (!v || !current) return;
    const start = () => {
      v.currentTime = current.startSec;
      if (autoplay) void v.play().catch(() => {});
    };
    if (v.readyState >= 1 && v.src.endsWith(current.game.videoUrl.split("/").pop()!)) start();
    else v.addEventListener("loadedmetadata", start, { once: true });
    const onTime = () => {
      if (v.currentTime >= current.endSec) {
        if (autoplay && i < list.length - 1) setI(i + 1);
        else v.pause();
      }
    };
    v.addEventListener("timeupdate", onTime);
    return () => { v.removeEventListener("timeupdate", onTime); v.removeEventListener("loadedmetadata", start); };
  }, [current, autoplay, i, list.length]);

  if (q.isLoading) return <p className="muted">Loading…</p>;
  if (!current) return <div className="card">No moments yet.</div>;

  return (
    <div className="grid2">
      <div className="stack">
        <video ref={video} src={current.game.videoUrl} controls preload="metadata" />
        <div className="row">
          <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>← Prev</button>
          <button className="btn primary" onClick={() => { setAutoplay(true); void video.current?.play(); }}>▶ Play reel</button>
          <button className="btn" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Next →</button>
          <span className="muted small">Clip {i + 1} of {list.length}</span>
        </div>
      </div>
      <div className="card stack">
        <strong>My moments</strong>
        <div className="list">
          {list.map((m, idx) => (
            <button key={m.id} className={`list-item ${idx === i ? "active" : ""}`} onClick={() => setI(idx)}>
              <span className={`chip ${m.type}`}>{MOMENT_LABEL[m.type]}</span>
              <span style={{ flex: 1 }} className="small">
                vs {teamName(m.game.homeTeamId === m.teamId ? m.game.awayTeamId : m.game.homeTeamId)} · {fmtTime(m.startSec)}
              </span>
              <Link to={`/games/${m.gameId}?m=${m.id}`} className="small muted" onClick={(e) => e.stopPropagation()}>game</Link>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
