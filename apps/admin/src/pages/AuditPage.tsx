import { useQuery } from "@tanstack/react-query";
import { Badge, Card, CardContent, CardHeader, CardTitle, Muted, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@halo/ui";
import { api } from "../api";

type Entry = { id: string; actorName: string | null; actorId: string; action: string; entity: string; entityId: string; before: unknown; after: unknown; at: string };

export function AuditPage() {
  const q = useQuery({ queryKey: ["audit"], queryFn: () => api.get<Entry[]>("/audit?limit=200") });
  return (
    <Card>
      <CardHeader><CardTitle as="h1" className="text-lg">Audit trail</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>When</TableHead><TableHead>Who</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Change</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {q.data?.map((a) => (
              <TableRow key={a.id} className="align-top">
                <TableCell className="text-xs text-muted-foreground tabular-nums">{new Date(a.at).toLocaleString()}</TableCell>
                <TableCell className="font-medium">{a.actorName ?? a.actorId}</TableCell>
                <TableCell><Badge variant="outline" className="font-mono">{a.action}</Badge></TableCell>
                <TableCell className="text-xs">{a.entity} <span className="font-mono text-muted-foreground">{a.entityId}</span></TableCell>
                <TableCell className="whitespace-normal text-xs">
                  <details>
                    <summary className="cursor-pointer text-muted-foreground">diff</summary>
                    <pre className="mt-1 max-w-xl overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-mono">{JSON.stringify({ before: a.before, after: a.after }, null, 2)}</pre>
                  </details>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {q.data?.length === 0 && <Muted>No changes yet.</Muted>}
      </CardContent>
    </Card>
  );
}
