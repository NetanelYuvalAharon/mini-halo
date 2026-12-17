import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { Game, Moment } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import { Button, Card, CardContent, CardHeader, CardTitle, MomentChip, Muted, cn } from "@halo/ui";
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

  if (q.isLoading) return <Muted>Loading…</Muted>;
  if (!current) return <Card><CardContent><Muted>No moments yet.</Muted></CardContent></Card>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <div className="flex flex-col gap-3 max-lg:contents">
        <video ref={video} src={current.game.videoUrl} controls playsInline preload="metadata" className="sticky top-[calc(3.5rem+3px)] z-20 -mx-3 w-[calc(100%+1.5rem)] max-w-none lg:static lg:mx-0 lg:w-full lg:rounded-xl" />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft />Prev</Button>
          <Button onClick={() => { setAutoplay(true); void video.current?.play(); }}><Play />Play reel</Button>
          <Button variant="outline" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Next<ChevronRight /></Button>
          <span className="text-sm text-muted-foreground">Clip {i + 1} of {list.length}</span>
        </div>
      </div>
      <Card className="gap-3 pb-0">
        <CardHeader><CardTitle>My moments</CardTitle></CardHeader>
        <div className="border-t lg:max-h-[60vh] lg:overflow-auto">
          {list.map((m, idx) => (
            <button
              key={m.id}
              aria-current={idx === i || undefined}
              className={cn(
                "flex w-full items-center gap-3 border-b border-l-[3px] border-l-transparent px-4 py-3 text-left text-sm max-lg:scroll-mt-[calc(56.25vw+4.5rem)] lg:py-2 transition-colors hover:bg-accent/60",
                idx === i && "border-l-primary bg-accent",
              )}
              onClick={() => setI(idx)}
            >
              <MomentChip type={m.type} label={MOMENT_LABEL[m.type]} />
              <span className="flex-1 truncate">
                vs {teamName(m.game.homeTeamId === m.teamId ? m.game.awayTeamId : m.game.homeTeamId)}{" "}
                <span className="text-xs tabular-nums text-muted-foreground">· {fmtTime(m.startSec)}</span>
              </span>
              <Link to={`/games/${m.gameId}?m=${m.id}`} className="text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={(e) => e.stopPropagation()}>
                game
              </Link>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
