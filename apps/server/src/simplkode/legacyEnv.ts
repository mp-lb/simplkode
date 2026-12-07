// Imported first by the entry point, so modules that read the environment as
// they load already see variables named before the rename under their
// current names.
import { adoptLegacyEnv } from "./adoptLegacyEnv.ts";

adoptLegacyEnv(process.env);
