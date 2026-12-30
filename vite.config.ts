import { defineConfig } from "vite";
import type { Plugin, UserConfig } from "vite";
import { execFile, execFileSync } from "node:child_process";
import path from "node:path";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { readdir } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { packAdmin, publishedPacksOnly } from "./scripts/pack-admin.ts";
import {
  assetGroup,
  backgroundRank,
  type AssetGroup,
} from "./src/asset-groups.ts";

// Khi chạy dev: lưu gia-cau-thu-bp.xlsx là nạp lại giá BP sửa tay (scripts/import-prices.mjs) để trang tự cập nhật.
function excelPrices(): Plugin {
  const workbook = path.resolve("gia-cau-thu-bp.xlsx");
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    name: "excel-prices",
    apply: "serve",
    configureServer(server) {
      server.watcher.add(workbook);
      const reload = (file: string) => {
        if (path.resolve(file) !== workbook) return;
        // Excel lưu qua file tạm rồi đổi tên: gom các sự kiện liền nhau thành một lần nạp.
        clearTimeout(timer);
        timer = setTimeout(
          () =>
            execFile(
              process.execPath,
              ["--import", "tsx", "scripts/import-prices.mjs"],
              (error, stdout, stderr) => {
                if (error)
                  server.config.logger.error(stderr || stdout || String(error));
                else server.config.logger.info(stdout.trim());
              },
            ),
          400,
        );
      };
      server.watcher.on("change", reload);
      server.watcher.on("add", reload);
    },
  };
}

// Danh sách được tạo từ thư mục thật để ảnh/nhạc mới tự vào đúng nhóm tải (src/asset-groups.ts).
function preloadAssets(): Plugin {
  const virtualId = "virtual:preload-assets",
    resolvedId = "\0" + virtualId;
  const root = path.resolve("public/assets");
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory()
        ? files(full)
        : /\.(?:png|webp|jpe?g|svg|mp3|wav|woff2?|ttf|otf|json)$/i.test(
              entry.name,
            )
          ? [path.relative(root, full).split(path.sep).join("/")]
          : [];
    });
  return {
    name: "preload-assets",
    resolveId(id) {
      if (id === virtualId) return resolvedId;
    },
    // Ảnh PNG/JPG có bản .webp cùng tên là file gốc để ghép ảnh (compose-pack.py…), game dùng bản .webp: không tải trước,
    // trừ khi mã game vẫn trỏ thẳng tới file đó (vd. bdo-back.png). Bỏ chúng đi giảm ~100 MB ở bước tải đầu trang.
    load(id) {
      if (id !== resolvedId) return;
      const code = readFileSync(path.resolve("src/game.ts"), "utf8");
      const list = files(root).filter(
        (file) =>
          !/\.(?:png|jpe?g)$/i.test(file) ||
          code.includes(path.basename(file)) ||
          !existsSync(
            path.join(root, file.replace(/\.(?:png|jpe?g)$/i, ".webp")),
          ),
      );
      const inGroup = (group: AssetGroup) =>
        list.filter((file) => assetGroup(file) === group).sort();
      const background = inGroup("background").sort(
        (a, b) => backgroundRank(a) - backgroundRank(b),
      );
      return `export const critical = ${JSON.stringify(inGroup("critical"))};\nexport const background = ${JSON.stringify(background)};`;
    },
  };
}

// Bản dev: Vite quét thư mục public/ MỘT lần lúc khởi động rồi trông vào watcher để biết file mới; file không có trong danh sách đó thì
// Vite trả index.html thay cho ảnh và để nguyên url(/assets/…) trong CSS (thiếu /FCO/). Mỗi lần dev server tự khởi động lại (sửa
// vite.config.ts hoặc file nó import — vd. src/admin/pack-rules.ts, file luôn phải sửa khi thêm mùa mới), server bận dựng lại game
// khoảng 2 phút; file tạo trong quãng đó (đo 2026-12-04: từ ~2 s sau khi khởi động lại) lọt cả lần quét lẫn watcher → khung mùa mới
// (public/assets/seasons/<mùa>.webp của DR, 26TY, ML) không hiện cho tới khi tắt mở lại dev server.
// Plugin này bù quãng mù đó: ghi lại danh sách file public ngay trước lần quét của Vite, rồi trong 5 phút đầu cứ 10 giây so lại; file mới
// thì báo cho Vite như một sự kiện "add", và nếu CSS đã dựng còn giữ đường dẫn thiếu base tới file đó thì dựng lại CSS + tải lại trang.
// Chỉ chạy khi dev; build không đổi.
function devPublicCatchUp(): Plugin {
  const WINDOW_MS = 5 * 60_000,
    EVERY_MS = 10_000;
  const list = async (dir: string) =>
    (await readdir(dir, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name));
  let known = new Set<string>(),
    startedAt = 0;
  return {
    name: "dev-public-catch-up",
    apply: "serve",
    // Chạy trước lần quét public của Vite: file nào chưa có ở đây mà về sau có trên đĩa là file tạo sau khi server (khởi động lại).
    async configResolved(config) {
      startedAt = Date.now();
      try {
        known = new Set(config.publicDir ? await list(config.publicDir) : []);
      } catch {
        known = new Set();
      }
    },
    configureServer(server) {
      const publicDir = server.config.publicDir,
        base = server.config.base;
      if (!publicDir) return;
      let timer: ReturnType<typeof setTimeout> | undefined,
        closed = false;
      const pass = async () => {
        try {
          const fresh = (await list(publicDir)).filter(
            (file) => !known.has(file),
          );
          if (fresh.length) {
            for (const file of fresh) {
              known.add(file);
              server.watcher.emit("add", file);
            }
            const urls = fresh.map(
              (file) =>
                "/" + path.relative(publicDir, file).split(path.sep).join("/"),
            );
            server.config.logger.info(
              `[public] báo lại ${fresh.length} file mới cho Vite: ${urls.slice(0, 5).join(", ")}${urls.length > 5 ? "…" : ""}`,
              { timestamp: true },
            );
            // Vite ghi file vào dan h sách sau một nhịp (chờ hook watchChange): đợi rồi mới xét CSS.
            if (base !== "/")
              setTimeout(() => {
                const client = server.environments.client,
                  prefix = base.replace(/\/$/, "");
                let stale = 0;
                for (const mod of client.moduleGraph.idToModuleMap.values()) {
                  const code = mod.transformResult?.code;
                  if (!mod.id || !code || !/\.css(?:$|\?)/.test(mod.id))
                    continue;
                  if (
                    urls.some(
                      (url) =>
                        code.includes(url) &&
                        code
                          .split(prefix + url)
                          .join("")
                          .includes(url),
                    )
                  ) {
                    client.moduleGraph.invalidateModule(mod);
                    stale++;
                  }
                }
                if (stale) {
                  server.config.logger.info(
                    `[public] dựng lại ${stale} file CSS còn đường dẫn thiếu ${base}, tải lại trang`,
                    { timestamp: true },
                  );
                  client.hot.send({ type: "full-reload" });
                }
              }, 800);
          }
        } catch (error) {
          server.config.logger.warn(
            `[public] không so lại được thư mục public: ${(error as Error).message}`,
          );
        }
        if (!closed && Date.now() - startedAt < WINDOW_MS)
          timer = setTimeout(() => void pass(), EVERY_MS);
      };
      timer = setTimeout(() => void pass(), 3000);
      server.httpServer?.once("close", () => {
        closed = true;
        clearTimeout(timer);
      });
    },
  };
}

// Mã phiên bản của mỗi lần build (commit trên Cloudflare Pages / GitHub, hoặc thời điểm build). Game đang mở so với version.json
// trên máy chủ để biết đã có bản mới (src/update-check.ts).
const BUILD_ID =
  (process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || "").slice(
    0,
    12,
  ) +
  "-" +
  Date.now().toString(36);
function buildVersion(): Plugin {
  return {
    name: "build-version",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ build: BUILD_ID }),
      });
    },
  };
}

// Mã dữ liệu kho thẻ tính một lần bằng Node, gắn cố định vào game (src/inventory-catalog.ts): mọi trình duyệt (kể cả Safari / iPhone)
// gửi cùng một mã cho máy chủ. Lỗi thì để trống, game tự tính như trước.
function catalogVersionAtBuild() {
  try {
    return execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/print-catalog-version.ts"],
      { encoding: "utf8", timeout: 120000 },
    ).trim();
  } catch (e) {
    console.warn("[catalog-version] không tính được:", (e as Error).message);
    return "";
  }
}
// Chỉ gắn khi build. npm run dev mà gắn mã lúc khởi động thì sửa giá / gói xong mã vẫn cũ: máy chủ tưởng dữ liệu khớp, bán thẻ báo
// "Giá đặt phải nằm trong ±10%" thay vì báo cần đồng bộ (2026-12-24). Để trống thì game tự tính theo dữ liệu đang chạy.
let CATALOG_VERSION = "";

// Trang nạp FC tách khỏi game, đưa lên Cloudflare Pages (người dùng 2026-11-20): `npm run build:nap` (vite build --mode nap) chỉ build
// nap.html + quan-ly-nap.html ở gốc tên miền vào dist-nap/, không chép thư mục public (ảnh game hàng trăm MB, vượt giới hạn Cloudflare),
// chỉ mang theo vài ảnh trang nạp dùng + _redirects (/ → trang nạp, /quan-ly → trang quản lý).
const NAP_ASSETS = [
  "currency-fc.png",
  "currency-tfc.webp",
  "topup-qr.webp",
  "icon-tm-back.webp",
  "rt-concrete.webp",
  "tfc-vip-logo.webp",
  "view-backdrop-v2.webp",
];
// Favicon của nap.html / quan-ly-nap.html (public/icons/…): bản nạp không chép thư mục public nên phải phát ra từng file.
const NAP_ICONS = ["icon-192-v3.png"];
function napSite(): Plugin {
  return {
    name: "nap-site",
    apply: "build",
    generateBundle() {
      for (const file of NAP_ASSETS)
        this.emitFile({
          type: "asset",
          fileName: `assets/${file}`,
          source: readFileSync(path.resolve("public/assets", file)),
        });
      for (const file of NAP_ICONS)
        this.emitFile({
          type: "asset",
          fileName: `icons/${file}`,
          source: readFileSync(path.resolve("public/icons", file)),
        });
      this.emitFile({
        type: "asset",
        fileName: "_redirects",
        source: "/  /nap.html  302\n/quan-ly  /quan-ly-nap.html  302\n",
      });
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: "/*\n  X-Robots-Tag: noindex\n  Referrer-Policy: same-origin\n",
      });
    },
  };
}

// Bản dev có .env.development.local (dự án Supabase TEST, người dùng 2026-11-26/27): Vite để biến VITE_* sẵn có của tiến trình đè lên file .env,
// mà terminal VS Code nạp sẵn .env (dự án THẬT) khi bật python.terminal.useEnvFile → npm run dev vẫn nối dữ liệu thật, đăng nhập tài khoản test báo sai.
// Xoá các biến đó trước khi Vite đọc file để .env.development.local luôn thắng. Chỉ áp dụng khi chạy dev; build / deploy không đổi.
const DEV_ENV_KEYS = [
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_ENV_LABEL",
];
function preferLocalDevEnv(command: string, mode: string) {
  if (
    command !== "serve" ||
    mode !== "development" ||
    !existsSync(".env.development.local")
  )
    return;
  for (const key of DEV_ENV_KEYS) delete process.env[key];
}

export default defineConfig(
  ({ mode, command }): UserConfig =>
    (preferLocalDevEnv(command, mode),
    (CATALOG_VERSION = command === "build" ? catalogVersionAtBuild() : ""),
    mode === "nap")
      ? {
          define: {
            __BUILD_ID__: JSON.stringify(BUILD_ID),
            __CATALOG_VERSION__: JSON.stringify(CATALOG_VERSION),
          },
          base: "/",
          publicDir: false,
          plugins: [react(), tailwindcss(), publishedPacksOnly(), napSite()],
          build: {
            outDir: "dist-nap",
            emptyOutDir: true,
            rollupOptions: {
              input: { nap: "nap.html", quanLyNap: "quan-ly-nap.html" },
            },
          },
        }
      : {
          define: {
            __BUILD_ID__: JSON.stringify(BUILD_ID),
            __CATALOG_VERSION__: JSON.stringify(CATALOG_VERSION),
          },
          // GitHub Pages phục vụ game ở /FCO/; Render (render.yaml) đặt BASE_PATH=/ để chạy ở gốc tên miền.
          base: process.env.BASE_PATH || "/FCO/",
          plugins: [
            react(),
            tailwindcss(),
            excelPrices(),
            devPublicCatchUp(),
            preloadAssets(),
            packAdmin(),
            publishedPacksOnly(),
            buildVersion(),
          ],
          // Biên dịch sẵn module chính và gói thư viện khi khởi động để lần mở trang đầu không phải chờ.
          server: {
            // Không theo dõi các thư mục lớn không thuộc mã game (2026-12-18): dist ~500 MB, .backups, outputs… nằm trong OneDrive,
            // watcher phải duyệt hàng nghìn file mỗi lần dev khởi động. Không bỏ scripts/ (vite.config.ts import scripts/pack-admin.ts) và public/.
            watch: {
              ignored: ["**/dist/**", "**/dist-nap/**", "**/.backups/**", "**/outputs/**", "**/.taste-skill/**", "**/.serena/**"],
            },
            warmup: {
              clientFiles: [
                "./src/main.tsx",
                "./src/App.tsx",
                "./src/cinema/*.tsx",
              ],
            },
          },
          optimizeDeps: {
            include: [
              "react",
              "react-dom/client",
              "motion/react",
              "lucide-react",
              "three",
              "three/addons/objects/Reflector.js",
            ],
          },
          build: {
            rollupOptions: {
              input: {
                main: "index.html",
                // Trang Quản trị riêng (2026-12-05): cùng bản build với game để Đồng bộ dữ liệu kho thẻ đúng mã (src/standalone/quan-tri-main.tsx).
                admin: "quan-tri.html",
                // Trang nạp KHÔNG còn trong bản GitHub Pages: build riêng bằng `npm run build:nap` lên Cloudflare Pages (xem napSite ở trên).
              },
            },
          },
        },
);
