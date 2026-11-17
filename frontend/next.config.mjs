import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const config = {
  // Container packaging needs symlinks; ordinary Windows builds do not.
  output: process.env.NEXT_STANDALONE === "true" ? "standalone" : undefined,
  poweredByHeader: false,
  experimental: {
    cpus: 2,
    outputFileTracingRoot: path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
    ),
  },
};
export default config;
