import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Cloud, Database, LoaderCircle } from "lucide-react";
import { api } from "./api";

export function App() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const response = await api.health.$get();
      if (!response.ok) throw new Error("The API returned an unexpected response.");
      return response.json();
    },
  });
  const notes = useQuery({
    queryKey: ["notes"],
    queryFn: async () => {
      const response = await api.notes.$get();
      if (!response.ok) throw new Error("The database returned an unexpected response.");
      return response.json();
    },
  });

  return (
    <main className="shell">
      <section className="hero">
        <p className="brand"><span>Y3</span> {{APP_NAME}}</p>
        <h1>Your product starts at the edge.</h1>
        <p className="lede">React in the browser. Hono in the Worker. Drizzle connects your application to {{DATABASE_LABEL}} from Cloudflare Workers.</p>
        <div className="status" aria-live="polite">
          {health.isPending || notes.isPending ? <LoaderCircle className="spin" /> : health.isSuccess && notes.isSuccess ? <CheckCircle2 /> : <Cloud />}
          <div>
            <strong>{health.isSuccess && notes.isSuccess ? "Worker and database connected" : health.isPending || notes.isPending ? "Checking your stack" : "Connection failed"}</strong>
            <span>{notes.data ? notes.data.notes[0]?.body ?? "{{DATABASE_READY}}" : notes.error?.message ?? health.error?.message}</span>
          </div>
        </div>
      </section>
      <aside className="trace" aria-label="Application request flow">
        <div className="trace-line" />
        <TraceStep icon={<Cloud />} title="Browser" detail="Vite + React" />
        <TraceStep icon={<span className="y-mark">Y</span>} title="Worker" detail="Hono API" active />
        <TraceStep icon={<Database />} title="Database" detail="{{DATABASE_DETAIL}}" />
      </aside>
    </main>
  );
}

function TraceStep({ icon, title, detail, active = false }: { icon: React.ReactNode; title: string; detail: string; active?: boolean }) {
  return <div className={`trace-step${active ? " active" : ""}`}><span className="trace-icon">{icon}</span><div><strong>{title}</strong><span>{detail}</span></div></div>;
}
