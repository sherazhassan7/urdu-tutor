import { requireDebugRoutes } from "@/lib/debugGate";
import DiagramsClient from "./DiagramsClient";

// Server wrapper only to run the production gate before any client code
// ships — requireDebugRoutes() reads VERCEL_ENV, a server-only env var
// that a "use client" component can never see at runtime.
export default function DiagramsDebugPage() {
  requireDebugRoutes();
  return <DiagramsClient />;
}
