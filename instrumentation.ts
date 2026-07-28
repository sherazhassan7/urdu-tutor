// Runs once when the Next.js server instance boots — before any request.
// A missing API key must kill the server here, loudly, not surface as a
// mystery 500 on the first student's question.
export async function register() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. /api/explain cannot call Claude without it. " +
        "Add it to .env.local (development) or the deployment environment " +
        "(production), then restart. Refusing to start.",
    );
  }
}
