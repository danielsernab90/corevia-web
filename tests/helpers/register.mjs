// Registers the alias loader so tests can import project modules that use "@/…".
import { register } from "node:module";

register("./alias-loader.mjs", import.meta.url);
