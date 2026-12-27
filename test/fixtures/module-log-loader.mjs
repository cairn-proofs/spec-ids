/**
 * Test loader: appends the URL of every loaded module to the file named by
 * SPEC_IDS_MODULE_LOG.
 */
import fs from "node:fs";

export async function load(url, context, nextLoad) {
  if (process.env.SPEC_IDS_MODULE_LOG) {
    fs.appendFileSync(process.env.SPEC_IDS_MODULE_LOG, `${url}\n`);
  }
  return nextLoad(url, context);
}
