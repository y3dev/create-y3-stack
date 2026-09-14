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

  return (
    <main className="shell">
      <section className="hero">
        <p className="brand"><span>Y3</span> {{APP_NAME}}</p>
        <h1>Your product starts at the edge.</h1>
        <p className="lede">React in the browser. Hono in the Worker. A codebase small enough to understand and solid enough to build on.</p>
        <div className="status" aria-live="polite">
          {health.isPending ? <LoaderCircle className="spin" /> : health.isSuccess ? <CheckCircle2 /> : <Cloud />}
          <div>
            <strong>{health.isPending ? "Calling the Worker" : health.isSuccess ? "Application connected" : "Worker unavailable"}</strong>
            <span>{health.isSuccess ? `${health.data.runtime} · ${new Date(health.data.timestamp).toLocaleTimeString()}` : health.error?.message}</span>
          </div>
        </div>
      </section>

      <aside className="trace" aria-label="Application request flow">
        <div className="trace-line" />
        <TraceStep icon={<Cloud />} title="Browser" detail="Vite + React" />
        <TraceStep icon={<span className="y-mark">Y</span>} title="Worker" detail="Hono API" active />
        <TraceStep icon={<Database />} title="Ready for data" detail="Select Drizzle during setup" />
      </aside>
    </main>
  );
}

function TraceStep({ icon, title, detail, active = false }: { icon: React.ReactNode; title: string; detail: string; active?: boolean }) {
  return <div className={`trace-step${active ? " active" : ""}`}><span className="trace-icon">{icon}</span><div><strong>{title}</strong><span>{detail}</span></div></div>;
}
