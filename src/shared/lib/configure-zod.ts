import { z } from "zod";

// Zod probes `new Function` to compile object validators. The published content
// security policy blocks it, and the browser records a violation even though
// Zod recovers. The choice is made when each object schema is created, so this
// module has to be the first import of the entry point.
z.config({ jitless: true });
