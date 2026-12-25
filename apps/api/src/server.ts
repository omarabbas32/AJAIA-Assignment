import express from "express";
import { app } from "./app.ts";

express()
  .use("/api", app)
  .listen(Number(process.env.PORT || 4000));
