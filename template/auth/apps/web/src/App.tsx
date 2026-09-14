import { Link } from "@tanstack/react-router";
import { Cloud, Database, ShieldCheck } from "lucide-react";

export function App() {
  return (
    <main className="shell">
      <section className="hero">
        <p className="brand"><span>Y3</span> {{APP_NAME}}</p>
        <h1>Your product starts at the edge.</h1>
        <p className="lede">Authentication, data, and API routes already run together on Cloudflare Workers. Start with the product code.</p>
        <div className="actions">
          <Link className="button link-button" to="/sign-up">Create an account</Link>
          <Link className="form-link" to="/sign-in">Sign in</Link>
        </div>
      </section>
      <aside className="trace" aria-label="Application request flow">
        <div className="trace-line" />
        <TraceStep icon={<Cloud />} title="Browser" detail="Vite + React" />
        <TraceStep icon={<span className="y-mark">Y</span>} title="Worker" detail="Hono API" active />
        <TraceStep icon={<ShieldCheck />} title="Identity" detail="Better Auth" />
        <TraceStep icon={<Database />} title="Database" detail="{{DATABASE_DETAIL}}" />
      </aside>
    </main>
  );
}

function TraceStep({ icon, title, detail, active = false }: { icon: React.ReactNode; title: string; detail: string; active?: boolean }) {
  return <div className={`trace-step${active ? " active" : ""}`}><span className="trace-icon">{icon}</span><div><strong>{title}</strong><span>{detail}</span></div></div>;
}
