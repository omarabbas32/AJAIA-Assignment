import express from "express";
import { app } from "./app.ts";

import { attachLive } from "./live.ts";
const server = express()
  .use("/api", app)
  .listen(Number(process.env.PORT || 4000));
attachLive(server);
