const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT =
  Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";
const ROOT_DIRECTORY = __dirname;
const CONFIG_FILE = path.join(ROOT_DIRECTORY, "config.local.json");
const MAX_PROXY_RESPONSE_BYTES = 8 * 1024 * 1024;
const MUSICBRAINZ_REQUEST_INTERVAL = 1100;

const ALLOWED_HOSTS = new Set([
  "rss.marketingtools.apple.com",
  "rss.applemarketingtools.com",
  "musicbrainz.org"
]);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".sql": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const proxyCache = new Map();
let musicBrainzQueue = Promise.resolve();
let lastMusicBrainzRequestAt = 0;

function sendJson(response, statusCode, data, cacheControl = "no-store") {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cacheControl
  });

  response.end(JSON.stringify(data));
}

function readLocalConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

function getPublicConfig() {
  const localConfig = readLocalConfig();

  return {
    supabaseUrl:
      process.env.SUPABASE_URL ||
      localConfig.supabaseUrl ||
      "",
    supabasePublishableKey:
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      localConfig.supabasePublishableKey ||
      localConfig.supabaseAnonKey ||
      ""
  };
}

function proxyCacheTtl(hostname) {
  return hostname === "musicbrainz.org"
    ? 10 * 60 * 1000
    : 30 * 60 * 1000;
}

function getCachedProxyResponse(targetUrl) {
  const cached = proxyCache.get(targetUrl);

  if (!cached) {
    return null;
  }

  if (Date.now() >= cached.expiresAt) {
    proxyCache.delete(targetUrl);
    return null;
  }

  return cached;
}

function queueMusicBrainzRequest(task) {
  const run = async () => {
    const elapsed = Date.now() - lastMusicBrainzRequestAt;
    const waitTime = Math.max(
      0,
      MUSICBRAINZ_REQUEST_INTERVAL - elapsed
    );

    if (waitTime) {
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    lastMusicBrainzRequestAt = Date.now();
    return task();
  };

  const queued = musicBrainzQueue.then(run, run);
  musicBrainzQueue = queued.catch(() => {});
  return queued;
}

function validateTargetUrl(targetUrl) {
  let parsedUrl;

  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    return {
      error: "잘못된 외부 주소입니다.",
      statusCode: 400
    };
  }

  if (parsedUrl.protocol !== "https:") {
    return {
      error: "HTTPS 주소만 사용할 수 있습니다.",
      statusCode: 400
    };
  }

  if (!ALLOWED_HOSTS.has(parsedUrl.hostname)) {
    return {
      error: "허용되지 않은 외부 주소입니다.",
      statusCode: 403
    };
  }

  return { parsedUrl };
}

function fetchExternal(targetUrl, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    const validation = validateTargetUrl(targetUrl);

    if (validation.error) {
      const error = new Error(validation.error);
      error.statusCode = validation.statusCode;
      reject(error);
      return;
    }

    const { parsedUrl } = validation;
    const headers = {
      Accept: "application/json",
      "Accept-Encoding": "identity"
    };

    if (parsedUrl.hostname === "musicbrainz.org") {
      headers["User-Agent"] =
        "Auditaste/2.0 (public music rating project)";
    }

    const upstreamRequest = https.get(
      parsedUrl,
      { headers },
      upstreamResponse => {
        const statusCode = upstreamResponse.statusCode || 500;
        const location = upstreamResponse.headers.location;

        if (
          statusCode >= 300 &&
          statusCode < 400 &&
          location
        ) {
          upstreamResponse.resume();

          if (redirectCount >= 5) {
            reject(new Error("외부 서버의 이동 요청이 너무 많습니다."));
            return;
          }

          const redirectedUrl = new URL(location, parsedUrl).toString();
          fetchExternal(redirectedUrl, redirectCount + 1)
            .then(resolve)
            .catch(reject);
          return;
        }

        const chunks = [];
        let receivedBytes = 0;

        upstreamResponse.on("data", chunk => {
          receivedBytes += chunk.length;

          if (receivedBytes > MAX_PROXY_RESPONSE_BYTES) {
            upstreamRequest.destroy(
              new Error("외부 응답 크기가 제한을 초과했습니다.")
            );
            return;
          }

          chunks.push(chunk);
        });

        upstreamResponse.on("end", () => {
          resolve({
            statusCode,
            contentType:
              upstreamResponse.headers["content-type"] ||
              "application/json; charset=utf-8",
            body: Buffer.concat(chunks),
            hostname: parsedUrl.hostname
          });
        });
      }
    );

    upstreamRequest.setTimeout(20000, () => {
      upstreamRequest.destroy(
        new Error("외부 서버 응답 시간이 초과되었습니다.")
      );
    });

    upstreamRequest.on("error", reject);
  });
}

async function proxyExternalRequest(targetUrl, response) {
  const validation = validateTargetUrl(targetUrl);

  if (validation.error) {
    sendJson(response, validation.statusCode, {
      error: validation.error
    });
    return;
  }

  const cached = getCachedProxyResponse(targetUrl);

  if (cached) {
    response.writeHead(cached.statusCode, {
      "Content-Type": cached.contentType,
      "Cache-Control": "public, max-age=60",
      "X-Auditaste-Cache": "HIT"
    });
    response.end(cached.body);
    return;
  }

  try {
    const run = () => fetchExternal(targetUrl);
    const result = validation.parsedUrl.hostname === "musicbrainz.org"
      ? await queueMusicBrainzRequest(run)
      : await run();

    if (result.statusCode >= 200 && result.statusCode < 300) {
      proxyCache.set(targetUrl, {
        ...result,
        expiresAt: Date.now() + proxyCacheTtl(result.hostname)
      });
    }

    response.writeHead(result.statusCode, {
      "Content-Type": result.contentType,
      "Cache-Control": "public, max-age=60",
      "X-Auditaste-Cache": "MISS"
    });
    response.end(result.body);
  } catch (error) {
    if (response.headersSent) {
      response.end();
      return;
    }

    sendJson(response, error.statusCode || 502, {
      error:
        error.message ||
        "외부 음악 서버에 연결하지 못했습니다."
    });
  }
}

function serveStaticFile(requestUrl, response) {
  let pathname;

  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    response.writeHead(400, {
      "Content-Type": "text/plain; charset=utf-8"
    });
    response.end("잘못된 주소입니다.");
    return;
  }

  if (pathname === "/") {
    pathname = "/index.html";
  }

  const requestedPath = path.resolve(
    ROOT_DIRECTORY,
    `.${pathname}`
  );

  const relativePath = path.relative(
    ROOT_DIRECTORY,
    requestedPath
  );

  if (
    relativePath.startsWith("..") ||
    path.isAbsolute(relativePath)
  ) {
    response.writeHead(403, {
      "Content-Type": "text/plain; charset=utf-8"
    });
    response.end("접근할 수 없습니다.");
    return;
  }

  fs.stat(requestedPath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      response.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
      });
      response.end("파일을 찾을 수 없습니다.");
      return;
    }

    const extension = path.extname(requestedPath).toLowerCase();

    response.writeHead(200, {
      "Content-Type":
        MIME_TYPES[extension] ||
        "application/octet-stream",
      "Cache-Control":
        extension === ".html"
          ? "no-cache"
          : "public, max-age=300"
    });

    const stream = fs.createReadStream(requestedPath);

    stream.on("error", () => {
      if (!response.headersSent) {
        response.writeHead(500, {
          "Content-Type": "text/plain; charset=utf-8"
        });
      }

      response.end("파일을 읽지 못했습니다.");
    });

    stream.pipe(response);
  });
}

const server = http.createServer((request, response) => {
  const host = request.headers.host || `localhost:${PORT}`;
  const requestUrl = new URL(request.url, `http://${host}`);

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, {
      error: "허용되지 않은 요청 방식입니다."
    });
    return;
  }

  if (requestUrl.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      service: "auditaste"
    });
    return;
  }

  if (requestUrl.pathname === "/api/config") {
    sendJson(response, 200, getPublicConfig());
    return;
  }

  if (requestUrl.pathname === "/api/proxy") {
    const targetUrl = requestUrl.searchParams.get("url");

    if (!targetUrl) {
      sendJson(response, 400, {
        error: "외부 주소가 없습니다."
      });
      return;
    }

    proxyExternalRequest(targetUrl, response);
    return;
  }

  serveStaticFile(requestUrl, response);
});

server.listen(
  PORT,
  "0.0.0.0",
  () => {
    console.log("");
    console.log(
      "Auditaste 서버가 실행되었습니다."
    );
    console.log(
      `http://localhost:${PORT}`
    );
    console.log("");
  }
);
