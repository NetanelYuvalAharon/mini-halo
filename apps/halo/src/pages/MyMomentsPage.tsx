import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { Game, Moment } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import { Button, Card, CardContent, CardHeader, CardTitle, MomentChip, Muted, cn } from "@halo/ui";
import { api } from "../session";
import { useStickyClearance } from "../useStickyClearance";
import { useTeamNames } from "../useTeamNames";

type MyMoment = Moment & { game: Game };

/** Every moment I scored or assisted, played back to back as a reel. */
export function MyMomentsPage() {
  const teamName = useTeamNames();
  const q = useQuery({ queryKey: ["myMoments"], queryFn: () => api.get<MyMoment[]>("/me/moments") });
  const list = q.data ?? [];
  const [i, setI] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  // The button follows the video itself, so pausing with the video's own controls also flips it back.
  const [playing, setPlaying] = useState(false);
  const reelPlaying = autoplay && playing;
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDivElement>(null);
  useStickyClearance(player);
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

  if (q.isLoading) return <Muted>Loading…</Muted>;
  if (!current) return <Card><CardContent><Muted>No moments yet.</Muted></CardContent></Card>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      {/* Below lg the video and its buttons stay pinned together, so the buttons can't slide under the video. */}
      <div ref={player} className="sticky top-[calc(3.5rem+3px)] z-20 -mx-3 flex flex-col gap-3 bg-background pb-3 lg:static lg:mx-0 lg:pb-0">
        <video
          ref={video} src={current.game.videoUrl} controls playsInline preload="metadata" className="w-full lg:rounded-xl"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        />
        <div className="flex flex-wrap items-center gap-2 px-3 lg:px-0">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft />Prev</Button>
          {/* One button whose label changes, so keyboard focus stays on it. */}
          <Button
            onClick={() => {
              if (reelPlaying) { setAutoplay(false); video.current?.pause(); }
              else { setAutoplay(true); void video.current?.play().catch(() => {}); }
            }}
          >
            {reelPlaying ? <><Pause />Pause reel</> : <><Play />Play reel</>}
          </Button>
          <Button variant="outline" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Next<ChevronRight /></Button>
          <span role="status" className="text-sm text-muted-foreground">Clip {i + 1} of {list.length}</span>
        </div>
      </div>
      <Card className="gap-3 pb-0">
        <CardHeader><CardTitle as="h1">My moments</CardTitle></CardHeader>
        <ul className="border-t lg:max-h-[60vh] lg:overflow-auto">
          {list.map((m, idx) => (
            <li
              key={m.id}
              className={cn(
                "flex items-center border-b border-l-[3px] border-l-transparent text-sm transition-colors hover:bg-accent/60",
                idx === i && "border-l-primary bg-accent",
              )}
            >
              <button
                aria-current={idx === i || undefined}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-4 text-left focus-visible:-outline-offset-2 lg:py-2"
                onClick={() => setI(idx)}
              >
              <MomentChip type={m.type} label={MOMENT_LABEL[m.type]} />
              <span className="flex-1 truncate">
                vs {teamName(m.game.homeTeamId === m.teamId ? m.game.awayTeamId : m.game.homeTeamId)}{" "}
                <span className="text-xs tabular-nums text-muted-foreground">· {fmtTime(m.startSec)}</span>
              </span>
              </button>
              <Link to={`/games/${m.gameId}?m=${m.id}`} aria-label={`Open game, ${MOMENT_LABEL[m.type]} at ${fmtTime(m.startSec)}`} className="px-4 py-3 text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:-outline-offset-2 lg:py-2">
                Open game
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
