import { enrichRents } from "./rent-terms";
import { readFile, writeFile } from "node:fs/promises";
import { outlook } from "./outlook";
import { enrichPlaces } from "./amenities";
import { enrichContracts } from "./comparables";
import { assertMonday } from "../../src/lib/weekly/dates";
async function run() {
  const [monday, checked, benchmark, target] = process.argv.slice(2);
  assertMonday(monday);
  const data = await outlook(monday, checked);
  const book = JSON.parse(await readFile(benchmark, "utf8"));
  await Promise.all([
    enrichContracts(data.entries, book, checked),
    enrichPlaces(data.entries),
    enrichRents(data.entries),
  ]);
  await writeFile(target, JSON.stringify(data, null, 2) + "\n");
  console.log(data.checked, data.entries.length + "개 공고");
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
