import { test as base } from "@playwright/test";

/**
 * CI has no Mapbox key, so Mapbox would refuse every request and the page
 * health checks would report that as an app failure. With
 * PLAYWRIGHT_STUB_MAPBOX=1 the few Mapbox endpoints the app uses are answered
 * here with an empty style. The app still creates a real map and adds its own
 * layers to it. Any other Mapbox request gets a 404, which the health checks
 * report, so new dependencies on Mapbox are noticed rather than hidden.
 */
const stubMapbox = process.env.PLAYWRIGHT_STUB_MAPBOX === "1";

const EMPTY_STYLE = {
  version: 8,
  name: "Empty test style",
  glyphs: "mapbox://fonts/mapbox/{fontstack}/{range}.pbf",
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#f6f6f4" },
    },
  ],
};

// Terrain that only has tiles at street level, which the game never reaches,
// so the map accepts the source without requesting any tiles.
const EMPTY_TERRAIN = {
  tilejson: "2.2.0",
  minzoom: 14,
  maxzoom: 14,
  tiles: ["https://api.mapbox.com/unused-terrain/{z}/{x}/{y}.png"],
};

// A glyph file (protobuf) holding one font stack with no glyphs in it.
const EMPTY_GLYPHS = Buffer.from([0x0a, 0x00]);

export const test = base.extend<{ mapboxStub: void }>({
  mapboxStub: [
    async ({ context }, use) => {
      if (stubMapbox) {
        await context.route(/^https:\/\/[^/]+\.mapbox\.com\//, async (route) => {
          const { hostname, pathname } = new URL(route.request().url());
          const headers = { "access-control-allow-origin": "*" };

          if (hostname === "events.mapbox.com") {
            await route.fulfill({ status: 204, headers });
          } else if (pathname.startsWith("/styles/v1/")) {
            await route.fulfill({ headers, json: EMPTY_STYLE });
          } else if (pathname === "/v4/mapbox.mapbox-terrain-dem-v1.json") {
            await route.fulfill({ headers, json: EMPTY_TERRAIN });
          } else if (pathname.startsWith("/fonts/v1/")) {
            await route.fulfill({
              headers,
              contentType: "application/x-protobuf",
              body: EMPTY_GLYPHS,
            });
          } else if (pathname.startsWith("/map-sessions/v1")) {
            await route.fulfill({ headers, body: "" });
          } else {
            await route.fulfill({ status: 404, headers, body: "" });
          }
        });
      }

      await use();

      if (stubMapbox) {
        // The map may still be asking for something when a test finishes.
        await context.unrouteAll({ behavior: "ignoreErrors" });
      }
    },
    { auto: true },
  ],
});
