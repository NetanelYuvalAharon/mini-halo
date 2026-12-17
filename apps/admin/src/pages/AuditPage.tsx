import { useQuery } from "@tanstack/react-query";
import { api } from "../api";

type Entry = { id: string; actorName: string | null; actorId: string; action: string; entity: string; entityId: string; before: unknown; after: unknown; at: string };

export function AuditPage() {
  const q = useQuery({ queryKey: ["audit"], queryFn: () => api.get<Entry[]>("/audit?limit=200") });
  return (
    <div className="card">
      <h2>Audit trail</h2>
      <table>
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Change</th></tr></thead>
        <tbody>
          {q.data?.map((a) => (
            <tr key={a.id}>
              <td className="small">{new Date(a.at).toLocaleString()}</td>
              <td>{a.actorName ?? a.actorId}</td>
              <td><span className="chip">{a.action}</span></td>
              <td className="small">{a.entity} {a.entityId}</td>
              <td className="small">
                <details>
                  <summary className="muted">diff</summary>
                  <pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>{JSON.stringify({ before: a.before, after: a.after }, null, 2)}</pre>
                </details>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {q.data?.length === 0 && <p className="muted">No changes yet.</p>}
    </div>
  );
}
