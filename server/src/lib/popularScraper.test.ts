import test from "node:test";
import assert from "node:assert/strict";
import { fetchWeeklyPopularMovies } from "./popularScraper";

for (const recover of [true, false]) {
  test(recover ? "TMDB recovers after a reset" : "all weekly sources fail", async t => {
    let primary = 0;
    let fallback = 0;
    t.mock.method(globalThis, "fetch", async (url: string) => {
      if (!url.includes("api.themoviedb.org")) {
        primary++;
        return new Response("blocked", { status: 403 });
      }
      fallback++;
      if (!recover || fallback === 1) {
        throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } });
      }
      return Response.json({ results: [{ id: 1, title: "Example" }] });
    });

    if (recover) {
      const movies = await fetchWeeklyPopularMovies(1);
      assert.equal(movies[0].title, "Example");
    } else {
      await assert.rejects(fetchWeeklyPopularMovies(1), /Letterboxd: HTTP 403.*IMDb: HTTP 403.*TMDB: ECONNRESET/);
    }
    assert.equal(primary, 2);
    assert.equal(fallback, recover ? 2 : 3);
  });
}
