import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
export async function startLocalPostgres() {
  const db = await PGlite.create();
  const port = Number(process.env.SRA_TEST_PG_PORT || 54329);
  const server = new PGLiteSocketServer({
    db,
    port,
    host: "127.0.0.1",
    maxConnections: 10,
  });
  await server.start();
  return {
    url:
      "postgresql://postgres:postgres@127.0.0.1:" +
      port +
      "/postgres?connection_limit=1&pgbouncer=true&statement_cache_size=0",
    db,
    async stop() {
      await server.stop();
      await db.close();
    },
  };
}
